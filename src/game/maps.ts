import type { MapId, MapProp, PropKind } from './types.ts';
import { TILE_SIZE } from './types.ts';

export interface MapTheme {
  id: MapId;
  name: string;
  shortName: string;
  trait: string;
  description: string;
  friction: number;
  steerScale: number;
  oceanColors: [string, string, string];
  waveColor: string;
  outerTileColors: [string, string];
  innerTileColors: [string, string];
  cliffColor: string;
  warningCliffColor: string;
  foamColor: string;
  speckColors: [string, string];
  warningTileColors: [string, string];
  splashColor: string;
  propNames: {
    rock: string;
    tree: string;
    bush: string;
  };
  propPalette: {
    rockHighlight: string;
    rockMid: string;
    rockShadow: string;
    rockAccent: string;
    trunkColor: string;
    trunkDark: string;
    canopyHighlight: string;
    canopyMid: string;
    canopyDark: string;
    bushHighlight: string;
    bushMid: string;
    bushDark: string;
    bushAccent: string;
  };
}

export const MAP_THEMES: Record<MapId, MapTheme> = {
  beach: {
    id: 'beach',
    name: 'Tropical Beach',
    shortName: 'Beach',
    trait: 'Balanced',
    description: 'Golden sands, coral boulders, palm shade, and hibiscus ferns.',
    friction: 0.86,
    steerScale: 1.0,
    oceanColors: ['#0c7ec4', '#075c96', '#043c69'],
    waveColor: 'rgba(176, 236, 255, 0.16)',
    outerTileColors: ['#eed690', '#e2c577'],
    innerTileColors: ['#74c657', '#64b647'],
    cliffColor: '#946e38',
    warningCliffColor: '#8c3124',
    foamColor: 'rgba(186, 242, 255, 0.34)',
    speckColors: ['rgba(148, 112, 52, 0.22)', 'rgba(42, 108, 30, 0.22)'],
    warningTileColors: ['#ef5350', '#ff9800'],
    splashColor: '#80d8ff',
    propNames: {
      rock: 'Coral Boulder',
      tree: 'Palm Tree',
      bush: 'Tropical Fern',
    },
    propPalette: {
      rockHighlight: '#e2e8f0',
      rockMid: '#94a3b8',
      rockShadow: '#475569',
      rockAccent: '#fb7185',
      trunkColor: '#a16207',
      trunkDark: '#713f12',
      canopyHighlight: '#86efac',
      canopyMid: '#22c55e',
      canopyDark: '#15803d',
      bushHighlight: '#bef264',
      bushMid: '#4ade80',
      bushDark: '#15803d',
      bushAccent: '#f43f5e',
    },
  },
  glacier: {
    id: 'glacier',
    name: 'Frozen Glacier',
    shortName: 'Glacier',
    trait: 'Slick Ice Slide',
    description: 'Low-friction glacier ice—glide, drift, and send rivals skidding off the edge.',
    friction: 0.958,
    steerScale: 0.44,
    oceanColors: ['#0b4f82', '#07355c', '#031d38'],
    waveColor: 'rgba(224, 242, 254, 0.18)',
    outerTileColors: ['#bae6fd', '#93c5fd'],
    innerTileColors: ['#f0f9ff', '#dbeafe'],
    cliffColor: '#1d4ed8',
    warningCliffColor: '#0284c7',
    foamColor: 'rgba(224, 247, 255, 0.45)',
    speckColors: ['rgba(14, 116, 144, 0.18)', 'rgba(56, 189, 248, 0.22)'],
    warningTileColors: ['#38bdf8', '#f43f5e'],
    splashColor: '#e0f2fe',
    propNames: {
      rock: 'Ice Crystal',
      tree: 'Frost Pine',
      bush: 'Snow Bush',
    },
    propPalette: {
      rockHighlight: '#ffffff',
      rockMid: '#7dd3fc',
      rockShadow: '#0284c7',
      rockAccent: '#e0f2fe',
      trunkColor: '#78350f',
      trunkDark: '#451a03',
      canopyHighlight: '#e0f2fe',
      canopyMid: '#38bdf8',
      canopyDark: '#0369a1',
      bushHighlight: '#ffffff',
      bushMid: '#bae6fd',
      bushDark: '#0ea5e9',
      bushAccent: '#67e8f9',
    },
  },
  volcanic: {
    id: 'volcanic',
    name: 'Volcanic Caldera',
    shortName: 'Volcanic',
    trait: 'Magma Sea',
    description: 'Scorched basalt plateau above molten lava with obsidian & ash cover.',
    friction: 0.86,
    steerScale: 1.0,
    oceanColors: ['#9a1f0c', '#691207', '#380703'],
    waveColor: 'rgba(253, 186, 116, 0.22)',
    outerTileColors: ['#57534e', '#44403c'],
    innerTileColors: ['#78716c', '#57534e'],
    cliffColor: '#991b1b',
    warningCliffColor: '#ea580c',
    foamColor: 'rgba(251, 146, 60, 0.42)',
    speckColors: ['rgba(249, 115, 22, 0.28)', 'rgba(251, 191, 36, 0.24)'],
    warningTileColors: ['#f97316', '#dc2626'],
    splashColor: '#fb923c',
    propNames: {
      rock: 'Obsidian Rock',
      tree: 'Ember Tree',
      bush: 'Ash Scrub',
    },
    propPalette: {
      rockHighlight: '#78716c',
      rockMid: '#292524',
      rockShadow: '#0c0a09',
      rockAccent: '#f97316',
      trunkColor: '#44403c',
      trunkDark: '#1c1917',
      canopyHighlight: '#fdba74',
      canopyMid: '#ea580c',
      canopyDark: '#9a3412',
      bushHighlight: '#fca5a5',
      bushMid: '#7f1d1d',
      bushDark: '#292524',
      bushAccent: '#fb923c',
    },
  },
  jungle: {
    id: 'jungle',
    name: 'Bamboo Jungle',
    shortName: 'Jungle',
    trait: 'Dense Cover',
    description: 'Ancient jade ruins, giant bamboo canopies, and deep ambush thickets.',
    friction: 0.855,
    steerScale: 1.0,
    oceanColors: ['#065f46', '#044232', '#02261c'],
    waveColor: 'rgba(110, 231, 183, 0.16)',
    outerTileColors: ['#a8a29e', '#94a3b8'],
    innerTileColors: ['#65a30d', '#4d7c0f'],
    cliffColor: '#365314',
    warningCliffColor: '#b91c1c',
    foamColor: 'rgba(167, 243, 208, 0.34)',
    speckColors: ['rgba(63, 98, 18, 0.26)', 'rgba(163, 230, 53, 0.22)'],
    warningTileColors: ['#f59e0b', '#ef4444'],
    splashColor: '#6ee7b7',
    propNames: {
      rock: 'Jade Ruin',
      tree: 'Bamboo Cluster',
      bush: 'Jungle Thicket',
    },
    propPalette: {
      rockHighlight: '#d6d3d1',
      rockMid: '#78716c',
      rockShadow: '#44403c',
      rockAccent: '#84cc16',
      trunkColor: '#84cc16',
      trunkDark: '#3f6212',
      canopyHighlight: '#bef264',
      canopyMid: '#16a34a',
      canopyDark: '#14532d',
      bushHighlight: '#86efac',
      bushMid: '#15803d',
      bushDark: '#052e16',
      bushAccent: '#facc15',
    },
  },
};

