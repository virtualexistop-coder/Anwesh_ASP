export type GameState = 'TITLE_MENU' | 'MULTIPLAYER_HUB' | 'PLAYING' | 'PAUSED' | 'GAME_OVER';

export type PlayMode = 'single' | 'multiplayer';

export type CharacterId = 'player' | 'bot1' | 'bot2' | 'bot3';

export type SkinId =
  | 'default'
  | 'panda_bamboo'
  | 'panda_royal'
  | 'penguin_pirate'
  | 'penguin_magma'
  | 'frog_dart'
  | 'frog_sakura'
  | 'cat_tuxedo'
  | 'cat_calico';

export type MapId = 'beach' | 'glacier' | 'volcanic' | 'jungle';

export type PropKind = 'rock' | 'tree' | 'bush';

export type TileState = 'safe' | 'warning' | 'water';

export type PowerType = 'rocket' | 'shield' | 'shockwave' | 'giant';

export interface PowerDefinition {
  type: PowerType;
  name: string;
  shortName: string;
  description: string;
  color: string;
  glowColor: string;
}

export const POWERS: Record<PowerType, PowerDefinition> = {
  rocket: {
    type: 'rocket',
    name: 'Rocket Ram',
    shortName: 'Rocket',
    description: 'Supersonic surge with massive knockback',
    color: '#ff6b35',
    glowColor: 'rgba(255, 107, 53, 0.55)',
  },
  shield: {
    type: 'shield',
    name: 'Bubble Shield',
    shortName: 'Shield',
    description: 'Blocks & reflects incoming bumps for 5s',
    color: '#38bdf8',
    glowColor: 'rgba(56, 189, 248, 0.55)',
  },
  shockwave: {
    type: 'shockwave',
    name: 'Shockwave',
    shortName: 'Blast',
    description: 'Blasts all nearby rivals outward',
    color: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.55)',
  },
  giant: {
    type: 'giant',
    name: 'Titan Form',
    shortName: 'Titan',
    description: 'Grow larger with heavy bumps & poise',
    color: '#c084fc',
    glowColor: 'rgba(192, 132, 252, 0.55)',
  },
};

export const POWER_LIST: readonly PowerType[] = ['rocket', 'shield', 'shockwave', 'giant'];
export const MAX_INVENTORY_SLOTS = 2;

export const GRID_SIZE = 18;
export const TILE_SIZE = 60;
export const CANVAS_SIZE = GRID_SIZE * TILE_SIZE; // 1080px spacious 18x18 arena
export const SHRINK_INTERVAL = 7.0;
export const WARNING_THRESHOLD = 3.0;
export const MAX_RING = 8; // Shrinks rings 1..7, leaving 2x2 sudden-death core

export interface RosterEntry {
  id: CharacterId;
  name: string;
  shortName: string;
  color: string;
  accentColor: string;
  isBot: boolean;
}

export const ROSTER: readonly RosterEntry[] = [
  {
    id: 'player',
    name: 'Panda',
    shortName: 'Panda',
    color: '#ffffff',
    accentColor: '#ef4444',
    isBot: false,
  },
  {
    id: 'bot1',
    name: 'Penguin',
    shortName: 'Penguin',
    color: '#4fc3f7',
    accentColor: '#0288d1',
    isBot: true,
  },
  {
    id: 'bot2',
    name: 'Frog',
    shortName: 'Frog',
    color: '#81c784',
    accentColor: '#2e7d32',
    isBot: true,
  },
  {
    id: 'bot3',
    name: 'Cat',
    shortName: 'Cat',
    color: '#ffb74d',
    accentColor: '#e65100',
    isBot: true,
  },
];

export interface Tile {
  r: number;
  c: number;
  x: number;
  y: number;
  state: TileState;
  variant: number;
}

export interface MapProp {
  id: number;
  kind: PropKind;
  r: number;
  c: number;
  x: number;
  y: number;
  radius: number;
  variant: number;
}

