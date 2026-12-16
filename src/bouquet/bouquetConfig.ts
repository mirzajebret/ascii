export type GrowthStage = 'stems' | 'buds' | 'blooming' | 'bloomed';

export interface LilyColorPalette {
  throat: string;
  body: string;
  tip: string;
  spot: string;
  anther: string;
  filament: string;
  budTint: string;
}

export interface LilyFlowerSpec {
  id: string;
  name: string;
  headPos: [number, number, number];
  stemBase: [number, number, number];
  stemMidOffset: [number, number, number];
  aimDir: [number, number, number];
  roll: number;
  scale: number;
  bloomDelay: number;
  bloomDuration: number;
  stemOrder: number;
  petalCurl: number;
  petalRuffle: number;
  colors: LilyColorPalette;
}

export interface LeafSpec {
  id: string;
  stemIndex: number;
  tAlongStem: number;
  azimuth: number;
  pitch: number;
  length: number;
  width: number;
  droop: number;
  colorHex: string;
  growDelay: number;
}

export interface FlowerAnimationState {
  stemGrowth: number;
  budScale: number;
  bloomOpen: number;
  stamenSpread: number;
}

export interface ButterflySpec {
  id: string;
  name: string;
  orbitRadius: number;
  orbitCenterY: number;
  orbitSpeed: number;
  orbitPhase: number;
  verticalAmp: number;
  tiltX: number;
  tiltZ: number;
  scale: number;
  flapSpeed: number;
  appearDelay: number;
  colors: {
    primary: string;
    secondary: string;
    rim: string;
    vein: string;
    body: string;
  };
}

export interface BouquetGrowthState {
  progress: number;
  stage: GrowthStage;
  stageLabel: string;
  flowers: FlowerAnimationState[];
  leaves: number[];
  butterflies: number[];
}

export const BOUQUET_DURATION_SECONDS = 12.5;

