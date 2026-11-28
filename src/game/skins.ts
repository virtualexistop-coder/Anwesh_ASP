import type { CharacterId, MapId, PlayMode, SkinId } from './types.ts';

export type UnlockMetric = 'free' | 'matches' | 'bumps' | 'powers' | 'wins';

export interface SkinDefinition {
  id: SkinId;
  characterId: CharacterId;
  name: string;
  tagline: string;
  emoteName: string;
  emoteAction: string;
  unlockMetric: UnlockMetric;
  unlockTarget: number;
  unlockLabel: string;
}

export const CHARACTER_SKINS: Record<CharacterId, readonly SkinDefinition[]> = {
  player: [
    {
      id: 'default',
      characterId: 'player',
      name: 'Classic Panda',
      tagline: 'Red Scarf',
      emoteName: 'Bamboo Munch',
      emoteAction: 'Happy belly bounce while munching crisp bamboo',
      unlockMetric: 'free',
      unlockTarget: 0,
      unlockLabel: 'Starter',
    },
    {
      id: 'panda_bamboo',
      characterId: 'player',
      name: 'Jade Sensei',
      tagline: 'Bamboo Hat',
      emoteName: 'Jade Zen Spin',
      emoteAction: 'Levitating tai-chi spin with emerald wind aura',
      unlockMetric: 'bumps',
      unlockTarget: 5,
      unlockLabel: 'Land 5 bumps',
    },
    {
      id: 'panda_royal',
      characterId: 'player',
      name: 'Golden Emperor',
      tagline: 'Royal Crown',
      emoteName: 'Imperial Coin Wave',
      emoteAction: 'Regal scepter wave under a golden coin shower',
      unlockMetric: 'wins',
      unlockTarget: 2,
      unlockLabel: 'Win 2 matches',
    },
  ],
  bot1: [
    {
      id: 'default',
      characterId: 'bot1',
      name: 'Frost Penguin',
      tagline: 'Snow Goggles',
      emoteName: 'Glacier Belly Slide',
      emoteAction: 'Playful belly-slide wiggle with snowy flipper flaps',
      unlockMetric: 'free',
      unlockTarget: 0,
      unlockLabel: 'Starter',
    },
    {
      id: 'penguin_pirate',
      characterId: 'bot1',
      name: 'Captain Puff',
      tagline: 'Pirate Patch',
      emoteName: 'Cutlass Swashbuckler',
      emoteAction: 'Swashbuckling hop raising a gleaming pirate cutlass',
      unlockMetric: 'matches',
      unlockTarget: 1,
      unlockLabel: 'Play 1 match',
    },
    {
      id: 'penguin_magma',
      characterId: 'bot1',
      name: 'Ember Diver',
      tagline: 'Magma Visor',
      emoteName: 'Magma Jet Boost',
      emoteAction: 'Thermal thruster hover blasting fiery magma embers',
      unlockMetric: 'bumps',
      unlockTarget: 12,
      unlockLabel: 'Land 12 bumps',
    },
  ],
  bot2: [
    {
      id: 'default',
      characterId: 'bot2',
      name: 'Lily Frog',
      tagline: 'Leaf Crest',
      emoteName: 'Lily Tongue Snap',
      emoteAction: 'Elastic pond leap flicking its pink tongue with croaks',
      unlockMetric: 'free',
      unlockTarget: 0,
      unlockLabel: 'Starter',
    },
    {
      id: 'frog_dart',
      characterId: 'bot2',
      name: 'Cobalt Dart',
      tagline: 'Gold Spots',
      emoteName: 'Volt Zig-Zag Flip',
      emoteAction: 'Snappy acrobatic dart flip with crackling volt sparks',
      unlockMetric: 'powers',
      unlockTarget: 5,
      unlockLabel: 'Use 5 powers',
    },
    {
      id: 'frog_sakura',
      characterId: 'bot2',
      name: 'Blossom Toad',
      tagline: 'Sakura Crown',
      emoteName: 'Sakura Lotus Float',
      emoteAction: 'Serene floating bounce inside swirling cherry petals',
      unlockMetric: 'wins',
      unlockTarget: 1,
      unlockLabel: 'Win 1 match',
    },
  ],
  bot3: [
    {
      id: 'default',
      characterId: 'bot3',
      name: 'Tabby Cat',
      tagline: 'Amber Stripes',
      emoteName: 'Yarn Pounce Knead',
      emoteAction: 'Playful paw-knead dance batting a bouncy yarn ball',
      unlockMetric: 'free',
      unlockTarget: 0,
      unlockLabel: 'Starter',
    },
    {
      id: 'cat_tuxedo',
      characterId: 'bot3',
      name: 'Midnight Tux',
      tagline: 'Red Bowtie',
      emoteName: 'Dapper Moonwalk',
      emoteAction: 'Suave feline moonwalk tipping a sleek top hat',
      unlockMetric: 'matches',
      unlockTarget: 2,
      unlockLabel: 'Play 2 matches',
    },
    {
      id: 'cat_calico',
      characterId: 'bot3',
      name: 'Royal Calico',
      tagline: 'Gold Bell',
      emoteName: 'Golden Bell Twirl',
      emoteAction: 'Joyful ribbon twirl ringing its shiny collar bell',
      unlockMetric: 'wins',
      unlockTarget: 3,
      unlockLabel: 'Win 3 matches',
    },
  ],
};

