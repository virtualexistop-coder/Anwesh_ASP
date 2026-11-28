import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocket, WebSocketServer } from 'ws';
import {
  CANVAS_SIZE,
  GRID_SIZE,
  MAX_INVENTORY_SLOTS,
  MAX_RING,
  POWERS,
  POWER_LIST,
  ROSTER,
  SHRINK_INTERVAL,
  TILE_SIZE,
  WARNING_THRESHOLD,
} from './src/game/types.ts';
import { MAP_THEMES, buildMapProps, isValidMapId } from './src/game/maps.ts';
import { isValidSkinForCharacter, pickBotSkin } from './src/game/skins.ts';
import type {
  CharacterId,
  ClientWsMessage,
  LobbyPlayerInfo,
  LobbyState,
  MapId,
  MapProp,
  MatchEvent,
  NetMatchSnapshot,
  PowerPickup,
  PowerType,
  ServerWsMessage,
  SkinId,
  Tile,
} from './src/game/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const TICK_RATE_HZ = 30;
const TICK_DT = 1 / TICK_RATE_HZ;

const SPAWN_POSITIONS = [
  { x: TILE_SIZE * 3.5, y: TILE_SIZE * 3.5 },
  { x: TILE_SIZE * 14.5, y: TILE_SIZE * 3.5 },
  { x: TILE_SIZE * 3.5, y: TILE_SIZE * 14.5 },
  { x: TILE_SIZE * 14.5, y: TILE_SIZE * 14.5 },
];

const DASH_DURATION = 0.22;
const DASH_COOLDOWN = 1.6;
const DASH_SPEED = 560;
const FIRST_POWER_DROP_DELAY = 4.0;
const POWER_DROP_INTERVAL = 4.5;
const MAX_ACTIVE_PICKUPS = 5;

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface ConnectedClient {
  id: string;
  ws: WebSocket;
  roomCode: string | null;
}

interface LobbySlot {
  clientId: string;
  nickname: string;
  slotIndex: number;
  characterId: CharacterId;
  avatarId: CharacterId;
  skinId: SkinId;
  inputX: number;
  inputY: number;
}

interface ServerPlayer {
  id: CharacterId;
  avatarId: CharacterId;
  skinId: SkinId;
  name: string;
  shortName: string;
  isBot: boolean;
  clientId: string | null;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  eliminatedAt: number | null;
  dashCooldown: number;
  dashTime: number;
  facingX: number;
  facingY: number;
  hitFlash: number;
  bumpsLanded: number;
  inventory: PowerType[];
  shieldTimer: number;
  giantTimer: number;
  rocketTimer: number;
  hiddenInBush: boolean;
  revealTimer: number;
}

interface ServerSimulation {
  tick: number;
  mapId: MapId;
  tiles: Tile[];
  props: MapProp[];
  players: ServerPlayer[];
  pickups: PowerPickup[];
  nextPickupId: number;
  shrinkTimer: number;
  currentRing: number;
  elapsedSeconds: number;
  powerDropTimer: number;
  lastWarningBeepSecond: number;
  gameOver: boolean;
  winnerId: CharacterId | null;
  winnerAvatarId: CharacterId | null;
  winnerSkinId: SkinId | null;
  winnerName: string | null;
  isDraw: boolean;
  resultText: string;
  pendingEvents: MatchEvent[];
}

interface GameRoom {
  code: string;
  hostClientId: string;
  mapId: MapId;
  fillBots: boolean;
  phase: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  slots: LobbySlot[];
  sim: ServerSimulation | null;
  lastActiveAt: number;
}

const clients = new Map<string, ConnectedClient>();
const rooms = new Map<string, GameRoom>();

function sanitizeNickname(raw: unknown): string {
  if (typeof raw !== 'string') return 'Player';
  const cleaned = raw.replace(/[\u0000-\u001f\u007f<>]/g, '').trim().slice(0, 16);
  return cleaned.length > 0 ? cleaned : 'Player';
}