export const LILY_SPECS: LilyFlowerSpec[] = [
  {
    id: 'baby-blue-hero',
    name: 'Baby Blue Ice Hero',
    headPos: [0.05, -0.58, 1.18],
    stemBase: [-0.34, -2.85, 0.2],
    stemMidOffset: [-0.12, -1.75, 0.72],
    aimDir: [0.04, 0.16, 0.99],
    roll: 0.2,
    scale: 1.02,
    bloomDelay: 0.44,
    bloomDuration: 0.34,
    stemOrder: 0.0,
    petalCurl: 0.95,
    petalRuffle: 0.08,
    colors: {
      throat: '#2658a8',
      body: '#8ecbff',
      tip: '#f2f9ff',
      spot: '#14326e',
      anther: '#d8e8ff',
      filament: '#d6ecff',
      budTint: '#6e9cb8',
    },
  },
  {
    id: 'white-azure-hero',
    name: 'Snow White Azure Hero',
    headPos: [1.08, 0.28, 0.94],
    stemBase: [0.42, -2.85, 0.16],
    stemMidOffset: [0.58, -1.45, 0.56],
    aimDir: [0.34, 0.09, 0.94],
    roll: -0.22,
    scale: 1.04,
    bloomDelay: 0.48,
    bloomDuration: 0.34,
    stemOrder: 0.02,
    petalCurl: 1.0,
    petalRuffle: 0.09,
    colors: {
      throat: '#2264c4',
      body: '#eaf4ff',
      tip: '#ffffff',
      spot: '#153d88',
      anther: '#5ca8ff',
      filament: '#dceeff',
      budTint: '#7da8c4',
    },
  },
  {
    id: 'indigo-hero',
    name: 'Indigo Mist Hero',
    headPos: [-1.08, 0.22, 0.98],
    stemBase: [-0.46, -2.85, 0.18],
    stemMidOffset: [-0.62, -1.45, 0.6],
    aimDir: [-0.34, 0.09, 0.94],
    roll: 0.3,
    scale: 1.02,
    bloomDelay: 0.47,
    bloomDuration: 0.34,
    stemOrder: 0.02,
    petalCurl: 0.96,
    petalRuffle: 0.09,
    colors: {
      throat: '#1a1f6e',
      body: '#4d64db',
      tip: '#b8dcff',
      spot: '#0e1142',
      anther: '#92c5ff',
      filament: '#b8ceff',
      budTint: '#4c5b94',
    },
  },
  {
    id: 'navy-hero',
    name: 'Deep Navy Ice Hero',
    headPos: [-0.04, 1.48, 0.88],
    stemBase: [-0.08, -2.85, -0.02],
    stemMidOffset: [-0.14, -0.7, 0.42],
    aimDir: [-0.03, 0.22, 0.97],
    roll: -0.1,
    scale: 0.98,
    bloomDelay: 0.5,
    bloomDuration: 0.34,
    stemOrder: 0.04,
    petalCurl: 0.96,
    petalRuffle: 0.08,
    colors: {
      throat: '#0d2252',
      body: '#2656a8',
      tip: '#9ad0ff',
      spot: '#061130',
      anther: '#7ec2ff',
      filament: '#9ec2f5',
      budTint: '#3b547d',
    },
  },
  {
    id: 'sky-white-lower',
    name: 'Sky Cloud Lower',
    headPos: [-1.36, -0.72, 0.34],
    stemBase: [-0.72, -2.85, -0.1],
    stemMidOffset: [-0.9, -1.9, 0.14],
    aimDir: [-0.56, -0.04, 0.83],
    roll: 0.42,
    scale: 0.84,
    bloomDelay: 0.55,
    bloomDuration: 0.32,
    stemOrder: 0.06,
    petalCurl: 0.9,
    petalRuffle: 0.06,
    colors: {
      throat: '#246eb8',
      body: '#7ec2f8',
      tip: '#f7fbff',
      spot: '#134178',
      anther: '#b4dcff',
      filament: '#d4ebff',
      budTint: '#6c98b4',
    },
  },
  {
    id: 'periwinkle-left',
    name: 'Indigo Periwinkle Left',
    headPos: [-1.42, 0.96, 0.14],
    stemBase: [-0.58, -2.85, -0.22],
    stemMidOffset: [-0.95, -0.95, -0.05],
    aimDir: [-0.6, 0.18, 0.78],
    roll: -0.35,
    scale: 0.84,
    bloomDelay: 0.58,
    bloomDuration: 0.32,
    stemOrder: 0.07,
    petalCurl: 0.88,
    petalRuffle: 0.07,
    colors: {
      throat: '#252078',
      body: '#5e74e6',
      tip: '#cde6ff',
      spot: '#14104c',
      anther: '#a6d0ff',
      filament: '#c4d4ff',
      budTint: '#54629c',
    },
  },
  {
    id: 'white-cobalt-topleft',
    name: 'Frost White Cobalt Crown',
    headPos: [-1.02, 2.02, -0.2],
    stemBase: [-0.28, -2.85, -0.3],
    stemMidOffset: [-0.7, -0.25, -0.22],
    aimDir: [-0.42, 0.38, 0.82],
    roll: 0.25,
    scale: 0.82,
    bloomDelay: 0.61,
    bloomDuration: 0.32,
    stemOrder: 0.09,
    petalCurl: 0.88,
    petalRuffle: 0.07,
    colors: {
      throat: '#1e469e',
      body: '#e4f0ff',
      tip: '#ffffff',
      spot: '#112868',
      anther: '#6bb2ff',
      filament: '#d8e8ff',
      budTint: '#789eb8',
    },
  },
  {
    id: 'royal-white-apex',
    name: 'Royal Azure Apex',
    headPos: [0.1, 2.52, -0.24],
    stemBase: [0.06, -2.85, -0.35],
    stemMidOffset: [0.08, 0.1, -0.3],
    aimDir: [0.04, 0.52, 0.85],
    roll: -0.15,
    scale: 0.78,
    bloomDelay: 0.64,
    bloomDuration: 0.32,
    stemOrder: 0.1,
    petalCurl: 0.85,
    petalRuffle: 0.07,
    colors: {
      throat: '#16327a',
      body: '#4a8ef2',
      tip: '#eef6ff',
      spot: '#0b1c4e',
      anther: '#9fd2ff',
      filament: '#cfe4ff',
      budTint: '#5e86ad',
    },
  },
  {
    id: 'white-sky-topright',
    name: 'Glacial White Sky Upper',
    headPos: [1.08, 1.98, -0.18],
    stemBase: [0.3, -2.85, -0.28],
    stemMidOffset: [0.72, -0.22, -0.2],
    aimDir: [0.44, 0.36, 0.82],
    roll: 0.12,
    scale: 0.8,
    bloomDelay: 0.61,
    bloomDuration: 0.32,
    stemOrder: 0.09,
    petalCurl: 0.88,
    petalRuffle: 0.06,
    colors: {
      throat: '#3b82d6',
      body: '#edf6ff',
      tip: '#ffffff',
      spot: '#1f4f96',
      anther: '#7ec4ff',
      filament: '#e0f0ff',
      budTint: '#84adc2',
    },
  },
  {
    id: 'midnight-indigo-right',
    name: 'Midnight Indigo Right',
    headPos: [1.44, 0.96, 0.08],
    stemBase: [0.6, -2.85, -0.2],
    stemMidOffset: [0.96, -0.95, -0.05],
    aimDir: [0.6, 0.14, 0.79],
    roll: 0.35,
    scale: 0.84,
    bloomDelay: 0.57,
    bloomDuration: 0.32,
    stemOrder: 0.07,
    petalCurl: 0.92,
    petalRuffle: 0.08,
    colors: {
      throat: '#15185c',
      body: '#394ec4',
      tip: '#a8d4ff',
      spot: '#0a0c38',
      anther: '#8ac2ff',
      filament: '#a8beff',
      budTint: '#48548a',
    },
  },
  {
    id: 'navy-azure-lowerright',
    name: 'Navy Sapphire Lower',
    headPos: [1.28, -0.78, 0.14],
    stemBase: [0.74, -2.85, -0.1],
    stemMidOffset: [0.92, -1.9, 0.02],
    aimDir: [0.56, -0.08, 0.82],
    roll: -0.45,
    scale: 0.8,
    bloomDelay: 0.54,
    bloomDuration: 0.32,
    stemOrder: 0.06,
    petalCurl: 0.9,
    petalRuffle: 0.07,
    colors: {
      throat: '#0a1a44',
      body: '#224d9c',
      tip: '#8ac4fa',
      spot: '#050c26',
      anther: '#74b8ff',
      filament: '#94b8ed',
      budTint: '#384e76',
    },
  },
];