export const MAP_LIST: readonly MapTheme[] = [
  MAP_THEMES.beach,
  MAP_THEMES.glacier,
  MAP_THEMES.volcanic,
  MAP_THEMES.jungle,
];

interface PropBlueprint {
  r: number;
  c: number;
  kind: PropKind;
  variant: number;
}

const PROP_LAYOUTS: Record<MapId, readonly PropBlueprint[]> = {
  beach: [
    // Coral rocks in mid lanes
    { r: 5, c: 8, kind: 'rock', variant: 0 },
    { r: 12, c: 9, kind: 'rock', variant: 1 },
    { r: 8, c: 4, kind: 'rock', variant: 0 },
    { r: 9, c: 13, kind: 'rock', variant: 1 },
    // Swaying palm trees
    { r: 3, c: 8, kind: 'tree', variant: 0 },
    { r: 14, c: 9, kind: 'tree', variant: 1 },
    { r: 6, c: 12, kind: 'tree', variant: 0 },
    { r: 11, c: 5, kind: 'tree', variant: 1 },
    // Hide-in tropical ferns
    { r: 5, c: 5, kind: 'bush', variant: 0 },
    { r: 5, c: 12, kind: 'bush', variant: 1 },
    { r: 12, c: 5, kind: 'bush', variant: 1 },
    { r: 12, c: 12, kind: 'bush', variant: 0 },
    { r: 7, c: 10, kind: 'bush', variant: 0 },
    { r: 10, c: 7, kind: 'bush', variant: 1 },
  ],
  glacier: [
    // Faceted ice crystal boulders
    { r: 6, c: 6, kind: 'rock', variant: 0 },
    { r: 6, c: 11, kind: 'rock', variant: 1 },
    { r: 11, c: 6, kind: 'rock', variant: 1 },
    { r: 11, c: 11, kind: 'rock', variant: 0 },
    { r: 8, c: 3, kind: 'rock', variant: 0 },
    // Frost pine trees
    { r: 4, c: 9, kind: 'tree', variant: 0 },
    { r: 13, c: 8, kind: 'tree', variant: 1 },
    { r: 9, c: 14, kind: 'tree', variant: 0 },
    { r: 8, c: 13, kind: 'tree', variant: 1 },
    // Snowdrifts & frosted bushes
    { r: 4, c: 5, kind: 'bush', variant: 0 },
    { r: 4, c: 12, kind: 'bush', variant: 1 },
    { r: 13, c: 5, kind: 'bush', variant: 1 },
    { r: 13, c: 12, kind: 'bush', variant: 0 },
    { r: 7, c: 8, kind: 'bush', variant: 0 },
    { r: 10, c: 9, kind: 'bush', variant: 1 },
  ],
  volcanic: [
    // Obsidian magma rocks
    { r: 6, c: 8, kind: 'rock', variant: 0 },
    { r: 11, c: 9, kind: 'rock', variant: 1 },
    { r: 8, c: 6, kind: 'rock', variant: 1 },
    { r: 9, c: 11, kind: 'rock', variant: 0 },
    { r: 4, c: 7, kind: 'rock', variant: 0 },
    // Ember trees
    { r: 3, c: 10, kind: 'tree', variant: 0 },
    { r: 14, c: 7, kind: 'tree', variant: 1 },
    { r: 7, c: 14, kind: 'tree', variant: 0 },
    { r: 10, c: 3, kind: 'tree', variant: 1 },
    // Smoldering ash bushes
    { r: 5, c: 4, kind: 'bush', variant: 0 },
    { r: 5, c: 13, kind: 'bush', variant: 1 },
    { r: 12, c: 4, kind: 'bush', variant: 1 },
    { r: 12, c: 13, kind: 'bush', variant: 0 },
    { r: 7, c: 7, kind: 'bush', variant: 0 },
    { r: 10, c: 10, kind: 'bush', variant: 1 },
  ],
  jungle: [
    // Mossy jade ruins
    { r: 5, c: 7, kind: 'rock', variant: 0 },
    { r: 5, c: 10, kind: 'rock', variant: 1 },
    { r: 12, c: 7, kind: 'rock', variant: 1 },
    { r: 12, c: 10, kind: 'rock', variant: 0 },
    // Giant bamboo clusters
    { r: 4, c: 5, kind: 'tree', variant: 0 },
    { r: 4, c: 12, kind: 'tree', variant: 1 },
    { r: 13, c: 5, kind: 'tree', variant: 1 },
    { r: 13, c: 12, kind: 'tree', variant: 0 },
    { r: 8, c: 4, kind: 'tree', variant: 0 },
    { r: 9, c: 13, kind: 'tree', variant: 1 },
    // Dense jungle ambush thickets
    { r: 7, c: 6, kind: 'bush', variant: 0 },
    { r: 6, c: 11, kind: 'bush', variant: 1 },
    { r: 11, c: 6, kind: 'bush', variant: 1 },
    { r: 10, c: 11, kind: 'bush', variant: 0 },
    { r: 6, c: 8, kind: 'bush', variant: 0 },
    { r: 11, c: 9, kind: 'bush', variant: 1 },
  ],
};

export function isValidMapId(value: unknown): value is MapId {
  return value === 'beach' || value === 'glacier' || value === 'volcanic' || value === 'jungle';
}

export function buildMapProps(mapId: MapId): MapProp[] {
  const blueprint = PROP_LAYOUTS[mapId] ?? PROP_LAYOUTS.beach;
  return blueprint.map((item, idx) => ({
    id: idx + 1,
    kind: item.kind,
    r: item.r,
    c: item.c,
    x: item.c * TILE_SIZE + TILE_SIZE / 2,
    y: item.r * TILE_SIZE + TILE_SIZE / 2,
    radius: item.kind === 'rock' ? 21 : item.kind === 'tree' ? 14 : 28,
    variant: item.variant,
  }));
}