export const ALL_SKINS: readonly SkinDefinition[] = [
  ...CHARACTER_SKINS.player,
  ...CHARACTER_SKINS.bot1,
  ...CHARACTER_SKINS.bot2,
  ...CHARACTER_SKINS.bot3,
];

export function isValidSkinForCharacter(characterId: CharacterId, skinId: unknown): skinId is SkinId {
  if (typeof skinId !== 'string') return false;
  return CHARACTER_SKINS[characterId].some((skin) => skin.id === skinId);
}

export function getSkinDef(characterId: CharacterId, skinId: SkinId): SkinDefinition {
  const list = CHARACTER_SKINS[characterId] ?? CHARACTER_SKINS.player;
  return list.find((s) => s.id === skinId) ?? list[0];
}

export function pickBotSkin(characterId: CharacterId, avoidSkinId?: SkinId): SkinId {
  const list = CHARACTER_SKINS[characterId];
  const pool = avoidSkinId ? list.filter((s) => s.id !== avoidSkinId) : [...list];
  const chosen = pool[Math.floor(Math.random() * pool.length)] ?? list[0];
  return chosen.id;
}

export interface MatchHistoryEntry {
  id: string;
  playedAt: number;
  mode: PlayMode;
  mapId: MapId;
  characterId: CharacterId;
  skinId: SkinId;
  won: boolean;
  isDraw: boolean;
  rank: number;
  survivalTime: number;
  bumpsLanded: number;
  powersUsed: number;
}

export interface PlayerProgress {
  matchesPlayed: number;
  wins: number;
  totalBumps: number;
  powersUsed: number;
  selectedCharacterId: CharacterId;
  selectedSkins: Record<CharacterId, SkinId>;
  characterMatches: Record<CharacterId, number>;
  matchHistory: MatchHistoryEntry[];
}

const STORAGE_KEY = 'bumper_island_progress_v1';
const MAX_MATCH_HISTORY = 25;

function isCharacterId(value: unknown): value is CharacterId {
  return value === 'player' || value === 'bot1' || value === 'bot2' || value === 'bot3';
}

function isMapId(value: unknown): value is MapId {
  return value === 'beach' || value === 'glacier' || value === 'volcanic' || value === 'jungle';
}

export function createDefaultProgress(): PlayerProgress {
  return {
    matchesPlayed: 0,
    wins: 0,
    totalBumps: 0,
    powersUsed: 0,
    selectedCharacterId: 'player',
    selectedSkins: {
      player: 'default',
      bot1: 'default',
      bot2: 'default',
      bot3: 'default',
    },
    characterMatches: {
      player: 0,
      bot1: 0,
      bot2: 0,
      bot3: 0,
    },
    matchHistory: [],
  };
}