// Crisp crisscrossed green lily leaves framing the lower bouquet & stem cluster
export const LEAF_SPECS: LeafSpec[] = [
  { id: 'leaf-01', stemIndex: 0, tAlongStem: 0.14, azimuth: -2.4, pitch: 0.52, length: 1.5, width: 0.2, droop: 0.24, colorHex: '#4ec444', growDelay: 0.12 },
  { id: 'leaf-02', stemIndex: 0, tAlongStem: 0.28, azimuth: 0.7, pitch: 0.44, length: 1.55, width: 0.21, droop: 0.26, colorHex: '#68de54', growDelay: 0.14 },
  { id: 'leaf-03', stemIndex: 1, tAlongStem: 0.14, azimuth: 0.25, pitch: 0.48, length: 1.55, width: 0.21, droop: 0.22, colorHex: '#46ba3c', growDelay: 0.13 },
  { id: 'leaf-04', stemIndex: 1, tAlongStem: 0.28, azimuth: -0.95, pitch: 0.54, length: 1.4, width: 0.19, droop: 0.2, colorHex: '#7ce85e', growDelay: 0.16 },
  { id: 'leaf-05', stemIndex: 2, tAlongStem: 0.15, azimuth: 2.8, pitch: 0.48, length: 1.5, width: 0.2, droop: 0.24, colorHex: '#52cc46', growDelay: 0.13 },
  { id: 'leaf-06', stemIndex: 2, tAlongStem: 0.3, azimuth: 1.8, pitch: 0.5, length: 1.38, width: 0.19, droop: 0.22, colorHex: '#82ed62', growDelay: 0.17 },
  { id: 'leaf-07', stemIndex: 4, tAlongStem: 0.2, azimuth: 2.9, pitch: 0.42, length: 1.45, width: 0.2, droop: 0.28, colorHex: '#3ba634', growDelay: 0.15 },
  { id: 'leaf-08', stemIndex: 4, tAlongStem: 0.36, azimuth: -2.5, pitch: 0.54, length: 1.28, width: 0.18, droop: 0.2, colorHex: '#6cd952', growDelay: 0.18 },
  { id: 'leaf-09', stemIndex: 10, tAlongStem: 0.2, azimuth: -0.3, pitch: 0.42, length: 1.48, width: 0.2, droop: 0.26, colorHex: '#3fa838', growDelay: 0.15 },
  { id: 'leaf-10', stemIndex: 10, tAlongStem: 0.38, azimuth: 0.5, pitch: 0.52, length: 1.32, width: 0.18, droop: 0.22, colorHex: '#73df56', growDelay: 0.19 },
  { id: 'leaf-11', stemIndex: 3, tAlongStem: 0.24, azimuth: -1.4, pitch: 0.58, length: 1.3, width: 0.19, droop: 0.2, colorHex: '#5ad14a', growDelay: 0.16 },
  { id: 'leaf-12', stemIndex: 3, tAlongStem: 0.46, azimuth: 1.2, pitch: 0.6, length: 1.2, width: 0.17, droop: 0.18, colorHex: '#7ceb60', growDelay: 0.2 },
  { id: 'leaf-13', stemIndex: 5, tAlongStem: 0.32, azimuth: 2.2, pitch: 0.52, length: 1.25, width: 0.18, droop: 0.22, colorHex: '#4ab840', growDelay: 0.18 },
  { id: 'leaf-14', stemIndex: 9, tAlongStem: 0.34, azimuth: -0.6, pitch: 0.54, length: 1.25, width: 0.18, droop: 0.22, colorHex: '#4ab840', growDelay: 0.18 },
  { id: 'leaf-15', stemIndex: 6, tAlongStem: 0.42, azimuth: 2.6, pitch: 0.56, length: 1.15, width: 0.17, droop: 0.2, colorHex: '#5ece4e', growDelay: 0.21 },
  { id: 'leaf-16', stemIndex: 8, tAlongStem: 0.42, azimuth: 0.4, pitch: 0.56, length: 1.15, width: 0.17, droop: 0.2, colorHex: '#5ece4e', growDelay: 0.21 },
  { id: 'leaf-17', stemIndex: 3, tAlongStem: 0.62, azimuth: -0.9, pitch: 0.65, length: 1.05, width: 0.2, droop: 0.18, colorHex: '#6ce058', growDelay: 0.24 },
  { id: 'leaf-18', stemIndex: 3, tAlongStem: 0.64, azimuth: 0.95, pitch: 0.65, length: 1.05, width: 0.2, droop: 0.18, colorHex: '#55c946', growDelay: 0.24 },
];