export interface PowerPickup {
  id: number;
  type: PowerType;
  r: number;
  c: number;
  x: number;
  y: number;
  dropTimer: number;
  bobPhase: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

export interface Player extends RosterEntry {
  avatarId: CharacterId;
  skinId: SkinId;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  alive: boolean;
  dashCooldown: number;
  dashTime: number;
  facingX: number;
  facingY: number;
  botDecisionTimer: number;
  hitFlash: number;
  squashX: number;
  squashY: number;
  walkPhase: number;
  eliminatedAt: number | null;
  bumpsLanded: number;
  inventory: PowerType[];
  shieldTimer: number;
  giantTimer: number;
  rocketTimer: number;
  hiddenInBush: boolean;
  revealTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  color: string;
}

export interface Shockwave {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
}

export interface PlayerHudStatus {
  id: CharacterId;
  avatarId: CharacterId;
  skinId: SkinId;
  name: string;
  shortName: string;
  color: string;
  isBot: boolean;
  alive: boolean;
  survivalTime: number;
  rank: number;
  dashCooldown: number;
  dashMaxCooldown: number;
  bumpsLanded: number;
  inventory: PowerType[];
  shieldTimer: number;
  giantTimer: number;
  rocketTimer: number;
  hiddenInBush: boolean;
}

export interface HudSnapshot {
  localPlayerId: CharacterId;
  mapId: MapId;
  shrinkTimer: number;
  currentRing: number;
  isWarningActive: boolean;
  elapsedSeconds: number;
  nextPowerDropIn: number;
  localPowersUsed: number;
  players: PlayerHudStatus[];
  winnerId: CharacterId | null;
  winnerAvatarId: CharacterId | null;
  winnerSkinId: SkinId | null;
  winnerName: string | null;
  isDraw: boolean;
  resultText: string;
}

// --- Multiplayer Protocol Types ---

export interface LobbyPlayerInfo {
  clientId: string;
  nickname: string;
  slotIndex: number;
  characterId: CharacterId;
  avatarId: CharacterId;
  skinId: SkinId;
  isHost: boolean;
}

export interface LobbyState {
  roomCode: string;
  hostClientId: string;
  mapId: MapId;
  fillBots: boolean;
  phase: 'LOBBY' | 'PLAYING' | 'GAME_OVER';
  players: LobbyPlayerInfo[];
}

export type MatchEventType =
  | 'dash'
  | 'bump'
  | 'heavy_bump'
  | 'splash'
  | 'warning'
  | 'shrink'
  | 'power_spawn'
  | 'power_pickup'
  | 'power_use';

export interface MatchEvent {
  type: MatchEventType;
  x: number;
  y: number;
  color?: string;
  text?: string;
  powerType?: PowerType;
  playerId?: CharacterId;
}

export interface NetPlayerState {
  id: CharacterId;
  avatarId: CharacterId;
  skinId: SkinId;
  name: string;
  shortName: string;
  isBot: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facingX: number;
  facingY: number;
  alive: boolean;
  survivalTime: number;
  dashCooldown: number;
  dashTime: number;
  hitFlash: number;
  bumpsLanded: number;
  inventory: PowerType[];
  shieldTimer: number;
  giantTimer: number;
  rocketTimer: number;
  hiddenInBush: boolean;
  revealTimer: number;
}

export interface NetMatchSnapshot {
  tick: number;
  mapId: MapId;
  shrinkTimer: number;
  currentRing: number;
  isWarningActive: boolean;
  elapsedSeconds: number;
  nextPowerDropIn: number;
  warningRingActive: boolean;
  tiles: TileState[]; // flat GRID_SIZE * GRID_SIZE array
  props: MapProp[];
  pickups: PowerPickup[];
  players: NetPlayerState[];
  events: MatchEvent[];
  gameOver: boolean;
  winnerId: CharacterId | null;
  winnerAvatarId: CharacterId | null;
  winnerSkinId: SkinId | null;
  winnerName: string | null;
  isDraw: boolean;
  resultText: string;
}

export type ClientWsMessage =
  | { type: 'create_room'; nickname: string; mapId?: MapId; avatarId?: CharacterId; skinId?: SkinId }
  | { type: 'join_room'; roomCode: string; nickname: string; avatarId?: CharacterId; skinId?: SkinId }
  | { type: 'select_avatar'; avatarId: CharacterId; skinId?: SkinId }
  | { type: 'select_map'; mapId: MapId }
  | { type: 'set_fill_bots'; fillBots: boolean }
  | { type: 'start_match' }
  | { type: 'restart_match' }
  | { type: 'back_to_lobby' }
  | { type: 'leave_room' }
  | { type: 'player_input'; ix: number; iy: number }
  | { type: 'player_dash' }
  | { type: 'player_use_power'; slotIndex: number };

export type ServerWsMessage =
  | { type: 'connected'; clientId: string }
  | { type: 'room_joined'; yourClientId: string; yourCharacterId: CharacterId; lobby: LobbyState }
  | { type: 'lobby_state'; lobby: LobbyState }
  | { type: 'match_started'; lobby: LobbyState; snapshot: NetMatchSnapshot }
  | { type: 'match_state'; snapshot: NetMatchSnapshot }
  | { type: 'returned_to_lobby'; lobby: LobbyState }
  | { type: 'error'; message: string };

export function assignPlayerRanks<
  T extends { alive: boolean; survivalTime: number; bumpsLanded: number }
>(players: T[]): (T & { rank: number })[] {
  const sorted = [...players].sort((a, b) => {
    if (a.alive !== b.alive) return a.alive ? -1 : 1;
    if (Math.abs(b.survivalTime - a.survivalTime) > 0.001) {
      return b.survivalTime - a.survivalTime;
    }
    return b.bumpsLanded - a.bumpsLanded;
  });
  return sorted.map((p, idx) => ({ ...p, rank: idx + 1 }));
}