function sanitizeRoomCode(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const code = raw.trim().toUpperCase();
  return /^[A-Z0-9]{4,8}$/.test(code) ? code : null;
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 20; attempt++) {
    const bytes = crypto.randomBytes(5);
    let code = '';
    for (let i = 0; i < 5; i++) {
      code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function sendMsg(ws: WebSocket, msg: ServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function buildLobbyState(room: GameRoom): LobbyState {
  const players: LobbyPlayerInfo[] = room.slots.map((s) => ({
    clientId: s.clientId,
    nickname: s.nickname,
    slotIndex: s.slotIndex,
    characterId: s.characterId,
    avatarId: s.avatarId,
    skinId: s.skinId,
    isHost: s.clientId === room.hostClientId,
  }));
  return {
    roomCode: room.code,
    hostClientId: room.hostClientId,
    mapId: room.mapId,
    fillBots: room.fillBots,
    phase: room.phase,
    players,
  };
}

function broadcastToRoom(room: GameRoom, msg: ServerWsMessage): void {
  const payload = JSON.stringify(msg);
  for (const slot of room.slots) {
    const client = clients.get(slot.clientId);
    if (client && client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

function createSimulation(room: GameRoom): ServerSimulation {
  const tiles: Tile[] = [];
  for (let r = 0; r < GRID_SIZE; r++) {
    for (let c = 0; c < GRID_SIZE; c++) {
      const isWater = r === 0 || r === GRID_SIZE - 1 || c === 0 || c === GRID_SIZE - 1;
      tiles.push({
        r,
        c,
        x: c * TILE_SIZE,
        y: r * TILE_SIZE,
        state: isWater ? 'water' : 'safe',
        variant: (r + c) % 2,
      });
    }
  }

  const usedAvatars = new Set<CharacterId>(room.slots.map((s) => s.avatarId));
  const players: ServerPlayer[] = [];
  ROSTER.forEach((char, idx) => {
    const humanSlot = room.slots.find((s) => s.slotIndex === idx);
    if (!humanSlot && !room.fillBots) {
      return;
    }

    let avatarId: CharacterId = char.id;
    if (humanSlot) {
      avatarId = humanSlot.avatarId;
    } else {
      const unused = ROSTER.find((r) => !usedAvatars.has(r.id));
      if (unused) {
        avatarId = unused.id;
        usedAvatars.add(unused.id);
      }
    }
    const avatarEntry = ROSTER.find((r) => r.id === avatarId) ?? char;
    const skinId: SkinId = humanSlot ? humanSlot.skinId : pickBotSkin(avatarId);

    const spawn = SPAWN_POSITIONS[idx];
    const angle = Math.atan2(CANVAS_SIZE / 2 - spawn.y, CANVAS_SIZE / 2 - spawn.x);
    players.push({
      id: char.id,
      avatarId,
      skinId,
      name: humanSlot
        ? `${humanSlot.nickname} (${avatarEntry.shortName})`
        : `${avatarEntry.shortName} (Bot)`,
      shortName: humanSlot ? humanSlot.nickname : avatarEntry.shortName,
      isBot: !humanSlot,
      clientId: humanSlot ? humanSlot.clientId : null,
      x: spawn.x,
      y: spawn.y,
      vx: 0,
      vy: 0,
      radius: 22,
      alive: true,
      eliminatedAt: null,
      dashCooldown: 0,
      dashTime: 0,
      facingX: Math.cos(angle),
      facingY: Math.sin(angle),
      hitFlash: 0,
      bumpsLanded: 0,
      inventory: [],
      shieldTimer: 0,
      giantTimer: 0,
      rocketTimer: 0,
      hiddenInBush: false,
      revealTimer: 0,
    });
  });

  return {
    tick: 0,
    mapId: room.mapId,
    tiles,
    props: buildMapProps(room.mapId),
    players,
    pickups: [],
    nextPickupId: 1,
    shrinkTimer: SHRINK_INTERVAL,
    currentRing: 1,
    elapsedSeconds: 0,
    powerDropTimer: FIRST_POWER_DROP_DELAY,
    lastWarningBeepSecond: -1,
    gameOver: false,
    winnerId: null,
    winnerAvatarId: null,
    winnerSkinId: null,
    winnerName: null,
    isDraw: false,
    resultText: '',
    pendingEvents: [],
  };
}

function getEffectiveRadius(p: ServerPlayer): number {
  return p.giantTimer > 0 ? p.radius * 1.38 : p.radius;
}

function triggerDash(sim: ServerSimulation, p: ServerPlayer): void {
  if (!p.alive || p.dashCooldown > 0) return;
  p.dashTime = DASH_DURATION;
  p.dashCooldown = DASH_COOLDOWN;
  p.revealTimer = Math.max(p.revealTimer, 0.75);
  p.vx = p.facingX * DASH_SPEED;
  p.vy = p.facingY * DASH_SPEED;
  sim.pendingEvents.push({ type: 'dash', x: p.x, y: p.y, playerId: p.id });
}

function activatePowerSlot(sim: ServerSimulation, p: ServerPlayer, slotIndex: number): void {
  if (!p.alive || slotIndex < 0 || slotIndex >= p.inventory.length) return;
  const powerType = p.inventory[slotIndex];
  p.inventory.splice(slotIndex, 1);
  p.revealTimer = Math.max(p.revealTimer, 0.9);

  const def = POWERS[powerType];
  sim.pendingEvents.push({
    type: 'power_use',
    x: p.x,
    y: p.y,
    color: def.color,
    text: `${def.shortName}!`,
    powerType,
    playerId: p.id,
  });

  if (powerType === 'rocket') {
    p.rocketTimer = 0.42;
    p.dashTime = Math.max(p.dashTime, 0.42);
    p.vx = p.facingX * 760;
    p.vy = p.facingY * 760;
  } else if (powerType === 'shield') {
    p.shieldTimer = 5.0;
  } else if (powerType === 'shockwave') {
    const blastRadius = 195;
    for (const other of sim.players) {
      if (other.id === p.id || !other.alive) continue;
      const dx = other.x - p.x;
      const dy = other.y - p.y;
      const dist = Math.hypot(dx, dy);
      if (dist < blastRadius && dist > 0.01) {
        const nx = dx / dist;
        const ny = dy / dist;
        const falloff = 1 - (dist / blastRadius) * 0.4;
        const resist = other.giantTimer > 0 ? 0.55 : 1;
        if (other.shieldTimer > 0) {
          sim.pendingEvents.push({
            type: 'bump',
            x: other.x,
            y: other.y,
            color: '#38bdf8',
            text: 'Blocked!',
          });
        } else {
          other.vx += nx * 740 * falloff * resist;
          other.vy += ny * 740 * falloff * resist;
          other.hitFlash = 0.18;
          p.bumpsLanded += 1;
        }
      }
    }
  } else if (powerType === 'giant') {
    p.giantTimer = 6.0;
  }
}

function updateBotAI(sim: ServerSimulation, bot: ServerPlayer, dt: number): void {
  if (!bot.alive) return;

  const centerX = CANVAS_SIZE / 2;
  const centerY = CANVAS_SIZE / 2;
  const lookAhead = sim.mapId === 'glacier' ? 0.34 : 0.12;
  const predCol = Math.floor((bot.x + bot.vx * lookAhead) / TILE_SIZE);
  const predRow = Math.floor((bot.y + bot.vy * lookAhead) / TILE_SIZE);
  const predTile = sim.tiles.find((t) => t.r === predRow && t.c === predCol);
  const col = Math.floor(bot.x / TILE_SIZE);
  const row = Math.floor(bot.y / TILE_SIZE);
  const currentTile = sim.tiles.find((t) => t.r === row && t.c === col);
  const onDangerTile = !currentTile || currentTile.state !== 'safe' || !predTile || predTile.state !== 'safe';

  if (bot.inventory.length > 0) {
    for (let idx = 0; idx < bot.inventory.length; idx++) {
      const pwr = bot.inventory[idx];
      const nearbyEnemies = sim.players.filter((other) => {
        if (other.id === bot.id || !other.alive) return false;
        const d = Math.hypot(other.x - bot.x, other.y - bot.y);
        const hidden = other.hiddenInBush && other.revealTimer <= 0 && other.giantTimer <= 0;
        return d < (hidden ? 105 : 165);
      });
      const dashingThreat = nearbyEnemies.some((e) => e.dashTime > 0);

      if (pwr === 'rocket' && onDangerTile) {
        const ang = Math.atan2(centerY - bot.y, centerX - bot.x);
        bot.facingX = Math.cos(ang);
        bot.facingY = Math.sin(ang);
        activatePowerSlot(sim, bot, idx);
        break;
      }
      if (pwr === 'shield' && bot.shieldTimer <= 0 && (dashingThreat || nearbyEnemies.length >= 2)) {
        activatePowerSlot(sim, bot, idx);
        break;
      }
      if (
        pwr === 'shockwave' &&
        nearbyEnemies.some((e) => Math.hypot(e.x - bot.x, e.y - bot.y) < 145)
      ) {
        activatePowerSlot(sim, bot, idx);
        break;
      }
      if (pwr === 'giant' && bot.giantTimer <= 0 && nearbyEnemies.length >= 1) {
        activatePowerSlot(sim, bot, idx);
        break;
      }
      if (pwr === 'rocket' && !onDangerTile && nearbyEnemies.length > 0) {
        const target = nearbyEnemies[0];
        const ang = Math.atan2(target.y - bot.y, target.x - bot.x);
        bot.facingX = Math.cos(ang);
        bot.facingY = Math.sin(ang);
        if (Math.random() < 0.04 * (dt * 60)) {
          activatePowerSlot(sim, bot, idx);
          break;
        }
      }
    }
  }

  let targetX = centerX;
  let targetY = centerY;

  if (!onDangerTile) {
    let bestPickup: PowerPickup | null = null;
    let bestPickupDist = 380;
    if (bot.inventory.length < MAX_INVENTORY_SLOTS) {
      for (const pk of sim.pickups) {
        if (pk.dropTimer > 0) continue;
        const tile = sim.tiles.find((t) => t.r === pk.r && t.c === pk.c);
        if (!tile || tile.state !== 'safe') continue;
        const d = Math.hypot(pk.x - bot.x, pk.y - bot.y);
        if (d < bestPickupDist) {
          bestPickupDist = d;
          bestPickup = pk;
        }
      }
    }

    let nearest: ServerPlayer | null = null;
    let minDist = Infinity;
    for (const other of sim.players) {
      if (other.id !== bot.id && other.alive) {
        const d = Math.hypot(other.x - bot.x, other.y - bot.y);
        const hidden = other.hiddenInBush && other.revealTimer <= 0 && other.giantTimer <= 0;
        if (hidden && d > 105) continue;
        if (d < minDist) {
          minDist = d;
          nearest = other;
        }
      }
    }

    if (bestPickup && (!nearest || bestPickupDist < minDist * 0.9)) {
      targetX = bestPickup.x;
      targetY = bestPickup.y;
    } else if (nearest) {
      targetX = nearest.x;
      targetY = nearest.y;
      if (minDist < 120 && bot.dashCooldown <= 0 && Math.random() < 0.08 * (dt * 60)) {
        triggerDash(sim, bot);
      }
    }
  }

  let dx = targetX - bot.x;
  let dy = targetY - bot.y;

  // Obstacle avoidance around rocks and trees
  for (const prop of sim.props) {
    if (prop.kind === 'bush') continue;
    const ox = bot.x - prop.x;
    const oy = bot.y - prop.y;
    const od = Math.hypot(ox, oy);
    const avoidRadius = prop.radius + getEffectiveRadius(bot) + 28;
    if (od < avoidRadius && od > 0.01) {
      const weight = ((avoidRadius - od) / avoidRadius) * 140;
      dx += (ox / od) * weight + (-oy / od) * weight * 0.45;
      dy += (oy / od) * weight + (ox / od) * weight * 0.45;
    }
  }

  const dist = Math.hypot(dx, dy);
  if (dist > 5 && bot.dashTime <= 0) {
    const steerScale = MAP_THEMES[sim.mapId]?.steerScale ?? 1.0;
    bot.facingX = dx / dist;
    bot.facingY = dy / dist;
    bot.vx += bot.facingX * 185 * steerScale * dt * 8;
    bot.vy += bot.facingY * 185 * steerScale * dt * 8;
  }
}

function buildNetSnapshot(sim: ServerSimulation): NetMatchSnapshot {
  const isWarningActive = sim.tiles.some((t) => t.state === 'warning');
  return {
    tick: sim.tick,
    mapId: sim.mapId,
    shrinkTimer: Math.max(0, sim.shrinkTimer),
    currentRing: sim.currentRing,
    isWarningActive,
    elapsedSeconds: sim.elapsedSeconds,
    nextPowerDropIn: Math.max(0, sim.powerDropTimer),
    warningRingActive: isWarningActive,
    tiles: sim.tiles.map((t) => t.state),
    props: sim.props,
    pickups: sim.pickups.map((pk) => ({ ...pk })),
    players: sim.players.map((p) => ({
      id: p.id,
      avatarId: p.avatarId,
      skinId: p.skinId,
      name: p.name,
      shortName: p.shortName,
      isBot: p.isBot,
      x: Math.round(p.x * 10) / 10,
      y: Math.round(p.y * 10) / 10,
      vx: Math.round(p.vx * 10) / 10,
      vy: Math.round(p.vy * 10) / 10,
      facingX: p.facingX,
      facingY: p.facingY,
      alive: p.alive,
      survivalTime: p.alive ? sim.elapsedSeconds : (p.eliminatedAt ?? sim.elapsedSeconds),
      dashCooldown: p.dashCooldown,
      dashTime: p.dashTime,
      hitFlash: p.hitFlash,
      bumpsLanded: p.bumpsLanded,
      inventory: [...p.inventory],
      shieldTimer: p.shieldTimer,
      giantTimer: p.giantTimer,
      rocketTimer: p.rocketTimer,
      hiddenInBush: p.hiddenInBush,
      revealTimer: p.revealTimer,
    })),
    events: sim.pendingEvents.splice(0),
    gameOver: sim.gameOver,
    winnerId: sim.winnerId,
    winnerAvatarId: sim.winnerAvatarId,
    winnerSkinId: sim.winnerSkinId,
    winnerName: sim.winnerName,
    isDraw: sim.isDraw,
    resultText: sim.resultText,
  };
}

function tickRoom(room: GameRoom, dt: number): void {
  const sim = room.sim;
  if (!sim || room.phase !== 'PLAYING' || sim.gameOver) return;

  sim.tick += 1;
  sim.elapsedSeconds += dt;

  // Power drops (avoid solid props)
  sim.powerDropTimer -= dt;
  if (sim.powerDropTimer <= 0) {
    if (sim.pickups.length < MAX_ACTIVE_PICKUPS) {
      const safeTiles = sim.tiles.filter(
        (t) =>
          t.state === 'safe' &&
          !sim.pickups.some((pk) => pk.r === t.r && pk.c === t.c) &&
          !sim.props.some((pr) => pr.r === t.r && pr.c === t.c && pr.kind !== 'bush')
      );
      if (safeTiles.length > 0) {
        const tile = safeTiles[Math.floor(Math.random() * safeTiles.length)];
        const type = POWER_LIST[Math.floor(Math.random() * POWER_LIST.length)];
        const pk: PowerPickup = {
          id: sim.nextPickupId++,
          type,
          r: tile.r,
          c: tile.c,
          x: tile.x + TILE_SIZE / 2,
          y: tile.y + TILE_SIZE / 2,
          dropTimer: 0.85,
          bobPhase: Math.random() * Math.PI * 2,
        };
        sim.pickups.push(pk);
        sim.pendingEvents.push({ type: 'power_spawn', x: pk.x, y: pk.y, powerType: type });
      }
    }
    sim.powerDropTimer = POWER_DROP_INTERVAL;
  }

  for (let i = sim.pickups.length - 1; i >= 0; i--) {
    const pk = sim.pickups[i];
    if (pk.dropTimer > 0) {
      pk.dropTimer = Math.max(0, pk.dropTimer - dt);
    }
    const tile = sim.tiles.find((t) => t.r === pk.r && t.c === pk.c);
    if (!tile || tile.state === 'water') {
      sim.pendingEvents.push({ type: 'splash', x: pk.x, y: pk.y });
      sim.pickups.splice(i, 1);
    }
  }

  // Island shrinking
  if (sim.currentRing < MAX_RING) {
    sim.shrinkTimer -= dt;
    if (sim.shrinkTimer <= WARNING_THRESHOLD && sim.shrinkTimer > 0) {
      let transitioned = false;
      for (const t of sim.tiles) {
        if (
          t.state === 'safe' &&
          (t.r === sim.currentRing ||
            t.r === GRID_SIZE - 1 - sim.currentRing ||
            t.c === sim.currentRing ||
            t.c === GRID_SIZE - 1 - sim.currentRing)
        ) {
          t.state = 'warning';
          transitioned = true;
        }
      }
      const wholeSecond = Math.ceil(sim.shrinkTimer);
      if (transitioned || wholeSecond !== sim.lastWarningBeepSecond) {
        sim.lastWarningBeepSecond = wholeSecond;
        sim.pendingEvents.push({ type: 'warning', x: CANVAS_SIZE / 2, y: CANVAS_SIZE / 2 });
      }
    }

    if (sim.shrinkTimer <= 0) {
      for (const t of sim.tiles) {
        if (t.state === 'warning') {
          t.state = 'water';
        }
      }
      // Remove map props sitting on submerged water tiles
      for (let i = sim.props.length - 1; i >= 0; i--) {
        const pr = sim.props[i];
        const tile = sim.tiles.find((t) => t.r === pr.r && t.c === pr.c);
        if (!tile || tile.state === 'water') {
          sim.pendingEvents.push({ type: 'splash', x: pr.x, y: pr.y });
          sim.props.splice(i, 1);
        }
      }
      sim.currentRing += 1;
      sim.shrinkTimer = SHRINK_INTERVAL;
      sim.lastWarningBeepSecond = -1;
      sim.pendingEvents.push({ type: 'shrink', x: CANVAS_SIZE / 2, y: CANVAS_SIZE / 2 });
    }
  } else {
    sim.shrinkTimer = 0;
  }

  const theme = MAP_THEMES[sim.mapId] ?? MAP_THEMES.beach;
  const mapFriction = theme.friction;
  const steerScale = theme.steerScale;

  // Update players
  for (const p of sim.players) {
    if (!p.alive) continue;

    if (p.isBot) {
      updateBotAI(sim, p, dt);
    } else if (p.dashTime <= 0 && p.clientId) {
      const slot = room.slots.find((s) => s.clientId === p.clientId);
      if (slot) {
        const len = Math.hypot(slot.inputX, slot.inputY);
        if (len > 0.05) {
          p.facingX = slot.inputX / len;
          p.facingY = slot.inputY / len;
          const factor = Math.min(1, len);
          p.vx += p.facingX * 210 * steerScale * factor * dt * 8;
          p.vy += p.facingY * 210 * steerScale * factor * dt * 8;
        }
      }
    }

    if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
    if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
    if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
    if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
    if (p.giantTimer > 0) p.giantTimer = Math.max(0, p.giantTimer - dt);
    if (p.rocketTimer > 0) p.rocketTimer = Math.max(0, p.rocketTimer - dt);
    if (p.revealTimer > 0) p.revealTimer = Math.max(0, p.revealTimer - dt);

    p.x += p.vx * dt;
    p.y += p.vy * dt;
    const friction = p.dashTime > 0 || p.rocketTimer > 0 ? 0.96 : mapFriction;
    const adjFriction = Math.pow(friction, dt * 60);
    p.vx *= adjFriction;
    p.vy *= adjFriction;

    // Collide with solid map props (rocks & tree trunks) & check hiding bushes
    const pRadius = getEffectiveRadius(p);
    let insideBush = false;
    for (const prop of sim.props) {
      const dx = p.x - prop.x;
      const dy = p.y - prop.y;
      const dist = Math.hypot(dx, dy);

      if (prop.kind === 'bush') {
        if (dist < prop.radius + 4) {
          insideBush = true;
        }
        continue;
      }

      const minDist = pRadius + prop.radius;
      if (dist < minDist) {
        const nx = dist > 0.001 ? dx / dist : 1;
        const ny = dist > 0.001 ? dy / dist : 0;
        p.x = prop.x + nx * minDist;
        p.y = prop.y + ny * minDist;

        const vn = p.vx * nx + p.vy * ny;
        if (vn < 0) {
          const restitution = 0.65;
          p.vx -= (1 + restitution) * vn * nx;
          p.vy -= (1 + restitution) * vn * ny;
          if (Math.abs(vn) > 220) {
            sim.pendingEvents.push({
              type: 'bump',
              x: prop.x + nx * prop.radius,
              y: prop.y + ny * prop.radius,
            });
          }
        }
      }
    }
    p.hiddenInBush = insideBush;

    // Power pickup collection
    if (p.inventory.length < MAX_INVENTORY_SLOTS) {
      for (let i = sim.pickups.length - 1; i >= 0; i--) {
        const pk = sim.pickups[i];
        if (pk.dropTimer > 0) continue;
        if (Math.hypot(pk.x - p.x, pk.y - p.y) < pRadius + 22) {
          p.inventory.push(pk.type);
          const def = POWERS[pk.type];
          sim.pendingEvents.push({
            type: 'power_pickup',
            x: pk.x,
            y: pk.y,
            color: def.color,
            text: `+${def.shortName}`,
            powerType: pk.type,
          });
          sim.pickups.splice(i, 1);
          break;
        }
      }
    }

    const col = Math.floor(p.x / TILE_SIZE);
    const row = Math.floor(p.y / TILE_SIZE);
    const tile = sim.tiles.find((t) => t.r === row && t.c === col);
    if (!tile || tile.state === 'water') {
      p.alive = false;
      p.eliminatedAt = sim.elapsedSeconds;
      p.hiddenInBush = false;
      sim.pendingEvents.push({ type: 'splash', x: p.x, y: p.y, playerId: p.id });
    }
  }

  // Collisions
  for (let i = 0; i < sim.players.length; i++) {
    for (let j = i + 1; j < sim.players.length; j++) {
      const a = sim.players[i];
      const b = sim.players[j];
      if (!a.alive || !b.alive) continue;

      const rA = getEffectiveRadius(a);
      const rB = getEffectiveRadius(b);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const dist = Math.hypot(dx, dy);
      const minDist = rA + rB;

      if (dist < minDist && dist > 0.001) {
        const nx = dx / dist;
        const ny = dy / dist;
        const overlap = (minDist - dist) / 2;
        a.x -= nx * overlap;
        a.y -= ny * overlap;
        b.x += nx * overlap;
        b.y += ny * overlap;

        const aDashing = a.dashTime > 0 || a.rocketTimer > 0;
        const bDashing = b.dashTime > 0 || b.rocketTimer > 0;

        let aPower = a.rocketTimer > 0 ? 960 : aDashing ? 680 : 320;
        let bPower = b.rocketTimer > 0 ? 960 : bDashing ? 680 : 320;
        if (a.giantTimer > 0) aPower *= 1.45;
        if (b.giantTimer > 0) bPower *= 1.45;

        const aResist = a.giantTimer > 0 ? 0.55 : 1;
        const bResist = b.giantTimer > 0 ? 0.55 : 1;

        if (b.shieldTimer > 0 && a.shieldTimer <= 0) {
          a.vx -= nx * (aPower * 0.7 + bPower) * aResist;
          a.vy -= ny * (aPower * 0.7 + bPower) * aResist;
        } else if (a.shieldTimer > 0 && b.shieldTimer <= 0) {
          b.vx += nx * (bPower * 0.7 + aPower) * bResist;
          b.vy += ny * (bPower * 0.7 + aPower) * bResist;
        } else {
          b.vx += nx * aPower * bResist;
          b.vy += ny * aPower * bResist;
          a.vx -= nx * bPower * aResist;
          a.vy -= ny * bPower * aResist;
        }

        if (aDashing) a.bumpsLanded += 1;
        if (bDashing) b.bumpsLanded += 1;
        if (!aDashing && !bDashing) {
          a.bumpsLanded += 1;
          b.bumpsLanded += 1;
        }

        a.hitFlash = 0.14;
        b.hitFlash = 0.14;
        a.revealTimer = Math.max(a.revealTimer, 0.85);
        b.revealTimer = Math.max(b.revealTimer, 0.85);

        const cx = (a.x + b.x) / 2;
        const cy = (a.y + b.y) / 2;
        const isHeavy = aDashing || bDashing || a.giantTimer > 0 || b.giantTimer > 0;
        sim.pendingEvents.push({
          type: isHeavy ? 'heavy_bump' : 'bump',
          x: cx,
          y: cy,
        });
      }
    }
  }

  // Win condition
  const alivePlayers = sim.players.filter((p) => p.alive);
  if (alivePlayers.length <= 1) {
    sim.gameOver = true;
    room.phase = 'GAME_OVER';
    if (alivePlayers.length === 1) {
      sim.winnerId = alivePlayers[0].id;
      sim.winnerAvatarId = alivePlayers[0].avatarId;
      sim.winnerSkinId = alivePlayers[0].skinId;
      sim.winnerName = alivePlayers[0].name;
      sim.resultText = `${alivePlayers[0].name} Wins!`;
    } else {
      sim.isDraw = true;
      sim.resultText = 'Draw — Everyone Splashed!';
    }
  }

  broadcastToRoom(room, { type: 'match_state', snapshot: buildNetSnapshot(sim) });
}

function removeClientFromRoom(client: ConnectedClient): void {
  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  client.roomCode = null;
  if (!room) return;

  const idx = room.slots.findIndex((s) => s.clientId === client.id);
  if (idx !== -1) {
    room.slots.splice(idx, 1);
  }

  if (room.sim && room.phase === 'PLAYING') {
    const player = room.sim.players.find((p) => p.clientId === client.id);
    if (player) {
      player.clientId = null;
      player.isBot = true;
      player.name = `${player.shortName} (Bot)`;
    }
  }

  if (room.slots.length === 0) {
    rooms.delete(room.code);
    return;
  }

  if (room.hostClientId === client.id) {
    room.hostClientId = room.slots[0].clientId;
  }

  broadcastToRoom(room, { type: 'lobby_state', lobby: buildLobbyState(room) });
}

function handleClientMessage(client: ConnectedClient, rawData: string): void {
  let msg: ClientWsMessage;
  try {
    msg = JSON.parse(rawData) as ClientWsMessage;
  } catch {
    return;
  }

  if (!msg || typeof msg.type !== 'string') return;

  if (msg.type === 'create_room') {
    removeClientFromRoom(client);
    const code = generateRoomCode();
    const nickname = sanitizeNickname(msg.nickname);
    const initialMap: MapId = isValidMapId(msg.mapId) ? msg.mapId : 'beach';
    const initialAvatar: CharacterId = ROSTER.some((r) => r.id === msg.avatarId)
      ? (msg.avatarId as CharacterId)
      : ROSTER[0].id;
    const initialSkin: SkinId = isValidSkinForCharacter(initialAvatar, msg.skinId)
      ? msg.skinId
      : 'default';
    const room: GameRoom = {
      code,
      hostClientId: client.id,
      mapId: initialMap,
      fillBots: true,
      phase: 'LOBBY',
      slots: [
        {
          clientId: client.id,
          nickname,
          slotIndex: 0,
          characterId: ROSTER[0].id,
          avatarId: initialAvatar,
          skinId: initialSkin,
          inputX: 0,
          inputY: 0,
        },
      ],
      sim: null,
      lastActiveAt: Date.now(),
    };
    rooms.set(code, room);
    client.roomCode = code;
    sendMsg(client.ws, {
      type: 'room_joined',
      yourClientId: client.id,
      yourCharacterId: ROSTER[0].id,
      lobby: buildLobbyState(room),
    });
    return;
  }

  if (msg.type === 'join_room') {
    const code = sanitizeRoomCode(msg.roomCode);
    if (!code) {
      sendMsg(client.ws, { type: 'error', message: 'Enter a valid 4–8 character room code.' });
      return;
    }
    const room = rooms.get(code);
    if (!room) {
      sendMsg(client.ws, { type: 'error', message: `Room "${code}" was not found.` });
      return;
    }
    if (room.phase !== 'LOBBY') {
      sendMsg(client.ws, { type: 'error', message: 'Match already in progress. Wait for the host to return to lobby.' });
      return;
    }
    if (room.slots.length >= 4) {
      sendMsg(client.ws, { type: 'error', message: 'Room is full (4 / 4 players).' });
      return;
    }

    removeClientFromRoom(client);
    const usedIndices = new Set(room.slots.map((s) => s.slotIndex));
    let assignedIdx = 0;
    while (usedIndices.has(assignedIdx) && assignedIdx < 4) {
      assignedIdx++;
    }
    const charId = ROSTER[assignedIdx].id;
    const usedAvatars = new Set(room.slots.map((s) => s.avatarId));
    const defaultAvatar = ROSTER.find((r) => !usedAvatars.has(r.id))?.id ?? charId;
    const chosenAvatar: CharacterId = ROSTER.some((r) => r.id === msg.avatarId)
      ? (msg.avatarId as CharacterId)
      : defaultAvatar;
    const chosenSkin: SkinId = isValidSkinForCharacter(chosenAvatar, msg.skinId)
      ? msg.skinId
      : 'default';
    const nickname = sanitizeNickname(msg.nickname);

    room.slots.push({
      clientId: client.id,
      nickname,
      slotIndex: assignedIdx,
      characterId: charId,
      avatarId: chosenAvatar,
      skinId: chosenSkin,
      inputX: 0,
      inputY: 0,
    });
    room.lastActiveAt = Date.now();
    client.roomCode = code;

    sendMsg(client.ws, {
      type: 'room_joined',
      yourClientId: client.id,
      yourCharacterId: charId,
      lobby: buildLobbyState(room),
    });
    broadcastToRoom(room, { type: 'lobby_state', lobby: buildLobbyState(room) });
    return;
  }

  if (msg.type === 'leave_room') {
    removeClientFromRoom(client);
    return;
  }

  if (!client.roomCode) return;
  const room = rooms.get(client.roomCode);
  if (!room) return;
  room.lastActiveAt = Date.now();

  if (msg.type === 'select_avatar') {
    if (room.phase !== 'LOBBY') return;
    const valid = ROSTER.some((r) => r.id === msg.avatarId);
    if (!valid) return;
    const slot = room.slots.find((s) => s.clientId === client.id);
    if (!slot) return;
    slot.avatarId = msg.avatarId;
    if (msg.skinId !== undefined) {
      slot.skinId = isValidSkinForCharacter(msg.avatarId, msg.skinId) ? msg.skinId : 'default';
    } else if (!isValidSkinForCharacter(msg.avatarId, slot.skinId)) {
      slot.skinId = 'default';
    }
    broadcastToRoom(room, { type: 'lobby_state', lobby: buildLobbyState(room) });
    return;
  }

  if (msg.type === 'select_map') {
    if (client.id !== room.hostClientId || room.phase !== 'LOBBY') return;
    if (!isValidMapId(msg.mapId)) return;
    room.mapId = msg.mapId;
    broadcastToRoom(room, { type: 'lobby_state', lobby: buildLobbyState(room) });
    return;
  }

  if (msg.type === 'set_fill_bots') {
    if (client.id !== room.hostClientId || room.phase !== 'LOBBY') return;
    room.fillBots = Boolean(msg.fillBots);
    broadcastToRoom(room, { type: 'lobby_state', lobby: buildLobbyState(room) });
    return;
  }

  if (msg.type === 'start_match') {
    if (client.id !== room.hostClientId || room.phase !== 'LOBBY') return;
    const totalCombatants = room.fillBots ? 4 : room.slots.length;
    if (totalCombatants < 2) {
      sendMsg(client.ws, {
        type: 'error',
        message: 'Need at least 2 players (or enable AI Bots) to start.',
      });
      return;
    }
    room.phase = 'PLAYING';
    room.sim = createSimulation(room);
    broadcastToRoom(room, {
      type: 'match_started',
      lobby: buildLobbyState(room),
      snapshot: buildNetSnapshot(room.sim),
    });
    return;
  }

  if (msg.type === 'restart_match') {
    if (client.id !== room.hostClientId) return;
    for (const s of room.slots) {
      s.inputX = 0;
      s.inputY = 0;
    }
    room.phase = 'PLAYING';
    room.sim = createSimulation(room);
    broadcastToRoom(room, {
      type: 'match_started',
      lobby: buildLobbyState(room),
      snapshot: buildNetSnapshot(room.sim),
    });
    return;
  }

  if (msg.type === 'back_to_lobby') {
    if (client.id !== room.hostClientId) return;
    room.phase = 'LOBBY';
    room.sim = null;
    for (const s of room.slots) {
      s.inputX = 0;
      s.inputY = 0;
    }
    broadcastToRoom(room, { type: 'returned_to_lobby', lobby: buildLobbyState(room) });
    return;
  }

  if (room.phase !== 'PLAYING' || !room.sim) return;

  if (msg.type === 'player_input') {
    const slot = room.slots.find((s) => s.clientId === client.id);
    if (!slot) return;
    const ix = Number.isFinite(msg.ix) ? Math.max(-1, Math.min(1, msg.ix)) : 0;
    const iy = Number.isFinite(msg.iy) ? Math.max(-1, Math.min(1, msg.iy)) : 0;
    slot.inputX = ix;
    slot.inputY = iy;
    return;
  }

  if (msg.type === 'player_dash') {
    const player = room.sim.players.find((p) => p.clientId === client.id);
    if (player) {
      triggerDash(room.sim, player);
    }
    return;
  }

  if (msg.type === 'player_use_power') {
    const player = room.sim.players.find((p) => p.clientId === client.id);
    if (!player) return;
    const slotIndex = Number(msg.slotIndex);
    if (slotIndex === 0 || slotIndex === 1) {
      activatePowerSlot(room.sim, player, slotIndex);
    }
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const urlPath = (request.url || '').split('?')[0];
    if (urlPath === '/ws') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const clientId = crypto.randomUUID();
    const client: ConnectedClient = { id: clientId, ws, roomCode: null };
    clients.set(clientId, client);
    sendMsg(ws, { type: 'connected', clientId });

    ws.on('message', (data) => {
      handleClientMessage(client, String(data));
    });

    ws.on('close', () => {
      removeClientFromRoom(client);
      clients.delete(clientId);
    });
  });

  // Authoritative 30Hz multiplayer simulation tick loop
  setInterval(() => {
    for (const room of rooms.values()) {
      if (room.phase === 'PLAYING') {
        tickRoom(room, TICK_DT);
      }
    }
  }, Math.round(1000 / TICK_RATE_HZ));

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    app.use('*', async (req, res, next) => {
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        const template = fs.readFileSync(indexPath, 'utf-8');
        const html = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(html);
      } catch (err) {
        next(err);
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Bumper Island server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