// Three small butterflies (red, pink, black) circling gently around the blooming lilies
export const BUTTERFLY_SPECS: ButterflySpec[] = [
  {
    id: 'red-butterfly',
    name: 'Scarlet Butterfly',
    orbitRadius: 2.18,
    orbitCenterY: 0.95,
    orbitSpeed: 0.56,
    orbitPhase: 0.4,
    verticalAmp: 0.48,
    tiltX: 0.22,
    tiltZ: -0.18,
    scale: 0.36,
    flapSpeed: 11.5,
    appearDelay: 0.22,
    colors: {
      primary: '#cf1528',
      secondary: '#f53b4c',
      rim: '#ff9ea8',
      vein: '#42060c',
      body: '#261416',
    },
  },
  {
    id: 'pink-butterfly',
    name: 'Sakura Pink Butterfly',
    orbitRadius: 2.32,
    orbitCenterY: 0.12,
    orbitSpeed: 0.48,
    orbitPhase: 2.55,
    verticalAmp: 0.42,
    tiltX: -0.2,
    tiltZ: 0.24,
    scale: 0.34,
    flapSpeed: 12.8,
    appearDelay: 0.28,
    colors: {
      primary: '#de408c',
      secondary: '#ff7ec0',
      rim: '#ffd8ee',
      vein: '#591034',
      body: '#2a1622',
    },
  },
  {
    id: 'black-butterfly',
    name: 'Obsidian Swallowtail Butterfly',
    orbitRadius: 2.02,
    orbitCenterY: 1.68,
    orbitSpeed: -0.52,
    orbitPhase: 4.5,
    verticalAmp: 0.44,
    tiltX: 0.16,
    tiltZ: 0.2,
    scale: 0.35,
    flapSpeed: 10.8,
    appearDelay: 0.34,
    colors: {
      primary: '#1b1f2c',
      secondary: '#2f364a',
      rim: '#b8c8e8',
      vein: '#6a799c',
      body: '#161922',
    },
  },
];