export function loadProgress(): PlayerProgress {
  const fallback = createDefaultProgress();
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<PlayerProgress>;
    const charId: CharacterId = isCharacterId(parsed.selectedCharacterId)
      ? parsed.selectedCharacterId
      : 'player';

    const rawSkins = parsed.selectedSkins ?? ({} as Partial<Record<CharacterId, SkinId>>);
    const rawCharMatches =
      parsed.characterMatches ?? ({} as Partial<Record<CharacterId, number>>);

    const parsedHistory: MatchHistoryEntry[] = Array.isArray(parsed.matchHistory)
      ? parsed.matchHistory
          .filter((entry): entry is MatchHistoryEntry => Boolean(entry && typeof entry === 'object'))
          .slice(0, MAX_MATCH_HISTORY)
          .map((entry, index) => {
            const cId: CharacterId = isCharacterId(entry.characterId) ? entry.characterId : 'player';
            const sId: SkinId = isValidSkinForCharacter(cId, entry.skinId) ? entry.skinId : 'default';
            return {
              id: typeof entry.id === 'string' && entry.id.length > 0 ? entry.id : `match_${index}`,
              playedAt: Math.max(0, Number(entry.playedAt) || 0),
              mode: entry.mode === 'multiplayer' ? 'multiplayer' : 'single',
              mapId: isMapId(entry.mapId) ? entry.mapId : 'beach',
              characterId: cId,
              skinId: sId,
              won: Boolean(entry.won),
              isDraw: Boolean(entry.isDraw),
              rank: Math.max(1, Math.min(4, Number(entry.rank) || (entry.won ? 1 : 2))),
              survivalTime: Math.max(0, Number(entry.survivalTime) || 0),
              bumpsLanded: Math.max(0, Number(entry.bumpsLanded) || 0),
              powersUsed: Math.max(0, Number(entry.powersUsed) || 0),
            };
          })
      : [];

    const nextProgress: PlayerProgress = {
      matchesPlayed: Math.max(0, Number(parsed.matchesPlayed) || 0),
      wins: Math.max(0, Number(parsed.wins) || 0),
      totalBumps: Math.max(0, Number(parsed.totalBumps) || 0),
      powersUsed: Math.max(0, Number(parsed.powersUsed) || 0),
      selectedCharacterId: charId,
      selectedSkins: {
        player: isValidSkinForCharacter('player', rawSkins.player) ? rawSkins.player : 'default',
        bot1: isValidSkinForCharacter('bot1', rawSkins.bot1) ? rawSkins.bot1 : 'default',
        bot2: isValidSkinForCharacter('bot2', rawSkins.bot2) ? rawSkins.bot2 : 'default',
        bot3: isValidSkinForCharacter('bot3', rawSkins.bot3) ? rawSkins.bot3 : 'default',
      },
      characterMatches: {
        player: Math.max(0, Number(rawCharMatches.player) || 0),
        bot1: Math.max(0, Number(rawCharMatches.bot1) || 0),
        bot2: Math.max(0, Number(rawCharMatches.bot2) || 0),
        bot3: Math.max(0, Number(rawCharMatches.bot3) || 0),
      },
      matchHistory: parsedHistory,
    };

    // Ensure selected skins are actually unlocked
    (['player', 'bot1', 'bot2', 'bot3'] as const).forEach((cid) => {
      const def = getSkinDef(cid, nextProgress.selectedSkins[cid]);
      if (!isSkinUnlocked(def, nextProgress)) {
        nextProgress.selectedSkins[cid] = 'default';
      }
    });

    return nextProgress;
  } catch {
    return fallback;
  }
}

export function saveProgress(progress: PlayerProgress): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota or sandbox restriction errors
  }
}

export function getMetricValue(metric: UnlockMetric, progress: PlayerProgress): number {
  switch (metric) {
    case 'free':
      return 1;
    case 'matches':
      return progress.matchesPlayed;
    case 'bumps':
      return progress.totalBumps;
    case 'powers':
      return progress.powersUsed;
    case 'wins':
      return progress.wins;
  }
}

export function isSkinUnlocked(skin: SkinDefinition, progress: PlayerProgress): boolean {
  if (skin.unlockMetric === 'free') return true;
  return getMetricValue(skin.unlockMetric, progress) >= skin.unlockTarget;
}

