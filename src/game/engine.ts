import { MAP_THEMES, buildMapProps } from './maps';
import { sfx } from './sfx';
import { isValidSkinForCharacter, pickBotSkin } from './skins';
import type {
  CharacterId,
  FloatingText,
  HudSnapshot,
  MapId,
  MapProp,
  NetMatchSnapshot,
  Particle,
  PlayMode,
  Player,
  PowerPickup,
  PowerType,
  Shockwave,
  SkinId,
  Tile,
} from './types';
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
  assignPlayerRanks,
} from './types';

interface EngineCallbacks {
  mode?: PlayMode;
  mapId?: MapId;
  localPlayerId?: CharacterId;
  localCharacterId?: CharacterId;
  localSkinId?: SkinId;
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onGameOver: (snapshot: HudSnapshot) => void;
  onPauseToggle: () => void;
  onSendInput?: (ix: number, iy: number) => void;
  onSendDash?: () => void;
  onSendUsePower?: (slotIndex: number) => void;
}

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

export class BumperIslandEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private callbacks: EngineCallbacks;

  private tiles: Tile[] = [];
  private props: MapProp[] = [];
  private players: Player[] = [];
  private particles: Particle[] = [];
  private shockwaves: Shockwave[] = [];
  private pickups: PowerPickup[] = [];
  private floatingTexts: FloatingText[] = [];
  private nextPickupId = 1;

  private keys: Record<string, boolean> = {};
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private dashBufferTimer = 0;

  private shrinkTimer = SHRINK_INTERVAL;
  private currentRing = 1;
  private elapsedSeconds = 0;
  private powerDropTimer = FIRST_POWER_DROP_DELAY;
  private lastWarningBeepSecond = -1;

  private paused = false;
  private gameOver = false;
  private animTime = 0;
  private hitstopTimer = 0;
  private shakeMag = 0;
  private cameraZoom = 1;
  private emoteVfxTimer = 0;

  private mode: PlayMode;
  private mapId: MapId;
  private localPlayerId: CharacterId;
  private localCharacterId: CharacterId;
  private localSkinId: SkinId;
  private localPowersUsed = 0;
  private lastSentInputX = 0;
  private lastSentInputY = 0;
  private netInputTimer = 0;
  private netTargetPositions = new Map<CharacterId, { x: number; y: number }>();

  private rafId: number | null = null;
  private lastFrameTime = 0;
  private hudSyncAccumulator = 0;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundBlur: () => void;
  private boundVisibilityChange: () => void;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not initialize 2D canvas context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.mode = callbacks.mode ?? 'single';
    this.mapId = callbacks.mapId ?? 'beach';
    this.localPlayerId = callbacks.localPlayerId ?? 'player';
    this.localCharacterId = callbacks.localCharacterId ?? 'player';
    this.localSkinId = isValidSkinForCharacter(this.localCharacterId, callbacks.localSkinId)
      ? callbacks.localSkinId
      : 'default';

    this.configureCanvasResolution();

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundBlur = this.clearHeldInputs.bind(this);
    this.boundVisibilityChange = () => {
      if (document.hidden) {
        this.clearHeldInputs();
      }
    };

    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    document.addEventListener('visibilitychange', this.boundVisibilityChange);

    this.initGame();
    this.startLoop();
  }

  private configureCanvasResolution(): void {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = CANVAS_SIZE * dpr;
    this.canvas.height = CANVAS_SIZE * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  public initGame(mapId?: MapId, localCharacterId?: CharacterId, localSkinId?: SkinId): void {
    if (mapId) {
      this.mapId = mapId;
    }
    if (localCharacterId) {
      this.localCharacterId = localCharacterId;
    }
    if (localSkinId !== undefined) {
      this.localSkinId = isValidSkinForCharacter(this.localCharacterId, localSkinId)
        ? localSkinId
        : 'default';
    }
    this.tiles = [];
    this.props = buildMapProps(this.mapId);
    this.players = [];
    this.particles = [];
    this.shockwaves = [];
    this.pickups = [];
    this.floatingTexts = [];
    this.nextPickupId = 1;

    this.shrinkTimer = SHRINK_INTERVAL;
    this.currentRing = 1;
    this.elapsedSeconds = 0;
    this.powerDropTimer = FIRST_POWER_DROP_DELAY;
    this.localPowersUsed = 0;
    this.lastWarningBeepSecond = -1;
    this.gameOver = false;
    this.paused = false;
    this.hitstopTimer = 0;
    this.shakeMag = 0;
    this.cameraZoom = 1;
    this.emoteVfxTimer = 0;
    this.dashBufferTimer = 0;

    for (let r = 0; r < GRID_SIZE; r++) {
      for (let c = 0; c < GRID_SIZE; c++) {
        const isWater = r === 0 || r === GRID_SIZE - 1 || c === 0 || c === GRID_SIZE - 1;
        this.tiles.push({
          r,
          c,
          x: c * TILE_SIZE,
          y: r * TILE_SIZE,
          state: isWater ? 'water' : 'safe',
          variant: (r + c) % 2,
        });
      }
    }

    const humanEntry = ROSTER.find((r) => r.id === this.localCharacterId) ?? ROSTER[0];
    const botEntries = ROSTER.filter((r) => r.id !== humanEntry.id);
    const lineup = [
      {
        slotId: 'player' as CharacterId,
        avatar: humanEntry,
        skinId: this.localSkinId,
        isBot: false,
        name: `${humanEntry.shortName} (You)`,
        shortName: humanEntry.shortName,
      },
      ...botEntries.map((botChar, idx) => ({
        slotId: (`bot${idx + 1}`) as CharacterId,
        avatar: botChar,
        skinId: pickBotSkin(botChar.id),
        isBot: true,
        name: `${botChar.shortName} (Bot)`,
        shortName: botChar.shortName,
      })),
    ];

    lineup.forEach((entry, i) => {
      const spawn = SPAWN_POSITIONS[i];
      const toCenterAngle = Math.atan2(CANVAS_SIZE / 2 - spawn.y, CANVAS_SIZE / 2 - spawn.x);
      this.players.push({
        ...entry.avatar,
        id: entry.slotId,
        avatarId: entry.avatar.id,
        skinId: entry.skinId,
        name: entry.name,
        shortName: entry.shortName,
        isBot: entry.isBot,
        x: spawn.x,
        y: spawn.y,
        vx: 0,
        vy: 0,
        radius: 22,
        alive: true,
        dashCooldown: 0,
        dashTime: 0,
        facingX: Math.cos(toCenterAngle),
        facingY: Math.sin(toCenterAngle),
        botDecisionTimer: 0,
        hitFlash: 0,
        squashX: 1,
        squashY: 1,
        walkPhase: i * 1.5,
        eliminatedAt: null,
        bumpsLanded: 0,
        inventory: [],
        shieldTimer: 0,
        giantTimer: 0,
        rocketTimer: 0,
        hiddenInBush: false,
        revealTimer: 0,
      });
    });

    this.pushHudSnapshot(true);
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
    if (paused) {
      this.clearHeldInputs();
    } else {
      this.lastFrameTime = performance.now();
    }
  }

  public setVirtualMove(dx: number, dy: number): void {
    const mag = Math.hypot(dx, dy);
    if (mag > 1) {
      this.virtualMoveX = dx / mag;
      this.virtualMoveY = dy / mag;
    } else {
      this.virtualMoveX = dx;
      this.virtualMoveY = dy;
    }
  }

  public triggerPlayerDash(): void {
    sfx.unlock();
    if (this.paused || this.gameOver) return;
    if (this.mode === 'multiplayer') {
      const local = this.players.find((p) => p.id === this.localPlayerId);
      if (local && local.alive) {
        this.callbacks.onSendDash?.();
      }
      return;
    }

    const human = this.players[0];
    if (!human || !human.alive) return;

    if (human.dashCooldown <= 0) {
      this.triggerDash(human);
    } else {
      this.dashBufferTimer = 0.14;
    }
  }

  public usePlayerPowerSlot(slotIndex: number): void {
    sfx.unlock();
    if (this.paused || this.gameOver) return;
    if (this.mode === 'multiplayer') {
      const local = this.players.find((p) => p.id === this.localPlayerId);
      if (local && local.alive) {
        this.callbacks.onSendUsePower?.(slotIndex);
      }
      return;
    }

    const human = this.players[0];
    if (!human || !human.alive) return;
    this.activatePowerSlot(human, slotIndex);
  }

  public applyServerSnapshot(snapshot: NetMatchSnapshot): void {
    if (this.mode !== 'multiplayer') return;

    if (snapshot.tick === 0 || snapshot.elapsedSeconds < 0.1) {
      this.localPowersUsed = 0;
    }
    this.mapId = snapshot.mapId;
    for (let i = 0; i < this.tiles.length && i < snapshot.tiles.length; i++) {
      this.tiles[i].state = snapshot.tiles[i];
    }

    this.shrinkTimer = snapshot.shrinkTimer;
    this.currentRing = snapshot.currentRing;
    this.elapsedSeconds = snapshot.elapsedSeconds;
    this.powerDropTimer = snapshot.nextPowerDropIn;
    this.props = snapshot.props.map((pr) => ({ ...pr }));
    this.pickups = snapshot.pickups.map((pk) => ({ ...pk }));

    // Sync players cleanly while keeping smooth local render interpolation
    const syncedPlayers: Player[] = snapshot.players.map((np, idx) => {
      const existing = this.players.find((p) => p.id === np.id);
      const rosterEntry = ROSTER.find((r) => r.id === np.avatarId) ?? ROSTER[idx % ROSTER.length];
      this.netTargetPositions.set(np.id, { x: np.x, y: np.y });

      if (existing) {
        const dist = Math.hypot(np.x - existing.x, np.y - existing.y);
        if (dist > 140) {
          existing.x = np.x;
          existing.y = np.y;
        }
        existing.avatarId = np.avatarId;
        existing.skinId = np.skinId ?? 'default';
        existing.color = rosterEntry.color;
        existing.accentColor = rosterEntry.accentColor;
        existing.name = np.name;
        existing.shortName = np.shortName;
        existing.isBot = np.isBot;
        existing.vx = np.vx;
        existing.vy = np.vy;
        existing.facingX = np.facingX;
        existing.facingY = np.facingY;
        existing.alive = np.alive;
        existing.dashCooldown = np.dashCooldown;
        existing.dashTime = np.dashTime;
        existing.hitFlash = np.hitFlash;
        existing.bumpsLanded = np.bumpsLanded;
        existing.inventory = [...np.inventory];
        existing.shieldTimer = np.shieldTimer;
        existing.giantTimer = np.giantTimer;
        existing.rocketTimer = np.rocketTimer;
        existing.hiddenInBush = np.hiddenInBush;
        existing.revealTimer = np.revealTimer;
        return existing;
      }

      return {
        ...rosterEntry,
        id: np.id,
        avatarId: np.avatarId,
        skinId: np.skinId ?? 'default',
        name: np.name,
        shortName: np.shortName,
        isBot: np.isBot,
        x: np.x,
        y: np.y,
        vx: np.vx,
        vy: np.vy,
        radius: 22,
        alive: np.alive,
        dashCooldown: np.dashCooldown,
        dashTime: np.dashTime,
        facingX: np.facingX,
        facingY: np.facingY,
        botDecisionTimer: 0,
        hitFlash: np.hitFlash,
        squashX: 1,
        squashY: 1,
        walkPhase: idx * 1.5,
        eliminatedAt: null,
        bumpsLanded: np.bumpsLanded,
        inventory: [...np.inventory],
        shieldTimer: np.shieldTimer,
        giantTimer: np.giantTimer,
        rocketTimer: np.rocketTimer,
        hiddenInBush: np.hiddenInBush,
        revealTimer: np.revealTimer,
      };
    });
    this.players = syncedPlayers;

    const theme = MAP_THEMES[this.mapId];

    // Trigger local VFX & Web Audio SFX for server events
    for (const ev of snapshot.events) {
      if (ev.type === 'dash') {
        this.spawnParticles(ev.x, ev.y, '#ffffff', 10, 170);
        this.spawnShockwave(ev.x, ev.y, 48, 'rgba(255, 255, 255, 0.75)', 0.24);
        sfx.playDash();
      } else if (ev.type === 'bump') {
        this.spawnParticles(ev.x, ev.y, ev.color ?? '#ffffff', 9, 140);
        this.spawnShockwave(ev.x, ev.y, 38, 'rgba(255, 255, 255, 0.65)', 0.28);
        if (ev.text) this.spawnFloatingText(ev.x, ev.y - 32, ev.text, ev.color ?? '#ffffff');
        this.shakeMag = Math.max(this.shakeMag, 3);
        sfx.playBump(false);
      } else if (ev.type === 'heavy_bump') {
        this.spawnParticles(ev.x, ev.y, '#ffeb3b', 18, 240);
        this.spawnShockwave(ev.x, ev.y, 68, 'rgba(255, 235, 59, 0.92)', 0.28);
        this.hitstopTimer = 0.042;
        this.shakeMag = Math.max(this.shakeMag, 9);
        sfx.playBump(true);
      } else if (ev.type === 'splash') {
        this.spawnParticles(ev.x, ev.y, theme.splashColor, 24, 210);
        this.spawnShockwave(ev.x, ev.y, 72, theme.foamColor, 0.46);
        this.shakeMag = Math.max(this.shakeMag, 6);
        sfx.playSplash();
      } else if (ev.type === 'warning') {
        sfx.playWarningTick();
      } else if (ev.type === 'shrink') {
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        sfx.playShrink();
      } else if (ev.type === 'power_spawn') {
        sfx.playPowerSpawn();
      } else if (ev.type === 'power_pickup') {
        this.spawnParticles(ev.x, ev.y, ev.color ?? '#ffffff', 14, 150);
        if (ev.text) this.spawnFloatingText(ev.x, ev.y - 24, ev.text, ev.color ?? '#ffffff');
        sfx.playPowerPickup();
      } else if (ev.type === 'power_use') {
        if (ev.playerId === this.localPlayerId) {
          this.localPowersUsed += 1;
        }
        if (ev.text) this.spawnFloatingText(ev.x, ev.y - 42, ev.text, ev.color ?? '#ffffff');
        if (ev.powerType === 'shockwave') {
          this.spawnShockwave(ev.x, ev.y, 195, 'rgba(250, 204, 21, 0.95)', 0.38);
          this.spawnParticles(ev.x, ev.y, '#fde047', 24, 280);
          this.shakeMag = Math.max(this.shakeMag, 8);
        } else if (ev.powerType === 'rocket') {
          this.spawnParticles(ev.x, ev.y, '#ff6b35', 16, 220);
          this.spawnShockwave(ev.x, ev.y, 64, 'rgba(255, 107, 53, 0.85)', 0.3);
        } else {
          this.spawnShockwave(ev.x, ev.y, 62, ev.color ?? '#ffffff', 0.32);
        }
        if (ev.powerType) {
          sfx.playPowerActivate(ev.powerType);
        }
      }
    }

    const wasGameOver = this.gameOver;
    this.gameOver = snapshot.gameOver;

    const rankedNetPlayers = assignPlayerRanks(
      snapshot.players.map((p) => ({
        id: p.id,
        avatarId: p.avatarId,
        skinId: p.skinId ?? 'default',
        name: p.name,
        shortName: p.shortName,
        color: ROSTER.find((r) => r.id === p.avatarId)?.color ?? '#ffffff',
        isBot: p.isBot,
        alive: p.alive,
        survivalTime: p.survivalTime ?? (p.alive ? snapshot.elapsedSeconds : snapshot.elapsedSeconds),
        dashCooldown: p.dashCooldown,
        dashMaxCooldown: DASH_COOLDOWN,
        bumpsLanded: p.bumpsLanded,
        inventory: [...p.inventory],
        shieldTimer: p.shieldTimer,
        giantTimer: p.giantTimer,
        rocketTimer: p.rocketTimer,
        hiddenInBush: p.id === this.localPlayerId ? p.hiddenInBush : false,
      }))
    );

    const hudSnapshot: HudSnapshot = {
      localPlayerId: this.localPlayerId,
      mapId: this.mapId,
      shrinkTimer: snapshot.shrinkTimer,
      currentRing: snapshot.currentRing,
      isWarningActive: snapshot.isWarningActive,
      elapsedSeconds: snapshot.elapsedSeconds,
      nextPowerDropIn: snapshot.nextPowerDropIn,
      localPowersUsed: this.localPowersUsed,
      players: rankedNetPlayers,
      winnerId: snapshot.winnerId,
      winnerAvatarId: snapshot.winnerAvatarId,
      winnerSkinId: snapshot.winnerSkinId ?? null,
      winnerName: snapshot.winnerName,
      isDraw: snapshot.isDraw,
      resultText: snapshot.resultText,
    };

    if (snapshot.gameOver && !wasGameOver) {
      if (snapshot.winnerId) {
        const winner = this.players.find((p) => p.id === snapshot.winnerId);
        if (winner) {
          this.triggerVictoryBurst(winner);
        }
      }
      if (snapshot.winnerId === this.localPlayerId) {
        sfx.playVictory();
      } else {
        sfx.playDefeat();
      }
      this.callbacks.onGameOver(hudSnapshot);
    } else {
      this.callbacks.onHudUpdate(hudSnapshot);
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    document.removeEventListener('visibilitychange', this.boundVisibilityChange);
  }

  private clearHeldInputs(): void {
    this.keys = {};
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    if (this.mode === 'multiplayer' && (this.lastSentInputX !== 0 || this.lastSentInputY !== 0)) {
      this.lastSentInputX = 0;
      this.lastSentInputY = 0;
      this.callbacks.onSendInput?.(0, 0);
    }
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }

    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (!e.repeat && !this.gameOver) {
        this.callbacks.onPauseToggle();
      }
      return;
    }

    this.keys[e.code] = true;

    if (!e.repeat) {
      if (e.code === 'Space') {
        this.triggerPlayerDash();
      } else if (e.code === 'Digit1' || e.code === 'KeyQ') {
        this.usePlayerPowerSlot(0);
      } else if (e.code === 'Digit2' || e.code === 'KeyE') {
        this.usePlayerPowerSlot(1);
      }
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys[e.code] = false;
  }

  private triggerDash(p: Player): void {
    if (!p.alive || p.dashCooldown > 0) return;
    p.dashTime = DASH_DURATION;
    p.dashCooldown = DASH_COOLDOWN;
    p.revealTimer = Math.max(p.revealTimer, 0.75);
    p.vx = p.facingX * DASH_SPEED;
    p.vy = p.facingY * DASH_SPEED;
    p.squashX = 1.28;
    p.squashY = 0.78;
    this.spawnParticles(p.x, p.y, '#ffffff', 10, 170);
    this.spawnShockwave(p.x, p.y, 48, 'rgba(255, 255, 255, 0.75)', 0.24);
    sfx.playDash();
  }

  private activatePowerSlot(p: Player, slotIndex: number): boolean {
    if (!p.alive) return false;
    if (slotIndex < 0 || slotIndex >= p.inventory.length) return false;

    const powerType = p.inventory[slotIndex];
    p.inventory.splice(slotIndex, 1);
    p.revealTimer = Math.max(p.revealTimer, 0.9);
    if (p.id === this.localPlayerId) {
      this.localPowersUsed += 1;
    }

    const def = POWERS[powerType];
    this.spawnFloatingText(p.x, p.y - 42, `${def.shortName}!`, def.color);
    sfx.playPowerActivate(powerType);

    if (powerType === 'rocket') {
      p.rocketTimer = 0.42;
      p.dashTime = Math.max(p.dashTime, 0.42);
      p.vx = p.facingX * 760;
      p.vy = p.facingY * 760;
      p.squashX = 1.38;
      p.squashY = 0.72;
      this.spawnParticles(p.x, p.y, '#ff6b35', 18, 220);
      this.spawnShockwave(p.x, p.y, 64, 'rgba(255, 107, 53, 0.85)', 0.3);
    } else if (powerType === 'shield') {
      p.shieldTimer = 5.0;
      this.spawnShockwave(p.x, p.y, 58, 'rgba(56, 189, 248, 0.85)', 0.32);
    } else if (powerType === 'shockwave') {
      const blastRadius = 195;
      this.spawnShockwave(p.x, p.y, blastRadius, 'rgba(250, 204, 21, 0.95)', 0.38);
      this.spawnParticles(p.x, p.y, '#fde047', 26, 280);
      this.shakeMag = Math.max(this.shakeMag, 8);
      this.hitstopTimer = Math.max(this.hitstopTimer, 0.036);

      for (const other of this.players) {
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
            this.spawnFloatingText(other.x, other.y - 36, 'Blocked!', '#38bdf8');
            this.spawnShockwave(other.x, other.y, 44, 'rgba(56, 189, 248, 0.9)', 0.24);
          } else {
            other.vx += nx * 740 * falloff * resist;
            other.vy += ny * 740 * falloff * resist;
            other.hitFlash = 0.18;
            other.squashX = 0.72;
            other.squashY = 1.3;
            p.bumpsLanded += 1;
          }
        }
      }
    } else if (powerType === 'giant') {
      p.giantTimer = 6.0;
      p.squashX = 1.3;
      p.squashY = 1.3;
      this.spawnShockwave(p.x, p.y, 70, 'rgba(192, 132, 252, 0.9)', 0.34);
      this.spawnParticles(p.x, p.y, '#c084fc', 16, 180);
    }

    this.pushHudSnapshot(true);
    return true;
  }

  private spawnPowerDrop(): void {
    if (this.pickups.length >= MAX_ACTIVE_PICKUPS) return;

    const safeTiles = this.tiles.filter(
      (t) =>
        t.state === 'safe' &&
        !this.pickups.some((pk) => pk.r === t.r && pk.c === t.c) &&
        !this.props.some((pr) => pr.r === t.r && pr.c === t.c && pr.kind !== 'bush')
    );
    if (safeTiles.length === 0) return;

    const tile = safeTiles[Math.floor(Math.random() * safeTiles.length)];
    const type = POWER_LIST[Math.floor(Math.random() * POWER_LIST.length)];

    this.pickups.push({
      id: this.nextPickupId++,
      type,
      r: tile.r,
      c: tile.c,
      x: tile.x + TILE_SIZE / 2,
      y: tile.y + TILE_SIZE / 2,
      dropTimer: 0.85,
      bobPhase: Math.random() * Math.PI * 2,
    });
    sfx.playPowerSpawn();
  }

  private triggerVictoryBurst(winner: Player): void {
    const colors = ['#ffcc00', '#ff6b35', '#38bdf8', '#4ade80', '#f472b6', '#ffffff'];
    for (const c of colors) {
      this.spawnParticles(winner.x, winner.y - 16, c, 8, 250);
    }
    this.spawnShockwave(winner.x, winner.y, 110, 'rgba(255, 204, 0, 0.9)', 0.48);
  }

  private spawnParticles(x: number, y: number, color: string, count: number, maxSpeed = 190): void {
    const cap = 220;
    for (let i = 0; i < count; i++) {
      if (this.particles.length >= cap) {
        this.particles.shift();
      }
      const angle = Math.random() * Math.PI * 2;
      const speed = 50 + Math.random() * maxSpeed;
      const life = 0.32 + Math.random() * 0.24;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life,
        maxLife: life,
        size: 3.5 + Math.random() * 4.5,
        color,
      });
    }
  }

  private spawnShockwave(x: number, y: number, maxRadius: number, color: string, life = 0.32): void {
    this.shockwaves.push({
      x,
      y,
      radius: 10,
      maxRadius,
      life,
      maxLife: life,
      color,
    });
  }

  private spawnFloatingText(x: number, y: number, text: string, color: string): void {
    this.floatingTexts.push({
      x,
      y,
      text,
      color,
      life: 0.9,
      maxLife: 0.9,
    });
  }

  private startLoop(): void {
    this.lastFrameTime = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastFrameTime) / 1000;
      this.lastFrameTime = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);

      this.animTime += dt;

      if (!this.paused) {
        this.update(dt);
      }
      this.draw();

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  private getEffectiveRadius(p: Player): number {
    return p.giantTimer > 0 ? p.radius * 1.38 : p.radius;
  }

  private updateBotAI(bot: Player, dt: number): void {
    if (!bot.alive) return;

    const centerX = CANVAS_SIZE / 2;
    const centerY = CANVAS_SIZE / 2;

    const lookAhead = this.mapId === 'glacier' ? 0.34 : 0.12;
    const predCol = Math.floor((bot.x + bot.vx * lookAhead) / TILE_SIZE);
    const predRow = Math.floor((bot.y + bot.vy * lookAhead) / TILE_SIZE);
    const predTile = this.tiles.find((t) => t.r === predRow && t.c === predCol);
    const col = Math.floor(bot.x / TILE_SIZE);
    const row = Math.floor(bot.y / TILE_SIZE);
    const currentTile = this.tiles.find((t) => t.r === row && t.c === col);

    let targetX = centerX;
    let targetY = centerY;

    const onDangerTile =
      !currentTile || currentTile.state !== 'safe' || !predTile || predTile.state !== 'safe';

    // Tactical Bot Power Usage according to situation
    if (bot.inventory.length > 0) {
      for (let idx = 0; idx < bot.inventory.length; idx++) {
        const pwr = bot.inventory[idx];
        const nearbyEnemies = this.players.filter((other) => {
          if (other.id === bot.id || !other.alive) return false;
          const d = Math.hypot(other.x - bot.x, other.y - bot.y);
          const hidden = other.hiddenInBush && other.revealTimer <= 0 && other.giantTimer <= 0;
          return d < (hidden ? 105 : 165);
        });
        const dashingThreat = nearbyEnemies.some((e) => e.dashTime > 0);

        if (pwr === 'rocket' && onDangerTile) {
          const toCenterAngle = Math.atan2(centerY - bot.y, centerX - bot.x);
          bot.facingX = Math.cos(toCenterAngle);
          bot.facingY = Math.sin(toCenterAngle);
          this.activatePowerSlot(bot, idx);
          break;
        }
        if (pwr === 'shield' && bot.shieldTimer <= 0 && (dashingThreat || nearbyEnemies.length >= 2)) {
          this.activatePowerSlot(bot, idx);
          break;
        }
        if (pwr === 'shockwave' && nearbyEnemies.length >= 1 && nearbyEnemies.some((e) => Math.hypot(e.x - bot.x, e.y - bot.y) < 145)) {
          this.activatePowerSlot(bot, idx);
          break;
        }
        if (pwr === 'giant' && bot.giantTimer <= 0 && nearbyEnemies.length >= 1) {
          this.activatePowerSlot(bot, idx);
          break;
        }
        if (pwr === 'rocket' && !onDangerTile && nearbyEnemies.length > 0) {
          const target = nearbyEnemies[0];
          const angle = Math.atan2(target.y - bot.y, target.x - bot.x);
          bot.facingX = Math.cos(angle);
          bot.facingY = Math.sin(angle);
          if (Math.random() < 0.04 * (dt * 60)) {
            this.activatePowerSlot(bot, idx);
            break;
          }
        }
      }
    }

    if (onDangerTile) {
      targetX = centerX;
      targetY = centerY;
    } else {
      // Check if a landed power pickup is nearby and inventory has space
      let bestPickup: PowerPickup | null = null;
      let bestPickupDist = 380;
      if (bot.inventory.length < MAX_INVENTORY_SLOTS) {
        for (const pk of this.pickups) {
          if (pk.dropTimer > 0) continue;
          const tile = this.tiles.find((t) => t.r === pk.r && t.c === pk.c);
          if (!tile || tile.state !== 'safe') continue;
          const d = Math.hypot(pk.x - bot.x, pk.y - bot.y);
          if (d < bestPickupDist) {
            bestPickupDist = d;
            bestPickup = pk;
          }
        }
      }

      let nearest: Player | null = null;
      let minDist = Infinity;
      for (const other of this.players) {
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
          this.triggerDash(bot);
        }
      }
    }

    let dx = targetX - bot.x;
    let dy = targetY - bot.y;

    // Obstacle avoidance around rocks and trees
    for (const prop of this.props) {
      if (prop.kind === 'bush') continue;
      const ox = bot.x - prop.x;
      const oy = bot.y - prop.y;
      const od = Math.hypot(ox, oy);
      const avoidRadius = prop.radius + this.getEffectiveRadius(bot) + 28;
      if (od < avoidRadius && od > 0.01) {
        const weight = ((avoidRadius - od) / avoidRadius) * 140;
        dx += (ox / od) * weight + (-oy / od) * weight * 0.45;
        dy += (oy / od) * weight + (ox / od) * weight * 0.45;
      }
    }

    const dist = Math.hypot(dx, dy);
    if (dist > 5 && bot.dashTime <= 0) {
      const steerScale = MAP_THEMES[this.mapId].steerScale;
      bot.facingX = dx / dist;
      bot.facingY = dy / dist;
      const moveSpeed = 185 * steerScale;
      bot.vx += bot.facingX * moveSpeed * dt * 8;
      bot.vy += bot.facingY * moveSpeed * dt * 8;
    }
  }

  private update(dt: number): void {
    this.shakeMag *= Math.pow(0.82, dt * 60);
    if (this.shakeMag < 0.2) this.shakeMag = 0;

    for (const pt of this.particles) {
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vx *= Math.pow(0.92, dt * 60);
      pt.vy *= Math.pow(0.92, dt * 60);
      pt.life -= dt;
    }
    this.particles = this.particles.filter((pt) => pt.life > 0);

    for (const sw of this.shockwaves) {
      sw.life -= dt;
      const progress = 1 - Math.max(0, sw.life / sw.maxLife);
      sw.radius = 12 + (sw.maxRadius - 12) * progress;
    }
    this.shockwaves = this.shockwaves.filter((sw) => sw.life > 0);

    for (const ft of this.floatingTexts) {
      ft.y -= 34 * dt;
      ft.life -= dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.life > 0);

    // Smooth dynamic camera zoom as the safe island shrinks
    const activeTiles = Math.max(2, GRID_SIZE - this.currentRing * 2);
    const marginTiles = this.currentRing <= 1 ? 2 : 2.6;
    const targetZoom = Math.min(3.4, GRID_SIZE / (activeTiles + marginTiles));
    this.cameraZoom += (targetZoom - this.cameraZoom) * Math.min(1, dt * 2.6);

    if (this.gameOver) {
      this.updateWinnerEmoteVfx(dt);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      return;
    }

    if (this.mode === 'multiplayer') {
      this.updateMultiplayerClient(dt);
      return;
    }

    this.elapsedSeconds += dt;

    // 1. Power-Up Drops ("drop later in the game")
    this.powerDropTimer -= dt;
    if (this.powerDropTimer <= 0) {
      this.spawnPowerDrop();
      this.powerDropTimer = POWER_DROP_INTERVAL;
    }

    for (let i = this.pickups.length - 1; i >= 0; i--) {
      const pk = this.pickups[i];
      if (pk.dropTimer > 0) {
        pk.dropTimer = Math.max(0, pk.dropTimer - dt);
        if (pk.dropTimer === 0) {
          this.spawnShockwave(pk.x, pk.y, 40, POWERS[pk.type].glowColor, 0.25);
        }
      }
      const tile = this.tiles.find((t) => t.r === pk.r && t.c === pk.c);
      if (!tile || tile.state === 'water') {
        this.spawnParticles(pk.x, pk.y, '#93e5ff', 10, 100);
        this.pickups.splice(i, 1);
      }
    }

    // 2. Island Shrinking Timer
    if (this.currentRing < MAX_RING) {
      this.shrinkTimer -= dt;

      if (this.shrinkTimer <= WARNING_THRESHOLD && this.shrinkTimer > 0) {
        let transitioned = false;
        for (const t of this.tiles) {
          if (
            t.state === 'safe' &&
            (t.r === this.currentRing ||
              t.r === GRID_SIZE - 1 - this.currentRing ||
              t.c === this.currentRing ||
              t.c === GRID_SIZE - 1 - this.currentRing)
          ) {
            t.state = 'warning';
            transitioned = true;
          }
        }
        const wholeSecond = Math.ceil(this.shrinkTimer);
        if (transitioned || wholeSecond !== this.lastWarningBeepSecond) {
          this.lastWarningBeepSecond = wholeSecond;
          sfx.playWarningTick();
        }
      }

      if (this.shrinkTimer <= 0) {
        const theme = MAP_THEMES[this.mapId];
        for (const t of this.tiles) {
          if (t.state === 'warning') {
            t.state = 'water';
            this.spawnParticles(t.x + TILE_SIZE / 2, t.y + TILE_SIZE / 2, theme.splashColor, 5, 110);
          }
        }
        // Sink map props sitting on submerged water tiles
        for (let i = this.props.length - 1; i >= 0; i--) {
          const pr = this.props[i];
          const tile = this.tiles.find((t) => t.r === pr.r && t.c === pr.c);
          if (!tile || tile.state === 'water') {
            this.spawnParticles(pr.x, pr.y, theme.splashColor, 12, 130);
            this.props.splice(i, 1);
          }
        }
        this.currentRing++;
        this.shrinkTimer = SHRINK_INTERVAL;
        this.lastWarningBeepSecond = -1;
        this.shakeMag = Math.max(this.shakeMag, 4.5);
        sfx.playShrink();
      }
    } else {
      this.shrinkTimer = 0;
    }

    // 3. Human Player Input & Buffered Dash
    const human = this.players[0];
    if (this.dashBufferTimer > 0) {
      this.dashBufferTimer -= dt;
      if (human && human.alive && human.dashCooldown <= 0) {
        this.dashBufferTimer = 0;
        this.triggerDash(human);
      }
    }

    const theme = MAP_THEMES[this.mapId];

    if (human && human.alive && human.dashTime <= 0) {
      let ix = this.virtualMoveX;
      let iy = this.virtualMoveY;
      if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
      if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
      if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
      if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

      const len = Math.hypot(ix, iy);
      if (len > 0.05) {
        human.facingX = ix / len;
        human.facingY = iy / len;
        const factor = Math.min(1, len);
        human.vx += human.facingX * 210 * theme.steerScale * factor * dt * 8;
        human.vy += human.facingY * 210 * theme.steerScale * factor * dt * 8;
      }
    }

    // 4. Update All Players & Power Pickups
    for (const p of this.players) {
      if (!p.alive) continue;

      if (p.isBot) {
        this.updateBotAI(p, dt);
      }

      if (p.dashCooldown > 0) p.dashCooldown = Math.max(0, p.dashCooldown - dt);
      if (p.dashTime > 0) p.dashTime = Math.max(0, p.dashTime - dt);
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.shieldTimer > 0) p.shieldTimer = Math.max(0, p.shieldTimer - dt);
      if (p.giantTimer > 0) p.giantTimer = Math.max(0, p.giantTimer - dt);
      if (p.rocketTimer > 0) {
        p.rocketTimer = Math.max(0, p.rocketTimer - dt);
        if (Math.random() < 0.7) {
          this.spawnParticles(p.x - p.facingX * 18, p.y - p.facingY * 18, '#ff9800', 2, 80);
        }
      }
      if (p.revealTimer > 0) p.revealTimer = Math.max(0, p.revealTimer - dt);

      p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);

      const speedMag = Math.hypot(p.vx, p.vy);
      if (speedMag > 15) {
        p.walkPhase += Math.min(18, speedMag * 0.045) * dt;
      }
      if (this.mapId === 'glacier' && speedMag > 105 && Math.random() < 0.36) {
        this.spawnParticles(p.x, p.y + 14, '#e0f2fe', 1, 35);
      }

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const friction = p.dashTime > 0 || p.rocketTimer > 0 ? 0.96 : theme.friction;
      const frameAdjustedFriction = Math.pow(friction, dt * 60);
      p.vx *= frameAdjustedFriction;
      p.vy *= frameAdjustedFriction;

      // Solid map prop collisions (rocks & tree trunks) + bush stealth check
      const pRadius = this.getEffectiveRadius(p);
      let insideBush = false;
      for (const prop of this.props) {
        const dx = p.x - prop.x;
        const dy = p.y - prop.y;
        const dist = Math.hypot(dx, dy);

        if (prop.kind === 'bush') {
          if (dist < prop.radius + 4) {
            insideBush = true;
            if (!p.hiddenInBush || (speedMag > 90 && Math.random() < 0.18)) {
              this.spawnParticles(prop.x, prop.y - 6, theme.propPalette.bushHighlight, 2, 55);
            }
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
              p.squashX = 0.82;
              p.squashY = 1.2;
              this.spawnParticles(prop.x + nx * prop.radius, prop.y + ny * prop.radius, '#ffffff', 6, 120);
              this.shakeMag = Math.max(this.shakeMag, 2.5);
              sfx.playBump(false);
            }
          }
        }
      }
      p.hiddenInBush = insideBush;

      // Pickup collection (Max 2 slots!)
      if (p.inventory.length < MAX_INVENTORY_SLOTS) {
        for (let i = this.pickups.length - 1; i >= 0; i--) {
          const pk = this.pickups[i];
          if (pk.dropTimer > 0) continue;
          if (Math.hypot(pk.x - p.x, pk.y - p.y) < pRadius + 22) {
            p.inventory.push(pk.type);
            const def = POWERS[pk.type];
            this.spawnParticles(pk.x, pk.y, def.color, 14, 150);
            this.spawnFloatingText(pk.x, pk.y - 24, `+${def.shortName}`, def.color);
            this.pickups.splice(i, 1);
            sfx.playPowerPickup();
            this.pushHudSnapshot(true);
            break;
          }
        }
      }

      const col = Math.floor(p.x / TILE_SIZE);
      const row = Math.floor(p.y / TILE_SIZE);
      const tile = this.tiles.find((t) => t.r === row && t.c === col);

      if (!tile || tile.state === 'water') {
        p.alive = false;
        p.hiddenInBush = false;
        p.eliminatedAt = this.elapsedSeconds;
        this.spawnParticles(p.x, p.y, theme.splashColor, 26, 220);
        this.spawnShockwave(p.x, p.y, 74, theme.foamColor, 0.48);
        this.shakeMag = Math.max(this.shakeMag, 6.5);
        sfx.playSplash();
        this.pushHudSnapshot(true);
      }
    }

    // 5. Bouncy Player-to-Player Collisions
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (!a.alive || !b.alive) continue;

        const rA = this.getEffectiveRadius(a);
        const rB = this.getEffectiveRadius(b);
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

          // Bubble shield blocks & reflects incoming knockback
          if (b.shieldTimer > 0 && a.shieldTimer <= 0) {
            a.vx -= nx * (aPower * 0.7 + bPower) * aResist;
            a.vy -= ny * (aPower * 0.7 + bPower) * aResist;
            this.spawnShockwave(b.x, b.y, 50, 'rgba(56, 189, 248, 0.9)', 0.25);
          } else if (a.shieldTimer > 0 && b.shieldTimer <= 0) {
            b.vx += nx * (bPower * 0.7 + aPower) * bResist;
            b.vy += ny * (bPower * 0.7 + aPower) * bResist;
            this.spawnShockwave(a.x, a.y, 50, 'rgba(56, 189, 248, 0.9)', 0.25);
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
          a.squashX = 0.76;
          a.squashY = 1.26;
          b.squashX = 0.76;
          b.squashY = 1.26;

          const cx = (a.x + b.x) / 2;
          const cy = (a.y + b.y) / 2;
          const isHeavy = aDashing || bDashing || a.giantTimer > 0 || b.giantTimer > 0;

          this.spawnParticles(cx, cy, isHeavy ? '#ffeb3b' : '#ffffff', isHeavy ? 18 : 9, isHeavy ? 240 : 140);
          this.spawnShockwave(
            cx,
            cy,
            isHeavy ? 68 : 38,
            isHeavy ? 'rgba(255, 235, 59, 0.92)' : 'rgba(255, 255, 255, 0.65)',
            0.28
          );

          if (isHeavy) {
            this.hitstopTimer = 0.042;
            this.shakeMag = Math.max(this.shakeMag, 9);
          } else {
            this.shakeMag = Math.max(this.shakeMag, 3);
          }
          sfx.playBump(isHeavy);
        }
      }
    }

    // 6. Check Win Condition
    const alivePlayers = this.players.filter((p) => p.alive);
    if (alivePlayers.length <= 1) {
      this.gameOver = true;
      if (alivePlayers.length === 1) {
        this.triggerVictoryBurst(alivePlayers[0]);
      }
      const snapshot = this.buildHudSnapshot();
      if (snapshot.winnerId === this.localPlayerId) {
        sfx.playVictory();
      } else {
        sfx.playDefeat();
      }
      this.callbacks.onGameOver(snapshot);
      return;
    }

    this.hudSyncAccumulator += dt;
    if (this.hudSyncAccumulator >= 0.08) {
      this.hudSyncAccumulator = 0;
      this.pushHudSnapshot(false);
    }
  }

  private buildHudSnapshot(): HudSnapshot {
    const alivePlayers = this.players.filter((p) => p.alive);
    const isWarningActive = this.tiles.some((t) => t.state === 'warning');

    let winnerId: HudSnapshot['winnerId'] = null;
    let winnerAvatarId: HudSnapshot['winnerAvatarId'] = null;
    let winnerSkinId: HudSnapshot['winnerSkinId'] = null;
    let winnerName: string | null = null;
    let isDraw = false;
    let resultText = '';

    if (this.gameOver) {
      if (alivePlayers.length === 1) {
        winnerId = alivePlayers[0].id;
        winnerAvatarId = alivePlayers[0].avatarId;
        winnerSkinId = alivePlayers[0].skinId;
        winnerName = alivePlayers[0].name;
        resultText = `${alivePlayers[0].name} Wins!`;
      } else {
        isDraw = true;
        resultText = 'Draw — Everyone Splashed!';
      }
    }

    const rankedPlayers = assignPlayerRanks(
      this.players.map((p) => ({
        id: p.id,
        avatarId: p.avatarId,
        skinId: p.skinId,
        name: p.name,
        shortName: p.shortName,
        color: p.color,
        isBot: p.isBot,
        alive: p.alive,
        survivalTime: p.alive ? this.elapsedSeconds : (p.eliminatedAt ?? this.elapsedSeconds),
        dashCooldown: p.dashCooldown,
        dashMaxCooldown: DASH_COOLDOWN,
        bumpsLanded: p.bumpsLanded,
        inventory: [...p.inventory],
        shieldTimer: p.shieldTimer,
        giantTimer: p.giantTimer,
        rocketTimer: p.rocketTimer,
        hiddenInBush: p.id === this.localPlayerId ? p.hiddenInBush : false,
      }))
    );

    return {
      localPlayerId: this.localPlayerId,
      mapId: this.mapId,
      shrinkTimer: Math.max(0, this.shrinkTimer),
      currentRing: this.currentRing,
      isWarningActive,
      elapsedSeconds: this.elapsedSeconds,
      nextPowerDropIn: Math.max(0, this.powerDropTimer),
      localPowersUsed: this.localPowersUsed,
      players: rankedPlayers,
      winnerId,
      winnerAvatarId,
      winnerSkinId,
      winnerName,
      isDraw,
      resultText,
    };
  }

  private updateMultiplayerClient(dt: number): void {
    // Gather local directional input and send to server on change / heartbeat
    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keys['KeyW'] || this.keys['ArrowUp']) iy -= 1;
    if (this.keys['KeyS'] || this.keys['ArrowDown']) iy += 1;
    if (this.keys['KeyA'] || this.keys['ArrowLeft']) ix -= 1;
    if (this.keys['KeyD'] || this.keys['ArrowRight']) ix += 1;

    const len = Math.hypot(ix, iy);
    const normX = len > 0.05 ? ix / Math.max(1, len) : 0;
    const normY = len > 0.05 ? iy / Math.max(1, len) : 0;

    this.netInputTimer += dt;
    const changed =
      Math.abs(normX - this.lastSentInputX) > 0.04 ||
      Math.abs(normY - this.lastSentInputY) > 0.04;
    if (changed || this.netInputTimer >= 0.08) {
      this.netInputTimer = 0;
      this.lastSentInputX = normX;
      this.lastSentInputY = normY;
      this.callbacks.onSendInput?.(normX, normY);
    }

    // Smoothly interpolate / extrapolate players between 30Hz snapshots
    for (const p of this.players) {
      if (!p.alive) continue;
      const target = this.netTargetPositions.get(p.id);
      if (target) {
        target.x += p.vx * dt;
        target.y += p.vy * dt;
        p.x += (target.x - p.x) * Math.min(1, dt * 20);
        p.y += (target.y - p.y) * Math.min(1, dt * 20);
      } else {
        p.x += p.vx * dt;
        p.y += p.vy * dt;
      }

      const speedMag = Math.hypot(p.vx, p.vy);
      if (speedMag > 15) {
        p.walkPhase += Math.min(18, speedMag * 0.045) * dt;
      }
      if (this.mapId === 'glacier' && speedMag > 105 && Math.random() < 0.36) {
        this.spawnParticles(p.x, p.y + 14, '#e0f2fe', 1, 35);
      }
      if (p.rocketTimer > 0 && Math.random() < 0.65) {
        this.spawnParticles(p.x - p.facingX * 18, p.y - p.facingY * 18, '#ff9800', 2, 80);
      }
      p.squashX += (1 - p.squashX) * Math.min(1, dt * 14);
      p.squashY += (1 - p.squashY) * Math.min(1, dt * 14);
    }
  }

  private pushHudSnapshot(force: boolean): void {
    if (force || this.hudSyncAccumulator === 0) {
      this.callbacks.onHudUpdate(this.buildHudSnapshot());
    }
  }

  private draw(): void {
    const ctx = this.ctx;
    const theme = MAP_THEMES[this.mapId];
    ctx.save();

    // 1. Themed Liquid Backdrop (fills screen prior to camera zoom/shake)
    const oceanGrad = ctx.createLinearGradient(0, 0, 0, CANVAS_SIZE);
    oceanGrad.addColorStop(0, theme.oceanColors[0]);
    oceanGrad.addColorStop(0.5, theme.oceanColors[1]);
    oceanGrad.addColorStop(1, theme.oceanColors[2]);
    ctx.fillStyle = oceanGrad;
    ctx.fillRect(0, 0, CANVAS_SIZE, CANVAS_SIZE);

    // Apply screen-space shake + smooth center-anchored camera zoom
    const shakeX = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    const shakeY = this.shakeMag > 0.2 ? (Math.random() - 0.5) * this.shakeMag * 2 : 0;
    ctx.translate(CANVAS_SIZE / 2 + shakeX, CANVAS_SIZE / 2 + shakeY);
    ctx.scale(this.cameraZoom, this.cameraZoom);
    ctx.translate(-CANVAS_SIZE / 2, -CANVAS_SIZE / 2);

    // Animated caustic waves / magma veins / jungle ripples
    ctx.save();
    ctx.strokeStyle = theme.waveColor;
    ctx.lineWidth = Math.max(1.2, 2.2 / Math.sqrt(this.cameraZoom));
    for (let row = 0; row < 16; row++) {
      const baseY = row * 72 + ((this.animTime * 12) % 72) - 36;
      ctx.beginPath();
      for (let x = -48; x <= CANVAS_SIZE + 48; x += 36) {
        const wy = baseY + Math.sin(x * 0.02 + this.animTime * 1.8 + row) * 6;
        if (x === -48) ctx.moveTo(x, wy);
        else ctx.lineTo(x, wy);
      }
      ctx.stroke();
    }

    // Subtle biome-specific backdrop details
    if (this.mapId === 'volcanic') {
      for (let i = 0; i < 14; i++) {
        const bx = ((i * 193 + 60) % (CANVAS_SIZE - 80)) + 40;
        const by = ((i * 257 + Math.floor(this.animTime * 18)) % (CANVAS_SIZE - 80)) + 40;
        const pulse = 0.5 + 0.5 * Math.sin(this.animTime * 3.4 + i);
        ctx.fillStyle = `rgba(251, 146, 60, ${0.18 + pulse * 0.2})`;
        ctx.beginPath();
        ctx.arc(bx, by, 5 + pulse * 6, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (this.mapId === 'glacier') {
      ctx.fillStyle = 'rgba(224, 242, 254, 0.14)';
      for (let i = 0; i < 10; i++) {
        const ix = ((i * 211 + Math.floor(this.animTime * 8)) % (CANVAS_SIZE - 60)) + 30;
        const iy = ((i * 179 + 40) % (CANVAS_SIZE - 60)) + 30;
        ctx.beginPath();
        ctx.moveTo(ix, iy - 10);
        ctx.lineTo(ix + 14, iy);
        ctx.lineTo(ix + 4, iy + 12);
        ctx.lineTo(ix - 12, iy + 4);
        ctx.closePath();
        ctx.fill();
      }
    } else if (this.mapId === 'jungle') {
      ctx.fillStyle = 'rgba(52, 211, 153, 0.16)';
      for (let i = 0; i < 10; i++) {
        const lx = ((i * 223 + 45) % (CANVAS_SIZE - 80)) + 40;
        const ly = ((i * 167 + 55) % (CANVAS_SIZE - 80)) + 40;
        ctx.beginPath();
        ctx.arc(lx, ly, 10, 0.3, Math.PI * 2 - 0.3);
        ctx.lineTo(lx, ly);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();

    // 2. 3D Island Cliff Skirt & Shoreline Foam
    for (const tile of this.tiles) {
      if (tile.state === 'water') continue;

      const jitterX = tile.state === 'warning' ? Math.sin(this.animTime * 42 + tile.r * 3) * 1.6 : 0;
      const jitterY = tile.state === 'warning' ? Math.cos(this.animTime * 38 + tile.c * 5) * 1.2 : 0;
      const tx = tile.x + jitterX;
      const ty = tile.y + jitterY;

      const foamPulse = Math.sin(this.animTime * 3 + tile.r + tile.c) * 2.5;
      ctx.fillStyle = theme.foamColor;
      this.roundRect(ctx, tx - 4 - foamPulse * 0.4, ty - 2, TILE_SIZE + 8 + foamPulse * 0.8, TILE_SIZE + 20, 12);
      ctx.fill();

      // Deep 3D Cliff Wall with natural geological strata / icicles
      ctx.fillStyle = tile.state === 'warning' ? theme.warningCliffColor : theme.cliffColor;
      this.roundRect(ctx, tx + 2, ty + 12, TILE_SIZE - 4, TILE_SIZE - 2, 10);
      ctx.fill();

      if (tile.state === 'safe') {
        if (this.mapId === 'glacier') {
          ctx.fillStyle = 'rgba(224, 242, 254, 0.52)';
          ctx.beginPath();
          ctx.moveTo(tx + 12, ty + TILE_SIZE + 4);
          ctx.lineTo(tx + 18, ty + TILE_SIZE + 14);
          ctx.lineTo(tx + 24, ty + TILE_SIZE + 4);
          ctx.moveTo(tx + 36, ty + TILE_SIZE + 4);
          ctx.lineTo(tx + 41, ty + TILE_SIZE + 12);
          ctx.lineTo(tx + 46, ty + TILE_SIZE + 4);
          ctx.fill();
        } else if (this.mapId === 'volcanic') {
          ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(tx + 14, ty + TILE_SIZE + 2);
          ctx.lineTo(tx + 22, ty + TILE_SIZE + 9);
          ctx.stroke();
        } else {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.16)';
          ctx.fillRect(tx + 8, ty + TILE_SIZE + 2, TILE_SIZE - 16, 3);
        }
      }
    }

    // 3. Island Top Surface Tiles
    for (const tile of this.tiles) {
      if (tile.state === 'water') continue;

      const jitterX = tile.state === 'warning' ? Math.sin(this.animTime * 42 + tile.r * 3) * 1.6 : 0;
      const jitterY = tile.state === 'warning' ? Math.cos(this.animTime * 38 + tile.c * 5) * 1.2 : 0;
      const tx = tile.x + jitterX;
      const ty = tile.y + jitterY;
      const pad = 2;
      const size = TILE_SIZE - pad * 2;

      if (tile.state === 'safe') {
        const isInner =
          tile.r >= 3 && tile.r <= GRID_SIZE - 4 && tile.c >= 3 && tile.c <= GRID_SIZE - 4;
        const baseColorA = isInner ? theme.innerTileColors[0] : theme.outerTileColors[0];
        const baseColorB = isInner ? theme.innerTileColors[1] : theme.outerTileColors[1];
        ctx.fillStyle = tile.variant === 0 ? baseColorA : baseColorB;
        this.roundRect(ctx, tx + pad, ty + pad, size, size, 10);
        ctx.fill();

        // Top sunlit bevel
        ctx.strokeStyle = this.mapId === 'volcanic' ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 2;
        this.roundRect(ctx, tx + pad + 1, ty + pad + 1, size - 2, size - 2, 9);
        ctx.stroke();

        const tileSeed = (tile.r * 13 + tile.c * 7) % 5;

        // Realistic biome surface textures
        if (this.mapId === 'glacier') {
          // Polished ice diagonal glare & crystalline frost lines
          ctx.fillStyle = isInner ? 'rgba(255, 255, 255, 0.36)' : 'rgba(255, 255, 255, 0.24)';
          ctx.beginPath();
          ctx.moveTo(tx + 10, ty + 14);
          ctx.lineTo(tx + 24, ty + 8);
          ctx.lineTo(tx + 36, ty + 20);
          ctx.lineTo(tx + 14, ty + 32);
          ctx.closePath();
          ctx.fill();

          if (tileSeed <= 2) {
            ctx.strokeStyle = 'rgba(14, 116, 144, 0.22)';
            ctx.lineWidth = 1.2;
            ctx.beginPath();
            ctx.moveTo(tx + 14, ty + 38);
            ctx.lineTo(tx + 28, ty + 31);
            ctx.lineTo(tx + 44, ty + 42);
            ctx.stroke();
          }
        } else if (this.mapId === 'volcanic') {
          // Cracked basalt stone plates & glowing magma seams
          ctx.strokeStyle = isInner ? 'rgba(249, 115, 22, 0.28)' : 'rgba(28, 25, 23, 0.48)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.moveTo(tx + 10, ty + 18);
          ctx.lineTo(tx + 24, ty + 28);
          ctx.lineTo(tx + 44, ty + 22);
          if (tileSeed === 1) {
            ctx.moveTo(tx + 24, ty + 28);
            ctx.lineTo(tx + 30, ty + 46);
          }
          ctx.stroke();
        } else if (this.mapId === 'beach' && !isInner) {
          // Natural wind-swept sand ripples & tiny shell specks
          ctx.strokeStyle = 'rgba(180, 132, 54, 0.22)';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.moveTo(tx + 12, ty + 22);
          ctx.quadraticCurveTo(tx + 28, ty + 17, tx + 44, ty + 23);
          ctx.moveTo(tx + 16, ty + 40);
          ctx.quadraticCurveTo(tx + 30, ty + 36, tx + 46, ty + 41);
          ctx.stroke();
        } else {
          // Lush grass blades & clover tufts on Beach inner turf & Jungle
          ctx.strokeStyle = isInner ? 'rgba(20, 83, 45, 0.28)' : 'rgba(68, 64, 60, 0.24)';
          ctx.lineWidth = 1.5;
          ctx.lineCap = 'round';
          const gx = tx + 16 + tileSeed * 5;
          const gy = ty + 32;
          ctx.beginPath();
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx - 3, gy - 7);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 1, gy - 9);
          ctx.moveTo(gx, gy);
          ctx.lineTo(gx + 5, gy - 6);
          ctx.stroke();

          ctx.fillStyle = isInner ? theme.speckColors[1] : theme.speckColors[0];
          ctx.beginPath();
          ctx.arc(tx + 44, ty + 18, 2, 0, Math.PI * 2);
          ctx.fill();
        }
      } else {
        const flash = 0.5 + 0.5 * Math.sin(this.animTime * 16);
        ctx.fillStyle = flash > 0.5 ? theme.warningTileColors[0] : theme.warningTileColors[1];
        this.roundRect(ctx, tx + pad, ty + pad, size, size, 10);
        ctx.fill();

        ctx.save();
        this.roundRect(ctx, tx + pad, ty + pad, size, size, 10);
        ctx.clip();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.38)';
        ctx.lineWidth = 5.5;
        for (let offset = -size; offset < size * 2; offset += 18) {
          ctx.beginPath();
          ctx.moveTo(tx + offset, ty);
          ctx.lineTo(tx + offset - size, ty + size);
          ctx.stroke();
        }
        ctx.restore();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, tx + pad + 1, ty + pad + 1, size - 2, size - 2, 9);
        ctx.stroke();
      }
    }

    // 4. Shockwaves
    for (const sw of this.shockwaves) {
      const alpha = Math.max(0, sw.life / sw.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = sw.color;
      ctx.lineWidth = 4.5 * alpha + 1;
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 5. Power-Up Pickups (3D bobbing orbs with landing telegraphs)
    for (const pk of this.pickups) {
      this.drawPickup(pk);
    }

    // 6. Map Props Ground Pass: Rocks, Tree Trunks, and Hiding Bushes
    const sortedProps = [...this.props].sort((a, b) => a.y - b.y);
    for (const pr of sortedProps) {
      if (pr.kind === 'rock') {
        this.drawMapRock(pr, theme);
      } else if (pr.kind === 'tree') {
        this.drawMapTreeTrunk(pr, theme);
      } else {
        const rustle = this.players.some(
          (pl) => pl.alive && Math.hypot(pl.x - pr.x, pl.y - pr.y) < pr.radius + 4 && Math.hypot(pl.vx, pl.vy) > 35
        );
        this.drawMapBush(pr, theme, rustle);
      }
    }

    // 7. 3D Cartoon Players (sorted by Y; bush-hidden rivals concealed until close or revealed)
    const localPlayer = this.players.find((pl) => pl.id === this.localPlayerId);
    const sortedPlayers = [...this.players].sort((a, b) => a.y - b.y);
    for (const p of sortedPlayers) {
      if (!p.alive) continue;

      if (p.id !== this.localPlayerId && p.hiddenInBush && p.revealTimer <= 0 && p.giantTimer <= 0) {
        const localAlive = Boolean(localPlayer && localPlayer.alive);
        const distToLocal = localPlayer ? Math.hypot(p.x - localPlayer.x, p.y - localPlayer.y) : Infinity;
        if (localAlive && distToLocal > 105) {
          continue;
        }
      }

      this.drawCartoon3DPlayer(p);
    }

    // 8. Overhead Bush Foliage Rim & Swaying Tree Canopies (fade slightly when a player walks under)
    for (const pr of sortedProps) {
      if (pr.kind === 'tree') {
        const playerUnder = this.players.some(
          (pl) => pl.alive && Math.hypot(pl.x - pr.x, pl.y - pr.y) < 46
        );
        this.drawMapTreeCanopy(pr, theme, playerUnder ? 0.58 : 0.96);
      } else if (pr.kind === 'bush') {
        const localInside = Boolean(
          localPlayer && localPlayer.alive && Math.hypot(localPlayer.x - pr.x, localPlayer.y - pr.y) < pr.radius + 4
        );
        this.drawMapBushRim(pr, theme, localInside ? 0.52 : 0.88);
      }
    }

    // 9. Particles
    for (const pt of this.particles) {
      const alpha = Math.max(0, pt.life / pt.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 10. Floating Action Callouts
    for (const ft of this.floatingTexts) {
      const alpha = Math.min(1, (ft.life / ft.maxLife) * 1.6);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = '800 15px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 4;
      ctx.strokeStyle = '#0f172a';
      ctx.strokeText(ft.text, ft.x, ft.y);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x, ft.y);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawPickup(pk: PowerPickup): void {
    const ctx = this.ctx;
    const def = POWERS[pk.type];

    ctx.save();
    if (pk.dropTimer > 0) {
      // Sky-drop telegraph
      const progress = 1 - pk.dropTimer / 0.85;
      const fallHeight = (1 - progress) * 130;

      ctx.strokeStyle = def.color;
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.arc(pk.x, pk.y, 26 * (1.3 - progress * 0.35), 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 8, 18 * progress, 9 * progress, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(pk.x, pk.y - fallHeight);
      ctx.scale(0.8 + progress * 0.2, 0.8 + progress * 0.2);
    } else {
      const bob = Math.sin(this.animTime * 4.2 + pk.bobPhase) * 4.5;

      // Ground glow ring & contact shadow
      ctx.fillStyle = def.glowColor;
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 11, 22, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.32)';
      ctx.beginPath();
      ctx.ellipse(pk.x, pk.y + 11, 15 - bob * 0.5, 7 - bob * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();

      ctx.translate(pk.x, pk.y - 6 + bob);
    }

    // 3D Shaded Power Sphere / Capsule
    const orbGrad = ctx.createRadialGradient(-6, -7, 3, 0, 0, 20);
    orbGrad.addColorStop(0, '#ffffff');
    orbGrad.addColorStop(0.32, def.color);
    orbGrad.addColorStop(1, '#0f172a');

    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = orbGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 17.5, 0, Math.PI * 2);
    ctx.fill();

    // Symbol inside orb
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.6;
    if (pk.type === 'rocket') {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(7, 5);
      ctx.lineTo(0, 2);
      ctx.lineTo(-7, 5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pk.type === 'shield') {
      ctx.beginPath();
      ctx.moveTo(0, -9);
      ctx.lineTo(8, -5);
      ctx.lineTo(8, 2);
      ctx.quadraticCurveTo(8, 9, 0, 11);
      ctx.quadraticCurveTo(-8, 9, -8, 2);
      ctx.lineTo(-8, -5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else if (pk.type === 'shockwave') {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) {
        const ang = (i * Math.PI) / 4;
        const rad = i % 2 === 0 ? 10 : 4.5;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(8, -1);
      ctx.lineTo(3.5, -1);
      ctx.lineTo(3.5, 9);
      ctx.lineTo(-3.5, 9);
      ctx.lineTo(-3.5, -1);
      ctx.lineTo(-8, -1);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Glossy specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.ellipse(-6, -7, 4.5, 2.5, -0.5, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawSphere(
    cx: number,
    cy: number,
    rx: number,
    ry: number,
    highlight: string,
    mid: string,
    shadow: string,
    outlineWidth = 2.2
  ): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);

    if (outlineWidth > 0) {
      ctx.fillStyle = '#142030';
      ctx.beginPath();
      ctx.arc(0, 0, rx + outlineWidth, 0, Math.PI * 2);
      ctx.fill();
    }

    const grad = ctx.createRadialGradient(-rx * 0.36, -rx * 0.4, rx * 0.08, 0, 0, rx);
    grad.addColorStop(0, highlight);
    grad.addColorStop(0.45, mid);
    grad.addColorStop(0.86, shadow);
    grad.addColorStop(1, shadow);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();

    // Soft top-left 3D specular gloss crescent
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.beginPath();
    ctx.ellipse(-rx * 0.34, -rx * 0.4, rx * 0.34, rx * 0.16, -0.55, 0, Math.PI * 2);
    ctx.fill();

    // Subtle warm/cool bounce rim light on lower-right edge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(1, rx - 1.5), 0.25, Math.PI * 0.68);
    ctx.stroke();

    ctx.restore();
  }

  private drawGlossyEye(
    x: number,
    y: number,
    r: number,
    lookX: number,
    lookY: number,
    irisColor = '#334155',
    blink = false,
    slitPupil = false
  ): void {
    const ctx = this.ctx;
    if (blink) {
      ctx.save();
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = Math.max(1.8, r * 0.32);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + r * 0.15, r * 0.85, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Soft sclera gradient (subtle lid shading at top)
    const scleraGrad = ctx.createLinearGradient(x, y - r, x, y + r);
    scleraGrad.addColorStop(0, '#dbeafe');
    scleraGrad.addColorStop(0.35, '#ffffff');
    scleraGrad.addColorStop(1, '#f8fafc');
    ctx.fillStyle = scleraGrad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#142030';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Colored Iris
    const px = x + lookX * (r * 0.28);
    const py = y + lookY * (r * 0.26);
    ctx.fillStyle = irisColor;
    ctx.beginPath();
    ctx.arc(px, py, r * 0.68, 0, Math.PI * 2);
    ctx.fill();

    // Deep glossy pupil
    ctx.fillStyle = '#090d16';
    ctx.beginPath();
    if (slitPupil) {
      ctx.ellipse(px, py, r * 0.28, r * 0.54, 0, 0, Math.PI * 2);
    } else {
      ctx.arc(px, py, r * 0.44, 0, Math.PI * 2);
    }
    ctx.fill();

    // Upper eyelid shadow arc
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.32)';
    ctx.lineWidth = Math.max(1.2, r * 0.22);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x, y, r * 0.9, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();

    // Primary + secondary wet 3D catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(px - r * 0.24, py - r * 0.26, r * 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px + r * 0.22, py + r * 0.2, r * 0.11, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawCartoon3DPlayer(p: Player): void {
    const ctx = this.ctx;
    const isDashing = p.dashTime > 0 || p.rocketTimer > 0;
    const scaleFactor = p.giantTimer > 0 ? 1.38 : 1;
    const r = p.radius * scaleFactor;
    const speed = Math.hypot(p.vx, p.vy);
    const hopZ = speed > 20 ? Math.abs(Math.sin(p.walkPhase)) * 5 * scaleFactor : Math.sin(this.animTime * 3 + p.walkPhase) * 1.5;

    ctx.save();
    ctx.translate(p.x, p.y);
    if (p.hiddenInBush) {
      ctx.globalAlpha = p.id === this.localPlayerId ? 0.52 : 0.72;
    }

    // 1. Contact Shadow on Island Ground
    ctx.fillStyle = 'rgba(8, 28, 48, 0.38)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.72, r * 0.92 - hopZ * 0.3, r * 0.45 - hopZ * 0.15, 0, 0, Math.PI * 2);
    ctx.fill();

    // 2. Player Indicator / Titan Aura
    if (p.id === this.localPlayerId) {
      const readyRatio = p.dashCooldown <= 0 ? 1 : 1 - p.dashCooldown / DASH_COOLDOWN;
      ctx.strokeStyle = readyRatio >= 1 ? 'rgba(255, 235, 59, 0.92)' : 'rgba(255, 255, 255, 0.48)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, r * 0.25, r + 8, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * readyRatio);
      ctx.stroke();
    }

    if (p.giantTimer > 0) {
      ctx.strokeStyle = 'rgba(192, 132, 252, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, r * 0.55, r + 10, (r + 10) * 0.55, 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Dash / Rocket trail
    if (isDashing) {
      ctx.fillStyle = p.rocketTimer > 0 ? 'rgba(255, 107, 53, 0.45)' : 'rgba(255, 255, 255, 0.4)';
      ctx.beginPath();
      ctx.arc(-p.facingX * 14, -p.facingY * 14, r * 0.82, 0, Math.PI * 2);
      ctx.fill();
    }

    // Apply vertical hop + squash & stretch (or victory emote choreography on winner)
    let emoteX = 0;
    let emoteY = -hopZ;
    let emoteRot = Math.max(-0.22, Math.min(0.22, p.vx * 0.0008));
    let emoteScaleX = p.squashX;
    let emoteScaleY = p.squashY;
    const isEmotingWinner = this.gameOver && p.alive;
    const t = this.animTime;

    if (isEmotingWinner) {
      if (p.avatarId === 'player') {
        if (p.skinId === 'panda_bamboo') {
          // Jade Zen Spin: levitating hover + 3D turn illusion
          emoteY = -10 - Math.sin(t * 3.5) * 5;
          const spinCos = Math.cos(t * 3.4);
          emoteScaleX = Math.max(0.28, Math.abs(spinCos)) * (spinCos >= 0 ? 1 : -1);
          emoteScaleY = 1.04;
          emoteRot = Math.sin(t * 2.5) * 0.06;
        } else if (p.skinId === 'panda_royal') {
          // Imperial Coin Wave: regal bounce & royal lean
          emoteY = -Math.abs(Math.sin(t * 4.5)) * 9;
          emoteRot = Math.sin(t * 4.5) * 0.1;
          emoteScaleX = 1.03;
          emoteScaleY = 0.98 + Math.abs(Math.sin(t * 4.5)) * 0.06;
        } else {
          // Bamboo Munch: cheerful chew bounce
          const chew = Math.sin(t * 6.5);
          emoteY = -Math.abs(chew) * 6;
          emoteRot = Math.sin(t * 3.25) * 0.12;
          emoteScaleX = 1 + Math.sin(t * 13) * 0.05;
          emoteScaleY = 1 - Math.sin(t * 13) * 0.04;
        }
      } else if (p.avatarId === 'bot1') {
        if (p.skinId === 'penguin_pirate') {
          // Cutlass Swashbuckler: bold sea-shanty hops
          const hop = Math.abs(Math.sin(t * 5));
          emoteX = Math.sin(t * 2.5) * 5;
          emoteY = -hop * 11;
          emoteRot = Math.sin(t * 5) * 0.18;
          emoteScaleX = 1.02;
          emoteScaleY = 1 + hop * 0.06;
        } else if (p.skinId === 'penguin_magma') {
          // Magma Jet Boost: continuous thermal hover
          emoteY = -11 - Math.sin(t * 9) * 3.5;
          emoteRot = Math.sin(t * 6) * 0.08;
          emoteScaleX = 0.97 + Math.sin(t * 14) * 0.03;
          emoteScaleY = 1.05 - Math.sin(t * 14) * 0.03;
        } else {
          // Glacier Belly Slide: joyful side-to-side slide wiggle
          const slide = Math.sin(t * 4.8);
          emoteX = slide * 9;
          emoteY = -Math.abs(Math.cos(t * 4.8)) * 4;
          emoteRot = slide * 0.28;
          emoteScaleX = 1.07;
          emoteScaleY = 0.92;
        }
      } else if (p.avatarId === 'bot2') {
        if (p.skinId === 'frog_dart') {
          // Volt Zig-Zag Flip: crisp diagonal dart hops
          const wave = Math.sin(t * 6);
          emoteX = wave * 11;
          emoteY = -Math.abs(Math.cos(t * 6)) * 15;
          emoteRot = wave * 0.34;
          emoteScaleX = 1.04;
          emoteScaleY = 1.04;
        } else if (p.skinId === 'frog_sakura') {
          // Sakura Lotus Float: calm rhythmic levitation
          emoteY = -8 - Math.sin(t * 3) * 5;
          emoteRot = Math.sin(t * 1.8) * 0.07;
          emoteScaleX = 1.02;
          emoteScaleY = 0.98;
        } else {
          // Lily Tongue Snap: high elastic pond spring
          const leap = Math.max(0, Math.sin(t * 4.6));
          emoteY = -leap * 19;
          emoteScaleX = leap > 0.2 ? 0.9 : 1.12;
          emoteScaleY = leap > 0.2 ? 1.14 : 0.86;
          emoteRot = Math.sin(t * 2.3) * 0.06;
        }
      } else {
        if (p.skinId === 'cat_tuxedo') {
          // Dapper Moonwalk: smooth glide
          emoteX = Math.sin(t * 3.8) * 10;
          emoteY = -Math.abs(Math.sin(t * 7.6)) * 4;
          emoteRot = -Math.cos(t * 3.8) * 0.1;
          emoteScaleX = 1;
          emoteScaleY = 1.02;
        } else if (p.skinId === 'cat_calico') {
          // Golden Bell Twirl: joyful spinning leap
          const hop = Math.abs(Math.sin(t * 5.2));
          emoteY = -hop * 12;
          emoteRot = Math.sin(t * 5.2) * 0.22;
          emoteScaleX = Math.max(0.35, Math.abs(Math.cos(t * 4.2))) * (Math.cos(t * 4.2) >= 0 ? 1 : -1);
          emoteScaleY = 1.04;
        } else {
          // Yarn Pounce Knead: rhythmic paw knead
          const knead = Math.sin(t * 6.2);
          emoteY = -Math.abs(knead) * 7;
          emoteRot = knead * 0.14;
          emoteScaleX = 1 + Math.abs(knead) * 0.04;
          emoteScaleY = 1 - Math.abs(knead) * 0.04;
        }
      }
    }

    ctx.translate(emoteX, emoteY);
    ctx.rotate(emoteRot);
    ctx.scale(emoteScaleX, emoteScaleY);

    if (isEmotingWinner) {
      this.drawVictoryEmoteBackProps(p, r);
    }

    const lx = isEmotingWinner ? Math.sin(t * 3.2) * 0.35 : p.facingX;
    const ly = isEmotingWinner ? 0.65 : p.facingY;
    const footKick = isEmotingWinner
      ? Math.sin(t * 10) * 6 * scaleFactor
      : speed > 20
        ? Math.sin(p.walkPhase) * 5 * scaleFactor
        : 0;

    const isBlinking = Math.sin(t * 1.45 + p.walkPhase * 1.7) > 0.965 && !isDashing;

    if (p.avatarId === 'player') {
      // 3D PANDA (Classic / Jade Sensei / Golden Emperor)
      const isBamboo = p.skinId === 'panda_bamboo';
      const isRoyal = p.skinId === 'panda_royal';
      const limbLight = isBamboo ? '#166534' : isRoyal ? '#4338ca' : '#475569';
      const limbMid = isBamboo ? '#14532d' : isRoyal ? '#312e81' : '#1e293b';
      const limbDark = isBamboo ? '#052e16' : isRoyal ? '#1e1b4b' : '#090f1a';
      const coatHi = isBamboo ? '#f0fdf4' : isRoyal ? '#fffbeb' : '#ffffff';
      const coatMid = isBamboo ? '#dcfce7' : isRoyal ? '#fef3c7' : '#f1f5f9';
      const coatShadow = isBamboo ? '#86efac' : isRoyal ? '#f59e0b' : '#cbd5e1';
      const sashHi = isBamboo ? '#6ee7b7' : '#fca5a5';
      const sashMid = isBamboo ? '#10b981' : isRoyal ? '#dc2626' : '#ef4444';
      const sashShadow = isBamboo ? '#047857' : '#991b1b';

      // Feet + Soft Pink Toe Beans
      for (const side of [-1, 1]) {
        const fy = r * 0.56 + (side < 0 ? footKick * 0.6 : -footKick * 0.6);
        this.drawSphere(side * r * 0.44, fy, r * 0.29, r * 0.22, limbLight, limbMid, limbDark, 2);
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.ellipse(side * r * 0.44, fy + r * 0.04, r * 0.1, r * 0.07, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chubby Torso & Warm Belly Shading
      this.drawSphere(0, r * 0.16, r * 0.89, r * 0.72, coatHi, coatMid, coatShadow, 2.3);
      this.drawSphere(0, r * 0.24, r * 0.54, r * 0.42, '#ffffff', coatHi, coatMid, 0);

      // Little 3D Paws
      this.drawSphere(-r * 0.76, r * 0.12 - footKick * 0.4, r * 0.25, r * 0.21, limbLight, limbMid, limbDark, 2);
      this.drawSphere(r * 0.76, r * 0.12 + footKick * 0.4, r * 0.25, r * 0.21, limbLight, limbMid, limbDark, 2);

      // Fluttering Tailored Scarf Tail with Fold Highlight
      const scarfFlutter = Math.sin(this.animTime * 8 + p.walkPhase) * 3 * scaleFactor;
      ctx.save();
      ctx.fillStyle = sashMid;
      ctx.strokeStyle = '#142030';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(r * 0.45, -r * 0.12);
      ctx.quadraticCurveTo(r * 0.96, -r * 0.05 + scarfFlutter, r * 1.04, r * 0.24 + scarfFlutter);
      ctx.lineTo(r * 0.68, r * 0.25 + scarfFlutter * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = sashHi;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(r * 0.56, -r * 0.06);
      ctx.quadraticCurveTo(r * 0.86, 0 + scarfFlutter * 0.7, r * 0.94, r * 0.16 + scarfFlutter * 0.8);
      ctx.stroke();
      ctx.restore();

      // Scarf Collar + Knot
      this.drawSphere(0, -r * 0.16, r * 0.75, r * 0.26, sashHi, sashMid, sashShadow, 2);
      this.drawSphere(r * 0.34, -r * 0.1, r * 0.15, r * 0.14, sashHi, sashMid, sashShadow, 1.5);

      // Rounded Fuzzy Ears + Soft Inner Hollows
      for (const side of [-1, 1]) {
        this.drawSphere(side * r * 0.66, -r * 0.84, r * 0.33, r * 0.31, limbLight, limbMid, limbDark, 2.2);
        ctx.fillStyle = 'rgba(253, 164, 175, 0.32)';
        ctx.beginPath();
        ctx.arc(side * r * 0.64, -r * 0.82, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }

      // 3D Head + Subtle Cheek Fur Tufts
      this.drawSphere(0, -r * 0.42, r * 0.88, r * 0.79, coatHi, coatMid, coatShadow, 2.3);
      ctx.fillStyle = coatMid;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, -r * 0.35);
      ctx.lineTo(-r * 0.96, -r * 0.42);
      ctx.lineTo(-r * 0.82, -r * 0.52);
      ctx.moveTo(r * 0.84, -r * 0.35);
      ctx.lineTo(r * 0.96, -r * 0.42);
      ctx.lineTo(r * 0.82, -r * 0.52);
      ctx.fill();

      // Sculpted Panda Eye Patches + Rosy Cheeks
      const hx = lx * 4.5 * scaleFactor;
      const hy = ly * 3 * scaleFactor;
      ctx.fillStyle = limbMid;
      ctx.beginPath();
      ctx.ellipse(-r * 0.34 + hx, -r * 0.45 + hy, r * 0.23, r * 0.27, -0.25, 0, Math.PI * 2);
      ctx.ellipse(r * 0.34 + hx, -r * 0.45 + hy, r * 0.23, r * 0.27, 0.25, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.54 + hx, -r * 0.24 + hy, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.54 + hx, -r * 0.24 + hy, r * 0.14, r * 0.08, 0, 0, Math.PI * 2);
      ctx.fill();

      const pandaIris = isBamboo ? '#10b981' : isRoyal ? '#d97706' : '#78350f';
      this.drawGlossyEye(-r * 0.32 + hx, -r * 0.47 + hy, r * 0.155, lx, ly, pandaIris, isBlinking);
      this.drawGlossyEye(r * 0.32 + hx, -r * 0.47 + hy, r * 0.155, lx, ly, pandaIris, isBlinking);

      // Sculpted Protruding Muzzle + Glossy Nose + Cute 'w' Smile
      this.drawSphere(hx * 1.1, -r * 0.17 + hy, r * 0.28, r * 0.18, '#ffffff', coatHi, coatShadow, 0);
      this.drawSphere(hx * 1.18, -r * 0.25 + hy, r * 0.14, r * 0.095, limbLight, limbMid, limbDark, 0);

      ctx.strokeStyle = limbDark;
      ctx.lineWidth = 1.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-r * 0.08 + hx * 1.1, -r * 0.14 + hy, r * 0.08, 0.15, Math.PI - 0.1);
      ctx.arc(r * 0.08 + hx * 1.1, -r * 0.14 + hy, r * 0.08, 0.1, Math.PI - 0.15);
      ctx.stroke();

      if (isBamboo) {
        // Woven Golden Bamboo Cone Hat with Rim & Weave Ribs
        ctx.save();
        const hatGrad = ctx.createLinearGradient(-r, -r * 1.6, r, -r * 0.8);
        hatGrad.addColorStop(0, '#fde047');
        hatGrad.addColorStop(0.55, '#eab308');
        hatGrad.addColorStop(1, '#a16207');
        ctx.fillStyle = hatGrad;
        ctx.strokeStyle = '#713f12';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(-r * 1.08, -r * 0.86);
        ctx.quadraticCurveTo(0, -r * 1.68, r * 1.08, -r * 0.86);
        ctx.quadraticCurveTo(0, -r * 0.68, -r * 1.08, -r * 0.86);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = 'rgba(254, 240, 138, 0.75)';
        ctx.lineWidth = 1.4;
        for (const ribY of [-1.02, -1.2]) {
          ctx.beginPath();
          ctx.moveTo(-r * (ribY === -1.02 ? 0.68 : 0.4), r * ribY);
          ctx.quadraticCurveTo(0, r * (ribY - 0.2), r * (ribY === -1.02 ? 0.68 : 0.4), r * ribY);
          ctx.stroke();
        }
        ctx.restore();
      } else if (isRoyal) {
        // Beveled Royal Crown with Ermine Band & Gemstones
        ctx.save();
        const crownGrad = ctx.createLinearGradient(-r * 0.46, -r * 1.5, r * 0.46, -r * 1.06);
        crownGrad.addColorStop(0, '#fef08a');
        crownGrad.addColorStop(0.5, '#facc15');
        crownGrad.addColorStop(1, '#ca8a04');
        ctx.fillStyle = crownGrad;
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.48, -r * 1.06);
        ctx.lineTo(-r * 0.38, -r * 1.48);
        ctx.lineTo(-r * 0.15, -r * 1.24);
        ctx.lineTo(0, -r * 1.56);
        ctx.lineTo(r * 0.15, -r * 1.24);
        ctx.lineTo(r * 0.38, -r * 1.48);
        ctx.lineTo(r * 0.48, -r * 1.06);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -r * 1.2, r * 0.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#10b981';
        ctx.beginPath();
        ctx.arc(-r * 0.26, -r * 1.18, r * 0.06, 0, Math.PI * 2);
        ctx.arc(r * 0.26, -r * 1.18, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    } else if (p.avatarId === 'bot1') {
      // 3D PENGUIN (Frost / Captain Puff Pirate / Ember Diver)
      const isPirate = p.skinId === 'penguin_pirate';
      const isMagma = p.skinId === 'penguin_magma';
      const bodyHi = isPirate ? '#60a5fa' : isMagma ? '#78716c' : '#bae6fd';
      const bodyMid = isPirate ? '#1e40af' : isMagma ? '#292524' : '#0284c7';
      const bodyShadow = isPirate ? '#0f172a' : isMagma ? '#0c0a09' : '#075985';
      const bellyHi = isMagma ? '#ffedd5' : '#ffffff';
      const bellyMid = isMagma ? '#fed7aa' : '#f1f5f9';
      const bellyShadow = isMagma ? '#fdba74' : '#cbd5e1';

      // Webbed 3-toed orange feet
      for (const side of [-1, 1]) {
        const fy = r * 0.62 + (side < 0 ? footKick * 0.6 : -footKick * 0.6);
        this.drawSphere(side * r * 0.4, fy, r * 0.29, r * 0.18, '#fde047', '#f59e0b', '#b45309', 2);
        ctx.strokeStyle = '#b45309';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(side * r * 0.34, fy + r * 0.04);
        ctx.lineTo(side * r * 0.34, fy + r * 0.15);
        ctx.moveTo(side * r * 0.46, fy + r * 0.04);
        ctx.lineTo(side * r * 0.46, fy + r * 0.15);
        ctx.stroke();
      }

      // Sculpted Flippers with subtle wing tilt
      this.drawSphere(-r * 0.86, r * 0.1 - footKick * 0.5, r * 0.25, r * 0.38, bodyHi, bodyMid, bodyShadow, 2);
      this.drawSphere(r * 0.86, r * 0.1 + footKick * 0.5, r * 0.25, r * 0.38, bodyHi, bodyMid, bodyShadow, 2);

      // Plump 3D Body + Head Capsule + Crown Feather Tuft
      this.drawSphere(0, -r * 0.14, r * 0.89, r * 0.95, bodyHi, bodyMid, bodyShadow, 2.3);
      if (!isPirate && !isMagma) {
        ctx.save();
        ctx.fillStyle = bodyMid;
        ctx.strokeStyle = '#142030';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.12, -r * 1.06);
        ctx.quadraticCurveTo(-r * 0.04, -r * 1.28, r * 0.1, -r * 1.18);
        ctx.quadraticCurveTo(r * 0.04, -r * 1.08, r * 0.12, -r * 1.05);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Heart-Shaped Penguin Belly & Widow's-Peak Face Hood
      const hx = lx * 4.5 * scaleFactor;
      const hy = ly * 3 * scaleFactor;
      this.drawSphere(lx * 2, r * 0.18 + ly * 2, r * 0.64, r * 0.58, bellyHi, bellyMid, bellyShadow, 0);
      ctx.fillStyle = bellyMid;
      ctx.beginPath();
      ctx.ellipse(-r * 0.24 + hx * 0.6, -r * 0.4 + hy * 0.6, r * 0.34, r * 0.32, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.24 + hx * 0.6, -r * 0.4 + hy * 0.6, r * 0.34, r * 0.32, 0, 0, Math.PI * 2);
      ctx.fill();

      // Rosy Penguin Cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.36)';
      ctx.beginPath();
      ctx.ellipse(-r * 0.48 + hx, -r * 0.24 + hy, r * 0.12, r * 0.075, 0, 0, Math.PI * 2);
      ctx.ellipse(r * 0.48 + hx, -r * 0.24 + hy, r * 0.12, r * 0.075, 0, 0, Math.PI * 2);
      ctx.fill();

      if (isPirate) {
        // Pirate Bandana with Gold Trim + Stitched Eyepatch + Gold Hoop
        ctx.save();
        ctx.fillStyle = '#dc2626';
        ctx.strokeStyle = '#142030';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(-r * 0.84, -r * 0.56);
        ctx.quadraticCurveTo(0, -r * 0.96, r * 0.84, -r * 0.56);
        ctx.lineTo(r * 0.74, -r * 0.88);
        ctx.quadraticCurveTo(0, -r * 1.18, -r * 0.74, -r * 0.88);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(r * 0.82, -r * 0.64, r * 0.14, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Eyepatch strap & gold-rimmed patch
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.74, -r * 0.56);
        ctx.lineTo(r * 0.72, -r * 0.36);
        ctx.stroke();

        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(-r * 0.3 + hx, -r * 0.44 + hy, r * 0.19, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();

        this.drawGlossyEye(r * 0.3 + hx, -r * 0.44 + hy, r * 0.175, lx, ly, '#0284c7', isBlinking);
      } else if (isMagma) {
        // Glowing Flame Crest & Sculpted Thermal Visor
        ctx.save();
        const flameGrad = ctx.createLinearGradient(0, -r * 1.45, 0, -r * 0.96);
        flameGrad.addColorStop(0, '#fef08a');
        flameGrad.addColorStop(0.5, '#f97316');
        flameGrad.addColorStop(1, '#dc2626');
        ctx.fillStyle = flameGrad;
        ctx.strokeStyle = '#7c2d12';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-r * 0.22, -r * 1.02);
        ctx.lineTo(0, -r * 1.44);
        ctx.lineTo(r * 0.14, -r * 1.1);
        ctx.lineTo(r * 0.34, -r * 1.28);
        ctx.lineTo(r * 0.26, -r * 0.98);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Curved Glowing Magma Visor
        const visorGrad = ctx.createLinearGradient(-r * 0.6, -r * 0.62, r * 0.6, -r * 0.26);
        visorGrad.addColorStop(0, '#fed7aa');
        visorGrad.addColorStop(0.5, '#fb923c');
        visorGrad.addColorStop(1, '#ea580c');
        ctx.fillStyle = visorGrad;
        ctx.strokeStyle = '#142030';
        ctx.lineWidth = 2.2;
        this.roundRect(ctx, -r * 0.62 + hx * 0.6, -r * 0.62 + hy * 0.6, r * 1.24, r * 0.36, 8);
        ctx.fill();
        ctx.stroke();

        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.42 + hx * 0.6, -r * 0.5 + hy * 0.6);
        ctx.lineTo(r * 0.2 + hx * 0.6, -r * 0.5 + hy * 0.6);
        ctx.stroke();
        ctx.restore();
      } else {
        this.drawGlossyEye(-r * 0.3 + hx, -r * 0.44 + hy, r * 0.175, lx, ly, '#0284c7', isBlinking);
        this.drawGlossyEye(r * 0.3 + hx, -r * 0.44 + hy, r * 0.175, lx, ly, '#0284c7', isBlinking);

        // Cartoon Cyan Snow Goggles with Reflective Glass & Bridge
        ctx.save();
        ctx.strokeStyle = '#142030';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(-r * 0.82, -r * 0.72);
        ctx.quadraticCurveTo(0, -r * 0.86, r * 0.82, -r * 0.72);
        ctx.stroke();

        for (const gx of [-r * 0.3, r * 0.3]) {
          const lensGrad = ctx.createLinearGradient(gx, -r * 0.94, gx, -r * 0.64);
          lensGrad.addColorStop(0, '#a5f3fc');
          lensGrad.addColorStop(1, '#06b6d4');
          ctx.fillStyle = lensGrad;
          ctx.strokeStyle = '#142030';
          ctx.lineWidth = 2;
          this.roundRect(ctx, gx - r * 0.24 + hx * 0.4, -r * 0.92 + hy * 0.4, r * 0.48, r * 0.28, 5);
          ctx.fill();
          ctx.stroke();
          ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
          ctx.beginPath();
          ctx.ellipse(gx - r * 0.08 + hx * 0.4, -r * 0.82 + hy * 0.4, r * 0.11, r * 0.05, -0.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }

      // Two-Part Sculpted 3D Penguin Beak (upper ridge + smile line)
      const beakHi = isPirate ? '#fef08a' : isMagma ? '#fed7aa' : '#fef08a';
      const beakMid = isPirate ? '#facc15' : isMagma ? '#f97316' : '#ff9800';
      const beakSh = isPirate ? '#b45309' : isMagma ? '#9a3412' : '#c2410c';
      this.drawSphere(hx * 1.18, -r * 0.18 + hy, r * 0.24, r * 0.16, beakHi, beakMid, beakSh, 1.6);
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(hx * 1.18 - r * 0.17, -r * 0.18 + hy);
      ctx.quadraticCurveTo(hx * 1.18, -r * 0.1 + hy, hx * 1.18 + r * 0.17, -r * 0.18 + hy);
      ctx.stroke();
    } else if (p.avatarId === 'bot2') {
      // 3D FROG (Lily Frog / Cobalt Dart / Blossom Toad)
      const isDart = p.skinId === 'frog_dart';
      const isSakura = p.skinId === 'frog_sakura';
      const coatHi = isDart ? '#67e8f9' : isSakura ? '#fce7f3' : '#d9f99d';
      const coatMid = isDart ? '#0284c7' : isSakura ? '#f472b6' : '#65a30d';
      const coatShadow = isDart ? '#1e3a8a' : isSakura ? '#be185d' : '#15803d';
      const bellyHi = isDart ? '#e0f2fe' : isSakura ? '#fff1f2' : '#f7fee7';
      const bellyMid = isDart ? '#bae6fd' : isSakura ? '#fbcfe8' : '#dcedc8';
      const bellyShadow = isDart ? '#38bdf8' : isSakura ? '#f9a8d4' : '#a3e635';

      // Webbed Hind Feet
      this.drawSphere(-r * 0.52, r * 0.56 + footKick * 0.6, r * 0.31, r * 0.19, coatHi, coatMid, coatShadow, 2);
      this.drawSphere(r * 0.52, r * 0.56 - footKick * 0.6, r * 0.31, r * 0.19, coatHi, coatMid, coatShadow, 2);

      // Chubby Body & Breathing Throat/Belly Sac
      this.drawSphere(0, r * 0.14, r * 0.89, r * 0.72, coatHi, coatMid, coatShadow, 2.3);
      const throatPulse = 1 + Math.sin(t * 4 + p.walkPhase) * 0.04;
      this.drawSphere(0, r * 0.28, r * 0.6 * throatPulse, r * 0.42 * throatPulse, bellyHi, bellyMid, bellyShadow, 0);

      // Cute Front Frog Hands
      this.drawSphere(-r * 0.66, r * 0.28 - footKick * 0.3, r * 0.2, r * 0.15, coatHi, coatMid, coatShadow, 1.8);
      this.drawSphere(r * 0.66, r * 0.28 + footKick * 0.3, r * 0.2, r * 0.15, coatHi, coatMid, coatShadow, 1.8);

      // Wide Cheeky 3D Head
      this.drawSphere(0, -r * 0.34, r * 0.88, r * 0.66, coatHi, coatMid, coatShadow, 2.3);

      if (isSakura) {
        // Layered 5-Petal Cherry Blossom Crown
        ctx.save();
        ctx.translate(0, -r * 1.04);
        for (let i = 0; i < 5; i++) {
          ctx.save();
          ctx.rotate((i * Math.PI * 2) / 5);
          ctx.fillStyle = '#fbcfe8';
          ctx.strokeStyle = '#9d174d';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, -r * 0.18, r * 0.11, r * 0.18, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.restore();
        }
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (isDart) {
        // Golden Dart Crown Crest
        ctx.save();
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#1e3a8a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, -r * 1.24);
        ctx.lineTo(r * 0.17, -r * 0.96);
        ctx.lineTo(-r * 0.17, -r * 0.96);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else {
        // Realistic Veined Lily Leaf Hat with Dewdrop
        ctx.save();
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -r * 0.94);
        ctx.quadraticCurveTo(r * 0.28, -r * 1.42, r * 0.48, -r * 1.18);
        ctx.quadraticCurveTo(r * 0.24, -r * 0.92, 0, -r * 0.94);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#166534';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(r * 0.04, -r * 0.97);
        ctx.quadraticCurveTo(r * 0.24, -r * 1.18, r * 0.42, -r * 1.17);
        ctx.stroke();
        ctx.fillStyle = '#e0f2fe';
        ctx.beginPath();
        ctx.arc(r * 0.28, -r * 1.12, r * 0.06, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Bulging Top Frog Eye Domes + Golden/Amber Irises
      const hx = lx * 3 * scaleFactor;
      const hy = ly * 2 * scaleFactor;
      this.drawSphere(-r * 0.46 + hx * 0.4, -r * 0.88 + hy * 0.4, r * 0.33, r * 0.3, coatHi, coatMid, coatShadow, 2);
      this.drawSphere(r * 0.46 + hx * 0.4, -r * 0.88 + hy * 0.4, r * 0.33, r * 0.3, coatHi, coatMid, coatShadow, 2);

      const frogIris = isDart ? '#f59e0b' : isSakura ? '#db2777' : '#d97706';
      this.drawGlossyEye(-r * 0.46 + hx * 0.5, -r * 0.88 + hy * 0.5, r * 0.2, lx, ly, frogIris, isBlinking);
      this.drawGlossyEye(r * 0.46 + hx * 0.5, -r * 0.88 + hy * 0.5, r * 0.2, lx, ly, frogIris, isBlinking);

      // Tiny Amphibious Nostrils
      ctx.fillStyle = coatShadow;
      ctx.beginPath();
      ctx.arc(-r * 0.1 + hx * 0.9, -r * 0.46 + hy, r * 0.04, 0, Math.PI * 2);
      ctx.arc(r * 0.1 + hx * 0.9, -r * 0.46 + hy, r * 0.04, 0, Math.PI * 2);
      ctx.fill();

      if (isDart) {
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(-r * 0.46 + hx, -r * 0.3 + hy, r * 0.1, 0, Math.PI * 2);
        ctx.arc(r * 0.46 + hx, -r * 0.3 + hy, r * 0.1, 0, Math.PI * 2);
        ctx.arc(hx * 0.7, -r * 0.58 + hy, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = isSakura ? 'rgba(244, 63, 94, 0.52)' : 'rgba(251, 113, 133, 0.52)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.48 + hx, -r * 0.28 + hy, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
        ctx.ellipse(r * 0.48 + hx, -r * 0.28 + hy, r * 0.14, r * 0.09, 0, 0, Math.PI * 2);
        ctx.fill();
      }

      // Wide Happy Frog Mouth + Corner Dimples
      ctx.strokeStyle = isDart ? '#0c4a6e' : isSakura ? '#9d174d' : '#14532d';
      ctx.lineWidth = 2.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(hx * 0.8, -r * 0.3 + hy, r * 0.35, 0.18, Math.PI - 0.18);
      ctx.stroke();
    } else {
      // 3D CAT (Tabby / Midnight Tux / Royal Calico)
      const isTux = p.skinId === 'cat_tuxedo';
      const isCalico = p.skinId === 'cat_calico';
      const coatHi = isTux ? '#64748b' : isCalico ? '#ffffff' : '#ffe0b2';
      const coatMid = isTux ? '#1e293b' : isCalico ? '#fef3c7' : '#fb923c';
      const coatShadow = isTux ? '#090f1a' : isCalico ? '#d6d3d1' : '#c2410c';
      const tailColor = isTux ? '#1e293b' : isCalico ? '#f97316' : '#ea580c';

      // Plush Curled Tail with Contrasting Tip
      ctx.save();
      ctx.strokeStyle = '#142030';
      ctx.lineWidth = 9.5 * scaleFactor;
      ctx.lineCap = 'round';
      const tailWag = Math.sin(this.animTime * 6) * 8;
      ctx.beginPath();
      ctx.moveTo(r * 0.55, r * 0.35);
      ctx.quadraticCurveTo(r * 1.15, r * 0.15 + tailWag, r * 1.05, -r * 0.25 + tailWag);
      ctx.stroke();
      ctx.strokeStyle = tailColor;
      ctx.lineWidth = 5.5 * scaleFactor;
      ctx.stroke();
      // White / Cream tip on tail
      ctx.fillStyle = isTux ? '#f8fafc' : isCalico ? '#44403c' : '#ffedd5';
      ctx.beginPath();
      ctx.arc(r * 1.05, -r * 0.25 + tailWag, 3.2 * scaleFactor, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Paws with Pink Toe Beans
      const pawHi = isTux ? '#ffffff' : coatHi;
      const pawMid = isTux ? '#e2e8f0' : coatMid;
      const pawShadow = isTux ? '#94a3b8' : coatShadow;
      for (const side of [-1, 1]) {
        const py = r * 0.58 + (side < 0 ? footKick * 0.6 : -footKick * 0.6);
        this.drawSphere(side * r * 0.42, py, r * 0.26, r * 0.2, pawHi, pawMid, pawShadow, 2);
        ctx.fillStyle = '#fda4af';
        ctx.beginPath();
        ctx.arc(side * r * 0.42, py + r * 0.04, r * 0.08, 0, Math.PI * 2);
        ctx.fill();
      }

      // Chubby Body & Belly Bib
      this.drawSphere(0, r * 0.16, r * 0.84, r * 0.7, coatHi, coatMid, coatShadow, 2.3);
      this.drawSphere(
        0,
        r * 0.24,
        r * 0.5,
        r * 0.42,
        '#ffffff',
        isTux ? '#f1f5f9' : '#fef3c7',
        isTux ? '#cbd5e1' : '#fde68a',
        0
      );

      if (isTux) {
        // Tailored Satin Tuxedo Bowtie
        ctx.save();
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#142030';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(-r * 0.3, -r * 0.04);
        ctx.lineTo(0, r * 0.08);
        ctx.lineTo(-r * 0.3, r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(r * 0.3, -r * 0.04);
        ctx.lineTo(0, r * 0.08);
        ctx.lineTo(r * 0.3, r * 0.2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(0, r * 0.08, r * 0.11, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (isCalico) {
        // Teal Collar + Sculpted Golden Jingle Bell with Slit
        this.drawSphere(0, -r * 0.14, r * 0.68, r * 0.18, '#5eead4', '#14b8a6', '#0f766e', 1.6);
        this.drawSphere(0, r * 0.02, r * 0.19, r * 0.19, '#fef08a', '#facc15', '#b45309', 1.6);
        ctx.fillStyle = '#78350f';
        ctx.beginPath();
        ctx.arc(0, r * 0.05, r * 0.045, 0, Math.PI * 2);
        ctx.fill();
      }

      // Pointy 3D Ears + Inner Pink Hollow
      ctx.fillStyle = isTux ? '#1e293b' : isCalico ? '#f97316' : '#ea580c';
      ctx.strokeStyle = '#142030';
      ctx.lineWidth = 2.3;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.52);
      ctx.lineTo(-r * 0.68, -r * 1.24);
      ctx.lineTo(-r * 0.14, -r * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = isTux ? '#1e293b' : isCalico ? '#44403c' : '#ea580c';
      ctx.beginPath();
      ctx.moveTo(r * 0.72, -r * 0.52);
      ctx.lineTo(r * 0.68, -r * 1.24);
      ctx.lineTo(r * 0.14, -r * 0.94);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#fda4af';
      ctx.beginPath();
      ctx.moveTo(-r * 0.58, -r * 0.68);
      ctx.lineTo(-r * 0.56, -r * 1.05);
      ctx.lineTo(-r * 0.26, -r * 0.86);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(r * 0.58, -r * 0.68);
      ctx.lineTo(r * 0.56, -r * 1.05);
      ctx.lineTo(r * 0.26, -r * 0.86);
      ctx.closePath();
      ctx.fill();

      // 3D Head + Fluffy Cheek Fur Tufts
      this.drawSphere(0, -r * 0.42, r * 0.84, r * 0.75, coatHi, coatMid, coatShadow, 2.3);
      ctx.fillStyle = coatMid;
      ctx.beginPath();
      ctx.moveTo(-r * 0.82, -r * 0.34);
      ctx.lineTo(-r * 0.96, -r * 0.42);
      ctx.lineTo(-r * 0.8, -r * 0.52);
      ctx.moveTo(r * 0.82, -r * 0.34);
      ctx.lineTo(r * 0.96, -r * 0.42);
      ctx.lineTo(r * 0.8, -r * 0.52);
      ctx.fill();

      const hx = lx * 4.5 * scaleFactor;
      const hy = ly * 3 * scaleFactor;

      if (isTux) {
        this.drawSphere(hx * 0.9, -r * 0.2 + hy, r * 0.48, r * 0.3, '#ffffff', '#f8fafc', '#cbd5e1', 0);
      } else if (isCalico) {
        ctx.fillStyle = 'rgba(249, 115, 22, 0.85)';
        ctx.beginPath();
        ctx.ellipse(-r * 0.38 + hx * 0.7, -r * 0.52 + hy * 0.7, r * 0.24, r * 0.2, -0.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(68, 64, 60, 0.85)';
        ctx.beginPath();
        ctx.ellipse(r * 0.38 + hx * 0.7, -r * 0.5 + hy * 0.7, r * 0.22, r * 0.19, 0.3, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // Classic Tabby Forehead 'M' Marking
        ctx.strokeStyle = '#9a3412';
        ctx.lineWidth = 2.1;
        ctx.lineCap = 'round';
        for (const sx of [-r * 0.16, 0, r * 0.16]) {
          ctx.beginPath();
          ctx.moveTo(sx + hx * 0.6, -r * 0.98 + hy * 0.5);
          ctx.lineTo(sx + hx * 0.6, -r * 0.76 + hy * 0.5);
          ctx.stroke();
        }
      }

      const catIris = isTux ? '#10b981' : isCalico ? '#0ea5e9' : '#65a30d';
      this.drawGlossyEye(-r * 0.32 + hx, -r * 0.46 + hy, r * 0.165, lx, ly, catIris, isBlinking, true);
      this.drawGlossyEye(r * 0.32 + hx, -r * 0.46 + hy, r * 0.165, lx, ly, catIris, isBlinking, true);

      // Raised Cat Muzzle Pads + Cute Triangle Nose + ':3' Mouth
      this.drawSphere(-r * 0.12 + hx * 1.05, -r * 0.18 + hy, r * 0.14, r * 0.11, '#ffffff', '#fff7ed', coatShadow, 0);
      this.drawSphere(r * 0.12 + hx * 1.05, -r * 0.18 + hy, r * 0.14, r * 0.11, '#ffffff', '#fff7ed', coatShadow, 0);
      this.drawSphere(hx * 1.15, -r * 0.25 + hy, r * 0.12, r * 0.085, '#fecdd3', '#f43f5e', '#9f1239', 0);

      ctx.strokeStyle = isTux ? '#475569' : '#7c2d12';
      ctx.lineWidth = 1.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(-r * 0.08 + hx * 1.1, -r * 0.14 + hy, r * 0.08, 0.15, Math.PI - 0.1);
      ctx.arc(r * 0.08 + hx * 1.1, -r * 0.14 + hy, r * 0.08, 0.1, Math.PI - 0.15);
      ctx.stroke();

      // Tapered Whiskers
      ctx.strokeStyle = isTux ? '#cbd5e1' : '#142030';
      ctx.lineWidth = 1.5;
      for (const side of [-1, 1]) {
        for (const wy of [-0.08, 0.04, 0.16]) {
          ctx.beginPath();
          ctx.moveTo(side * r * 0.36 + hx, -r * 0.25 + wy * r + hy);
          ctx.lineTo(side * r * 0.9 + hx, -r * 0.29 + wy * r * 1.35 + hy);
          ctx.stroke();
        }
      }
    }

    // Active Bubble Shield Dome
    if (p.shieldTimer > 0) {
      const shieldPulse = 1 + Math.sin(this.animTime * 8) * 0.03;
      const sr = (r + 12) * shieldPulse;
      const bubbleGrad = ctx.createRadialGradient(-sr * 0.3, -sr * 0.3, 4, 0, -r * 0.15, sr);
      bubbleGrad.addColorStop(0, 'rgba(224, 242, 254, 0.35)');
      bubbleGrad.addColorStop(0.7, 'rgba(56, 189, 248, 0.28)');
      bubbleGrad.addColorStop(1, 'rgba(14, 165, 233, 0.65)');

      ctx.fillStyle = bubbleGrad;
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, sr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
      ctx.lineWidth = 2.2;
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.beginPath();
      ctx.ellipse(-sr * 0.4, -r * 0.15 - sr * 0.4, sr * 0.24, sr * 0.12, -0.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Hit Flash
    if (p.hitFlash > 0) {
      ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.8, p.hitFlash * 4.5)})`;
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 0.95, 0, Math.PI * 2);
      ctx.fill();
    }

    if (isEmotingWinner) {
      this.drawVictoryEmoteFrontProps(p, r);
    }

    // Victory Crown on Winner or Player "YOU" Floating Pointer
    if (this.gameOver && p.alive) {
      ctx.save();
      const bob = Math.sin(this.animTime * 5) * 2.5;
      ctx.translate(0, -r * 1.48 + bob);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#78350f';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-11, 4);
      ctx.lineTo(-13, -8);
      ctx.lineTo(-5, -2);
      ctx.lineTo(0, -11);
      ctx.lineTo(5, -2);
      ctx.lineTo(13, -8);
      ctx.lineTo(11, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(0, -1, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.id === this.localPlayerId) {
      ctx.fillStyle = '#ffeb3b';
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.moveTo(0, -r * 1.32);
      ctx.lineTo(-6, -r * 1.56);
      ctx.lineTo(6, -r * 1.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    if (p.id === this.localPlayerId && p.hiddenInBush) {
      ctx.save();
      ctx.globalAlpha = 1;
      ctx.font = '800 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.strokeText('HIDDEN', 0, -r * 1.78);
      ctx.fillStyle = '#86efac';
      ctx.fillText('HIDDEN', 0, -r * 1.78);
      ctx.restore();
    }

    if (this.mode === 'multiplayer') {
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.strokeText(p.shortName, 0, r * 1.35);
      ctx.fillStyle = p.id === this.localPlayerId ? '#ffeb3b' : '#ffffff';
      ctx.fillText(p.shortName, 0, r * 1.35);
    }

    ctx.restore();
  }

  private drawMapRock(pr: MapProp, theme: (typeof MAP_THEMES)[MapId]): void {
    const ctx = this.ctx;
    const pal = theme.propPalette;
    const r = pr.radius;
    const flip = pr.variant === 0 ? 1 : -1;

    ctx.save();
    ctx.translate(pr.x, pr.y);

    // Soft multi-layered ground occlusion shadow
    ctx.fillStyle = 'rgba(8, 28, 48, 0.36)';
    ctx.beginPath();
    ctx.ellipse(2, r * 0.56, r * 1.18, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    if (this.mapId === 'glacier') {
      // Translucent Multi-Spire Glacial Ice Crystal Cluster
      const drawShard = (ox: number, oy: number, w: number, h: number, tilt: number) => {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.rotate(tilt);

        const iceGrad = ctx.createLinearGradient(-w, -h, w, h * 0.5);
        iceGrad.addColorStop(0, '#ffffff');
        iceGrad.addColorStop(0.42, pal.rockMid);
        iceGrad.addColorStop(1, pal.rockShadow);

        ctx.fillStyle = iceGrad;
        ctx.strokeStyle = '#0c4a6e';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -h);
        ctx.lineTo(w, -h * 0.22);
        ctx.lineTo(w * 0.72, h * 0.55);
        ctx.lineTo(-w * 0.75, h * 0.55);
        ctx.lineTo(-w, -h * 0.18);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Sunlit left refraction facet
        ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
        ctx.beginPath();
        ctx.moveTo(0, -h * 0.94);
        ctx.lineTo(w * 0.14, h * 0.45);
        ctx.lineTo(-w * 0.66, h * 0.45);
        ctx.lineTo(-w * 0.9, -h * 0.16);
        ctx.closePath();
        ctx.fill();

        // Sharp internal crystal specular line
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-w * 0.25, -h * 0.58);
        ctx.lineTo(w * 0.12, -h * 0.18);
        ctx.stroke();
        ctx.restore();
      };

      drawShard(-r * 0.52 * flip, r * 0.14, r * 0.46, r * 0.72, -0.26 * flip);
      drawShard(r * 0.52 * flip, r * 0.18, r * 0.42, r * 0.65, 0.28 * flip);
      drawShard(0, -r * 0.04, r * 0.64, r * 1.15, 0.04 * flip);
    } else if (this.mapId === 'jungle') {
      // Weathered Cracked Temple Stone Monolith with Hanging Moss & Vines
      ctx.fillStyle = '#1c1917';
      ctx.beginPath();
      ctx.moveTo(-r * 0.92, -r * 0.72);
      ctx.lineTo(-r * 0.25, -r * 0.96);
      ctx.lineTo(r * 0.88, -r * 0.78);
      ctx.lineTo(r * 0.98, r * 0.52);
      ctx.lineTo(-r * 0.95, r * 0.62);
      ctx.closePath();
      ctx.fill();

      // Side shaded stone cliff wall
      const stoneGrad = ctx.createLinearGradient(-r, -r, r, r);
      stoneGrad.addColorStop(0, pal.rockHighlight);
      stoneGrad.addColorStop(0.55, pal.rockMid);
      stoneGrad.addColorStop(1, pal.rockShadow);
      ctx.fillStyle = stoneGrad;
      ctx.beginPath();
      ctx.moveTo(-r * 0.84, -r * 0.66);
      ctx.lineTo(-r * 0.22, -r * 0.88);
      ctx.lineTo(r * 0.8, -r * 0.7);
      ctx.lineTo(r * 0.88, r * 0.46);
      ctx.lineTo(-r * 0.86, r * 0.54);
      ctx.closePath();
      ctx.fill();

      // Carved masonry fractures & weathered glyph
      ctx.strokeStyle = 'rgba(28, 25, 23, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-r * 0.55, -r * 0.22);
      ctx.lineTo(r * 0.48, -r * 0.18);
      ctx.moveTo(r * 0.12, -r * 0.72);
      ctx.lineTo(-r * 0.06, -r * 0.2);
      ctx.lineTo(r * 0.18, r * 0.34);
      ctx.stroke();

      // Velvety organic moss patches & hanging vine
      ctx.fillStyle = pal.rockAccent;
      ctx.beginPath();
      ctx.ellipse(-r * 0.38, -r * 0.62, r * 0.42, r * 0.2, -0.2, 0, Math.PI * 2);
      ctx.ellipse(r * 0.35, -r * 0.48, r * 0.3, r * 0.18, 0.25, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Craggy Natural Boulder (Beach Limestone/Coral or Volcanic Basalt/Obsidian)
      const rockGrad = ctx.createRadialGradient(-r * 0.32, -r * 0.42, r * 0.12, 0, 0, r * 1.15);
      rockGrad.addColorStop(0, pal.rockHighlight);
      rockGrad.addColorStop(0.55, pal.rockMid);
      rockGrad.addColorStop(1, pal.rockShadow);

      ctx.fillStyle = rockGrad;
      ctx.strokeStyle = '#182433';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.96, r * 0.26);
      ctx.lineTo(-r * 0.82, -r * 0.46 * flip);
      ctx.lineTo(-r * 0.24, -r * 0.92);
      ctx.lineTo(r * 0.48, -r * 0.76);
      ctx.lineTo(r * 0.98, -r * 0.12);
      ctx.lineTo(r * 0.86, r * 0.54);
      ctx.lineTo(r * 0.12, r * 0.68);
      ctx.lineTo(-r * 0.68, r * 0.58);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Natural rock plane ridge highlight & shadow shelf
      ctx.fillStyle = 'rgba(255, 255, 255, 0.2)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, -r * 0.35);
      ctx.lineTo(-r * 0.22, -r * 0.84);
      ctx.lineTo(r * 0.36, -r * 0.66);
      ctx.lineTo(-r * 0.1, -r * 0.14);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
      ctx.beginPath();
      ctx.moveTo(-r * 0.1, -r * 0.14);
      ctx.lineTo(r * 0.9, -r * 0.1);
      ctx.lineTo(r * 0.8, r * 0.48);
      ctx.lineTo(r * 0.1, r * 0.62);
      ctx.closePath();
      ctx.fill();

      if (this.mapId === 'volcanic') {
        // Glowing molten lava veins deep in obsidian cracks
        ctx.strokeStyle = '#ea580c';
        ctx.lineWidth = 3.2;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.44, -r * 0.46);
        ctx.lineTo(-r * 0.04, -r * 0.1);
        ctx.lineTo(r * 0.42, -r * 0.28);
        ctx.moveTo(-r * 0.04, -r * 0.1);
        ctx.lineTo(-r * 0.16, r * 0.38);
        ctx.stroke();

        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      } else {
        // Natural weathered rock grain & barnacle/coral clusters
        ctx.strokeStyle = 'rgba(51, 65, 85, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(-r * 0.45, r * 0.12);
        ctx.lineTo(r * 0.22, -r * 0.06);
        ctx.stroke();

        ctx.fillStyle = pal.rockAccent;
        ctx.strokeStyle = '#881337';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(r * 0.36, -r * 0.28, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(-r * 0.3, -r * 0.14, 3.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawMapTreeTrunk(pr: MapProp, theme: (typeof MAP_THEMES)[MapId]): void {
    const ctx = this.ctx;
    const pal = theme.propPalette;
    const r = pr.radius;

    ctx.save();
    ctx.translate(pr.x, pr.y);

    // Wide organic dappled canopy shadow
    ctx.fillStyle = 'rgba(8, 28, 48, 0.25)';
    ctx.beginPath();
    ctx.ellipse(6, r * 0.65, r * 2.35, r * 1.25, 0.12, 0, Math.PI * 2);
    ctx.fill();

    if (this.mapId === 'jungle') {
      // Multi-culm natural bamboo stand with segmented nodes & side shoots
      const stalks = [
        { ox: -6, lean: -0.08, h: 32, w: 6.5 },
        { ox: 6, lean: 0.09, h: 30, w: 6 },
        { ox: 0, lean: -0.02, h: 35, w: 7.5 },
      ];
      for (const st of stalks) {
        ctx.save();
        ctx.translate(st.ox, 4);
        ctx.rotate(st.lean);

        const bGrad = ctx.createLinearGradient(-st.w / 2, 0, st.w / 2, 0);
        bGrad.addColorStop(0, '#bef264');
        bGrad.addColorStop(0.55, pal.trunkColor);
        bGrad.addColorStop(1, pal.trunkDark);

        ctx.fillStyle = bGrad;
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.6;
        this.roundRect(ctx, -st.w / 2, -st.h, st.w, st.h, 2.5);
        ctx.fill();
        ctx.stroke();

        // Bamboo internode rings
        ctx.strokeStyle = '#ecfccb';
        ctx.lineWidth = 1.5;
        for (const ny of [-9, -19, -27]) {
          if (-ny < st.h) {
            ctx.beginPath();
            ctx.moveTo(-st.w / 2, ny);
            ctx.lineTo(st.w / 2, ny);
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    } else if (this.mapId === 'beach') {
      // Curved segmented coconut palm trunk with root flare
      const lean = pr.variant === 0 ? 5 : -5;
      ctx.fillStyle = pal.trunkDark;
      ctx.strokeStyle = '#451a03';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.72, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.2 + lean * 0.4, -10, -r * 0.34 + lean, -30);
      ctx.lineTo(r * 0.34 + lean, -30);
      ctx.quadraticCurveTo(r * 0.5 + lean * 0.4, -10, r * 0.72, r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Sunlit palm bark segments
      ctx.fillStyle = pal.trunkColor;
      for (let seg = 0; seg < 5; seg++) {
        const sy = r * 0.35 - seg * 7.5;
        const sx = lean * (seg / 5);
        ctx.beginPath();
        ctx.ellipse(sx - 1, sy, r * (0.44 - seg * 0.04), 3, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // Flared root trunk with natural vertical bark grain
      const trunkGrad = ctx.createLinearGradient(-r, 0, r, 0);
      trunkGrad.addColorStop(0, pal.trunkColor);
      trunkGrad.addColorStop(0.65, pal.trunkDark);
      trunkGrad.addColorStop(1, '#1c1917');

      ctx.fillStyle = trunkGrad;
      ctx.strokeStyle = '#182433';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-r * 0.88, r * 0.56);
      ctx.quadraticCurveTo(-r * 0.52, 0, -r * 0.44, -26);
      ctx.lineTo(r * 0.44, -26);
      ctx.quadraticCurveTo(r * 0.52, 0, r * 0.88, r * 0.56);
      ctx.quadraticCurveTo(0, r * 0.72, -r * 0.88, r * 0.56);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Bark grain ridges (or snow around roots on Glacier)
      ctx.strokeStyle = this.mapId === 'volcanic' ? 'rgba(249, 115, 22, 0.5)' : 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.18, r * 0.45);
      ctx.quadraticCurveTo(-r * 0.12, -2, -r * 0.2, -22);
      ctx.moveTo(r * 0.16, r * 0.48);
      ctx.quadraticCurveTo(r * 0.1, -4, r * 0.18, -20);
      ctx.stroke();

      if (this.mapId === 'glacier') {
        ctx.fillStyle = '#f0f9ff';
        ctx.beginPath();
        ctx.ellipse(-r * 0.35, r * 0.52, r * 0.5, r * 0.22, -0.1, 0, Math.PI * 2);
        ctx.ellipse(r * 0.38, r * 0.54, r * 0.46, r * 0.2, 0.1, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    ctx.restore();
  }

  private drawMapTreeCanopy(
    pr: MapProp,
    theme: (typeof MAP_THEMES)[MapId],
    alpha: number
  ): void {
    const ctx = this.ctx;
    const pal = theme.propPalette;
    const sway = Math.sin(this.animTime * 2.1 + pr.id) * 2.2;
    const leanOffset = this.mapId === 'beach' ? (pr.variant === 0 ? 5 : -5) : 0;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pr.x + leanOffset + sway, pr.y - 31);

    if (this.mapId === 'beach') {
      // Feathered pinnate palm fronds with midribs & serrated leaflets
      for (let i = 0; i < 7; i++) {
        const ang = (i * Math.PI * 2) / 7 + pr.variant * 0.35;
        ctx.save();
        ctx.rotate(ang);

        ctx.fillStyle = i % 2 === 0 ? pal.canopyMid : pal.canopyDark;
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        for (let step = 1; step <= 5; step++) {
          const lx = step * 6.8;
          const lw = Math.sin((step / 5.5) * Math.PI) * 9.5;
          ctx.lineTo(lx, -lw);
          ctx.lineTo(lx - 2, -lw * 0.38);
        }
        ctx.lineTo(38, 0);
        for (let step = 5; step >= 1; step--) {
          const lx = step * 6.8;
          const lw = Math.sin((step / 5.5) * Math.PI) * 9.5;
          ctx.lineTo(lx - 2, lw * 0.38);
          ctx.lineTo(lx, lw);
        }
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Central palm frond rib highlight
        ctx.strokeStyle = pal.canopyHighlight;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(2, 0);
        ctx.quadraticCurveTo(18, -2, 35, 0);
        ctx.stroke();
        ctx.restore();
      }
      // Cluster of 3 coconuts at crown
      this.drawSphere(-4.5, 2, 5.5, 5, '#b45309', '#78350f', '#451a03', 1.4);
      this.drawSphere(4.5, 3, 5.5, 5, '#b45309', '#78350f', '#451a03', 1.4);
      this.drawSphere(0, -3, 5, 4.5, '#b45309', '#78350f', '#451a03', 1.4);
    } else if (this.mapId === 'glacier') {
      // Detailed 3-tiered evergreen pine boughs with needle scallops & heavy snowbanks
      for (let tier = 0; tier < 3; tier++) {
        const ty = 10 - tier * 11;
        const tw = 31 - tier * 6;
        ctx.fillStyle = tier === 0 ? '#075985' : pal.canopyDark;
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, ty - 20);
        ctx.lineTo(tw * 0.48, ty - 7);
        ctx.lineTo(tw * 0.36, ty - 5);
        ctx.lineTo(tw, ty + 6);
        ctx.lineTo(tw * 0.45, ty + 3);
        ctx.lineTo(0, ty + 8);
        ctx.lineTo(-tw * 0.45, ty + 3);
        ctx.lineTo(-tw, ty + 6);
        ctx.lineTo(-tw * 0.36, ty - 5);
        ctx.lineTo(-tw * 0.48, ty - 7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Thick draped snow cap on bough tops
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(0, ty - 19);
        ctx.lineTo(tw * 0.62, ty - 3);
        ctx.quadraticCurveTo(tw * 0.28, ty + 2, 0, ty - 1);
        ctx.quadraticCurveTo(-tw * 0.28, ty + 2, -tw * 0.62, ty - 3);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Multi-layered botanical leaf clusters (Jungle Bamboo Canopy or Volcanic Ember Tree)
      const clusterAngles = [0, 1.1, 2.2, 3.3, 4.4, 5.4];
      for (let i = 0; i < clusterAngles.length; i++) {
        const ang = clusterAngles[i] + pr.variant * 0.4;
        const dist = 12 + (i % 2) * 3;
        const cx = Math.cos(ang) * dist;
        const cy = Math.sin(ang) * dist * 0.72;
        this.drawSphere(cx, cy, 13.5, 11.5, pal.canopyHighlight, pal.canopyMid, pal.canopyDark, 1.8);
      }
      this.drawSphere(0, -5, 16, 13.5, pal.canopyHighlight, pal.canopyMid, pal.canopyDark, 1.8);

      // Sunlit leaf blades & biome accents
      ctx.fillStyle = pal.canopyHighlight;
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3 + this.animTime * 0.2;
        ctx.save();
        ctx.translate(Math.cos(a) * 14, Math.sin(a) * 10 - 2);
        ctx.rotate(a);
        ctx.beginPath();
        ctx.ellipse(0, 0, 6.5, 3.2, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    ctx.restore();
  }

  private drawMapBush(
    pr: MapProp,
    theme: (typeof MAP_THEMES)[MapId],
    rustle: boolean
  ): void {
    const ctx = this.ctx;
    const pal = theme.propPalette;
    const r = pr.radius;
    const wobble = rustle
      ? Math.sin(this.animTime * 22 + pr.id) * 2.6
      : Math.sin(this.animTime * 2.5 + pr.id) * 1.1;

    ctx.save();
    ctx.translate(pr.x + wobble, pr.y);

    // Ground shadow
    ctx.fillStyle = 'rgba(8, 28, 48, 0.28)';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.36, r * 1.1, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();

    // Organic ring of 10 overlapping pointed botanical leaves
    const leafCount = 10;
    for (let i = 0; i < leafCount; i++) {
      const ang = (i * Math.PI * 2) / leafCount + pr.variant * 0.3;
      const dist = r * 0.56;
      ctx.save();
      ctx.translate(Math.cos(ang) * dist * 0.72, Math.sin(ang) * dist * 0.56);
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? pal.bushDark : pal.bushMid;
      ctx.strokeStyle = '#0f172a';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(-r * 0.22, 0);
      ctx.quadraticCurveTo(r * 0.16, -r * 0.34, r * 0.52, 0);
      ctx.quadraticCurveTo(r * 0.16, r * 0.34, -r * 0.22, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Leaf midrib vein
      ctx.strokeStyle = pal.bushHighlight;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(r * 0.36, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Dark shaded thicket core (depth for hiding inside)
    ctx.fillStyle = pal.bushDark;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.58, r * 0.44, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  private drawMapBushRim(
    pr: MapProp,
    theme: (typeof MAP_THEMES)[MapId],
    alpha: number
  ): void {
    const ctx = this.ctx;
    const pal = theme.propPalette;
    const r = pr.radius;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(pr.x, pr.y);

    // Sunlit crown leaf veil
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI * 2) / 6 + 0.35;
      ctx.save();
      ctx.rotate(ang);
      ctx.fillStyle = i % 2 === 0 ? pal.bushMid : pal.bushHighlight;
      ctx.beginPath();
      ctx.ellipse(r * 0.26, 0, r * 0.34, r * 0.2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Biome blossoms / snow berries / ember sparks
    const accentPositions = [
      [-r * 0.34, -r * 0.16],
      [r * 0.3, -r * 0.1],
      [0, r * 0.2],
    ];
    for (const [ax, ay] of accentPositions) {
      ctx.fillStyle = pal.bushAccent;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.45)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(ax, ay, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
      ctx.beginPath();
      ctx.arc(ax - 1.2, ay - 1.2, 1.3, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  private updateWinnerEmoteVfx(dt: number): void {
    const alivePlayers = this.players.filter((p) => p.alive);
    if (alivePlayers.length !== 1) return;
    const winner = alivePlayers[0];

    this.emoteVfxTimer -= dt;
    if (this.emoteVfxTimer > 0) return;

    let color = '#fde047';
    let count = 3;
    let speed = 75;
    let interval = 0.24;

    if (winner.avatarId === 'player') {
      if (winner.skinId === 'panda_bamboo') {
        color = '#34d399';
        interval = 0.18;
      } else if (winner.skinId === 'panda_royal') {
        color = '#facc15';
        count = 4;
        interval = 0.18;
      } else {
        color = '#4ade80';
      }
    } else if (winner.avatarId === 'bot1') {
      if (winner.skinId === 'penguin_pirate') {
        color = '#fbbf24';
      } else if (winner.skinId === 'penguin_magma') {
        color = '#f97316';
        count = 4;
        speed = 95;
        interval = 0.14;
      } else {
        color = '#e0f2fe';
      }
    } else if (winner.avatarId === 'bot2') {
      if (winner.skinId === 'frog_dart') {
        color = '#38bdf8';
        speed = 110;
        interval = 0.16;
      } else if (winner.skinId === 'frog_sakura') {
        color = '#f9a8d4';
        speed = 55;
        interval = 0.18;
      } else {
        color = '#a3e635';
      }
    } else {
      if (winner.skinId === 'cat_tuxedo') {
        color = '#e2e8f0';
      } else if (winner.skinId === 'cat_calico') {
        color = '#fb923c';
        interval = 0.18;
      } else {
        color = '#f87171';
      }
    }

    this.emoteVfxTimer = interval;
    this.spawnParticles(winner.x, winner.y - 12, color, count, speed);
  }

  private drawVictoryEmoteBackProps(p: Player, r: number): void {
    const ctx = this.ctx;
    const t = this.animTime;

    if (p.avatarId === 'player' && p.skinId === 'panda_bamboo') {
      // Rotating Emerald Tai-Chi Wind Halo
      ctx.save();
      ctx.rotate(t * 2.8);
      ctx.strokeStyle = 'rgba(52, 211, 153, 0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([14, 10]);
      ctx.beginPath();
      ctx.arc(0, -r * 0.15, r * 1.45, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.avatarId === 'bot1' && p.skinId === 'penguin_magma') {
      // Twin Thermal Jet Plumes beneath feet
      ctx.save();
      const jetLen = 12 + Math.sin(t * 22) * 5;
      for (const fx of [-r * 0.38, r * 0.38]) {
        ctx.fillStyle = '#f97316';
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx - 5, r * 0.65);
        ctx.lineTo(fx, r * 0.65 + jetLen);
        ctx.lineTo(fx + 5, r * 0.65);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.restore();
    } else if (p.avatarId === 'bot2' && p.skinId === 'frog_sakura') {
      // Orbiting Pink Cherry Blossom Petals
      ctx.save();
      for (let i = 0; i < 5; i++) {
        const ang = t * 2.2 + (i * Math.PI * 2) / 5;
        const px = Math.cos(ang) * r * 1.45;
        const py = -r * 0.15 + Math.sin(ang) * r * 0.95;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(ang + 0.7);
        ctx.fillStyle = i % 2 === 0 ? '#fbcfe8' : '#f9a8d4';
        ctx.strokeStyle = '#be185d';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 5.5, 3, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    } else if (p.avatarId === 'bot1' && p.skinId === 'default') {
      // Glacial Belly-Slide Ice Wake
      ctx.save();
      ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(side * r * 0.85, r * 0.55, r * 0.4, 0.4, 2.2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  private drawVictoryEmoteFrontProps(p: Player, r: number): void {
    const ctx = this.ctx;
    const t = this.animTime;

    if (p.avatarId === 'player') {
      if (p.skinId === 'panda_royal') {
        // Waving Ruby-Tipped Golden Scepter
        ctx.save();
        ctx.translate(r * 0.85, r * 0.1);
        ctx.rotate(-0.4 + Math.sin(t * 6) * 0.45);
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(0, 4);
        ctx.lineTo(0, -r * 1.15);
        ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.6;
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.strokeStyle = '#78350f';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(0, -r * 1.25, 5.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.beginPath();
        ctx.arc(0, -r * 1.25, 2.3, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      } else if (p.skinId === 'default') {
        // Fresh Green Bamboo Stalk Held to Mouth
        ctx.save();
        ctx.translate(r * 0.42, -r * 0.05);
        ctx.rotate(-0.55 + Math.sin(t * 10) * 0.15);
        ctx.fillStyle = '#4ade80';
        ctx.strokeStyle = '#14532d';
        ctx.lineWidth = 1.8;
        this.roundRect(ctx, -3, -r * 0.95, 6, r * 1.1, 2.5);
        ctx.fill();
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(-3, -r * 0.4);
        ctx.lineTo(3, -r * 0.4);
        ctx.stroke();
        ctx.fillStyle = '#86efac';
        ctx.beginPath();
        ctx.ellipse(7, -r * 0.85, 5, 2.5, -0.4, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (p.avatarId === 'bot1') {
      if (p.skinId === 'penguin_pirate') {
        // Gleaming Raised Pirate Cutlass
        ctx.save();
        ctx.translate(r * 0.9, -r * 0.05);
        ctx.rotate(0.2 + Math.sin(t * 7) * 0.48);
        ctx.fillStyle = '#e2e8f0';
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(10, -r * 0.55, 6, -r * 1.1);
        ctx.quadraticCurveTo(0, -r * 0.55, -3, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        ctx.arc(0, 1, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (p.avatarId === 'bot2') {
      if (p.skinId === 'frog_dart') {
        // Electric Volt Arcs around Dart Frog
        ctx.save();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 2.4;
        ctx.lineCap = 'round';
        for (const side of [-1, 1]) {
          const jitter = Math.sin(t * 24 + side) * 4;
          ctx.beginPath();
          ctx.moveTo(side * r * 0.9, -r * 0.5 + jitter);
          ctx.lineTo(side * r * 1.35, -r * 0.25);
          ctx.lineTo(side * r * 1.05, r * 0.05);
          ctx.lineTo(side * r * 1.45, r * 0.3 - jitter);
          ctx.stroke();
        }
        ctx.restore();
      } else if (p.skinId === 'default') {
        // Snapping Pink Frog Tongue Flicking Upward
        const flick = Math.max(0, Math.sin(t * 4.6));
        if (flick > 0.35) {
          const len = (flick - 0.35) * r * 1.85;
          ctx.save();
          ctx.strokeStyle = '#fb7185';
          ctx.lineWidth = 4.5;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, -r * 0.24);
          ctx.lineTo(Math.sin(t * 9) * 5, -r * 0.24 - len);
          ctx.stroke();
          ctx.fillStyle = '#f43f5e';
          ctx.beginPath();
          ctx.arc(Math.sin(t * 9) * 5, -r * 0.24 - len, 4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
    } else {
      if (p.skinId === 'cat_tuxedo') {
        // Tipping Dapper Top Hat
        ctx.save();
        ctx.translate(r * 0.52, -r * 1.02 + Math.sin(t * 6) * 3);
        ctx.rotate(0.35 + Math.sin(t * 5) * 0.25);
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 1.5;
        this.roundRect(ctx, -9, -12, 18, 12, 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(-9, -4, 18, 3);
        ctx.fillStyle = '#1e293b';
        this.roundRect(ctx, -13, -1, 26, 3.5, 1.5);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      } else if (p.skinId === 'cat_calico') {
        // Golden Bell Chime Soundwaves
        ctx.save();
        const wave = (t * 2) % 1;
        ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - wave) * 0.9})`;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(0, r * 0.02, 7 + wave * 18, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      } else {
        // Bouncing Red Yarn Ball batted by Tabby Cat
        ctx.save();
        const yx = -r * 0.95 + Math.sin(t * 6.2) * 8;
        const yy = r * 0.45 - Math.abs(Math.cos(t * 6.2)) * 12;
        ctx.translate(yx, yy);
        ctx.rotate(-t * 6);
        ctx.fillStyle = '#ef4444';
        ctx.strokeStyle = '#7f1d1d';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(0, 0, 7.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.strokeStyle = '#fecaca';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(0, 0, 4.5, 0.2, 2.5);
        ctx.stroke();
        ctx.restore();
      }
    }
  }
}