export function clamp01(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

export function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutSine(t: number): number {
  const c = clamp01(t);
  return (1 - Math.cos(Math.PI * c)) / 2;
}

export function getStageFromProgress(progress: number): {
  stage: GrowthStage;
  stageLabel: string;
} {
  const p = clamp01(progress);
  if (p < 0.26) {
    return { stage: 'stems', stageLabel: 'Growing Stems' };
  }
  if (p < 0.44) {
    return { stage: 'buds', stageLabel: 'Forming Buds' };
  }
  if (p < 0.94) {
    return { stage: 'blooming', stageLabel: 'Blooming Lilies' };
  }
  return { stage: 'bloomed', stageLabel: 'Full Bloom' };
}

export function computeGrowthState(rawProgress: number): BouquetGrowthState {
  const progress = clamp01(rawProgress);
  const { stage, stageLabel } = getStageFromProgress(progress);

  const flowers: FlowerAnimationState[] = LILY_SPECS.map((spec) => {
    // Stems grow from 0.0 -> ~0.27 + stemOrder
    const stemStart = spec.stemOrder * 0.5;
    const stemEnd = 0.24 + spec.stemOrder * 0.7;
    const stemGrowth = easeInOutSine(clamp01((progress - stemStart) / (stemEnd - stemStart)));

    // Buds stay nascent until stem finishes rising, then swell cleanly (0.24 -> 0.44)
    const budStart = Math.max(0.22, stemEnd - 0.01);
    const budEnd = budStart + 0.16;
    const budScale = easeOutCubic(clamp01((progress - budStart) / (budEnd - budStart)));

    // Petals open sequentially in staggered organic waves (0.44 -> 0.96)
    const rawBloom = clamp01((progress - spec.bloomDelay) / spec.bloomDuration);
    const bloomOpen = easeOutCubic(rawBloom);

    // Stamens unfurl slightly after petals begin parting
    const stamenSpread = easeOutCubic(clamp01((rawBloom - 0.16) / 0.84));

    return {
      stemGrowth,
      budScale,
      bloomOpen,
      stamenSpread,
    };
  });

  const leaves = LEAF_SPECS.map((leaf) =>
    easeOutCubic(clamp01((progress - leaf.growDelay) / 0.2)),
  );

  const butterflies = BUTTERFLY_SPECS.map((b) =>
    easeOutCubic(clamp01((progress - b.appearDelay) / 0.28)),
  );

  return {
    progress,
    stage,
    stageLabel,
    flowers,
    leaves,
    butterflies,
  };
}