export function getSkinUnlockStatus(
  skin: SkinDefinition,
  progress: PlayerProgress
): { unlocked: boolean; current: number; target: number; progressText: string } {
  const unlocked = isSkinUnlocked(skin, progress);
  if (skin.unlockMetric === 'free') {
    return { unlocked: true, current: 1, target: 1, progressText: 'Starter' };
  }
  const current = Math.min(skin.unlockTarget, getMetricValue(skin.unlockMetric, progress));
  return {
    unlocked,
    current,
    target: skin.unlockTarget,
    progressText: unlocked ? 'Unlocked' : `${skin.unlockLabel} (${current}/${skin.unlockTarget})`,
  };
}

export function countUnlockedSkins(progress: PlayerProgress): number {
  return ALL_SKINS.filter((s) => isSkinUnlocked(s, progress)).length;
}

export function getMostUsedCharacter(
  progress: PlayerProgress
): { characterId: CharacterId; games: number } | null {
  const order: CharacterId[] = ['player', 'bot1', 'bot2', 'bot3'];
  let bestId: CharacterId | null = null;
  let bestCount = 0;

  for (const cid of order) {
    const count = progress.characterMatches?.[cid] ?? 0;
    if (count > bestCount) {
      bestCount = count;
      bestId = cid;
    }
  }

  if (bestId) {
    return { characterId: bestId, games: bestCount };
  }

  // Fallback for players who already had matches recorded before characterMatches was introduced
  if (progress.matchesPlayed > 0) {
    return { characterId: progress.selectedCharacterId, games: progress.matchesPlayed };
  }

  return null;
}

export function recordMatchResult(
  prev: PlayerProgress,
  result: {
    won: boolean;
    bumps: number;
    powersUsed: number;
    characterId?: CharacterId;
    skinId?: SkinId;
    mode?: PlayMode;
    mapId?: MapId;
    rank?: number;
    survivalTime?: number;
    isDraw?: boolean;
  }
): { nextProgress: PlayerProgress; newlyUnlocked: SkinDefinition[] } {
  const charId = result.characterId ?? prev.selectedCharacterId;
  const skinId =
    result.skinId && isValidSkinForCharacter(charId, result.skinId)
      ? result.skinId
      : (prev.selectedSkins[charId] ?? 'default');

  const newEntry: MatchHistoryEntry = {
    id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    playedAt: Date.now(),
    mode: result.mode ?? 'single',
    mapId: result.mapId ?? 'beach',
    characterId: charId,
    skinId,
    won: result.won,
    isDraw: Boolean(result.isDraw),
    rank: Math.max(1, Math.min(4, result.rank ?? (result.won ? 1 : 2))),
    survivalTime: Math.max(0, result.survivalTime ?? 0),
    bumpsLanded: Math.max(0, result.bumps),
    powersUsed: Math.max(0, result.powersUsed),
  };

  const nextCharMatches: Record<CharacterId, number> = {
    player: prev.characterMatches?.player ?? 0,
    bot1: prev.characterMatches?.bot1 ?? 0,
    bot2: prev.characterMatches?.bot2 ?? 0,
    bot3: prev.characterMatches?.bot3 ?? 0,
  };
  nextCharMatches[charId] = (nextCharMatches[charId] ?? 0) + 1;

  const nextProgress: PlayerProgress = {
    ...prev,
    matchesPlayed: prev.matchesPlayed + 1,
    wins: prev.wins + (result.won ? 1 : 0),
    totalBumps: prev.totalBumps + Math.max(0, result.bumps),
    powersUsed: prev.powersUsed + Math.max(0, result.powersUsed),
    selectedSkins: { ...prev.selectedSkins },
    characterMatches: nextCharMatches,
    matchHistory: [newEntry, ...(prev.matchHistory ?? [])].slice(0, MAX_MATCH_HISTORY),
  };

  const newlyUnlocked = ALL_SKINS.filter(
    (skin) => !isSkinUnlocked(skin, prev) && isSkinUnlocked(skin, nextProgress)
  );

  saveProgress(nextProgress);
  return { nextProgress, newlyUnlocked };
}
