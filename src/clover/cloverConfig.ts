import {
  clamp01,
  easeInOutSine,
  easeOutCubic,
  type GrowthStage,
} from '../bouquet/bouquetConfig';

export interface CloverColorPalette {
  base: string;
  body: string;
  tip: string;
  chevron: string;
  vein: string;
  fuzz: string;
  stemBase: string;
  stemTip: string;
}

export interface LeafletVariant {
  angleOffset: number;
  pitchTilt: number;
  rollTilt: number;
  scale: number;
  unfoldDelay: number;
  puffiness: number;
}

export interface CloverSpec {
  id: string;
  name: string;
  headPos: [number, number, number];
  stemBase: [number, number, number];
  stemMidOffset: [number, number, number];
  aimDir: [number, number, number];
  roll: number;
  scale: number;
  stemOrder: number;
  unfoldDelay: number;
  unfoldDuration: number;
  colors: CloverColorPalette;
  leaflets: [LeafletVariant, LeafletVariant, LeafletVariant, LeafletVariant];
}

export interface SproutShootSpec {
  id: string;
  base: [number, number, number];
  mid: [number, number, number];
  tip: [number, number, number];
  radius: number;
  colorBase: string;
  colorTip: string;
  growDelay: number;
}

export interface CloverInstanceState {
  stemGrowth: number;
  budScale: number;
  leafletUnfold: [number, number, number, number];
  fluffAmount: number;
}

export interface CloverGrowthState {
  progress: number;
  stage: GrowthStage;
  stageLabel: string;
  clovers: CloverInstanceState[];
  sprouts: number[];
}

export const CLOVER_DURATION_SECONDS = 10.5;

export const CLOVER_SPECS: CloverSpec[] = [
  {
    id: 'emerald-hero-clover',
    name: 'Emerald Velvet Four-Leaf Clover',
    headPos: [-0.88, 0.86, 0.56],
    stemBase: [-0.28, -2.55, 0.14],
    stemMidOffset: [-0.72, -0.78, 0.42],
    aimDir: [-0.16, 0.66, 0.73],
    roll: 0.24,
    scale: 1.24,
    stemOrder: 0.0,
    unfoldDelay: 0.42,
    unfoldDuration: 0.42,
    colors: {
      base: '#196e38',
      body: '#35ba5a',
      tip: '#8df082',
      chevron: '#ccf7c8',
      vein: '#52d672',
      fuzz: '#dfffc7',
      stemBase: '#1b5e2e',
      stemTip: '#64d468',
    },
    leaflets: [
      { angleOffset: 0.0, pitchTilt: 0.08, rollTilt: 0.05, scale: 1.03, unfoldDelay: 0.0, puffiness: 1.05 },
      { angleOffset: Math.PI * 0.5, pitchTilt: -0.05, rollTilt: -0.06, scale: 0.99, unfoldDelay: 0.08, puffiness: 1.0 },
      { angleOffset: Math.PI, pitchTilt: 0.06, rollTilt: 0.07, scale: 1.02, unfoldDelay: 0.15, puffiness: 1.08 },
      { angleOffset: Math.PI * 1.5, pitchTilt: -0.06, rollTilt: -0.04, scale: 0.96, unfoldDelay: 0.22, puffiness: 1.02 },
    ],
  },
  {
    id: 'jade-companion-clover',
    name: 'Spring Jade Four-Leaf Clover',
    headPos: [1.04, 0.12, 0.34],
    stemBase: [0.24, -2.55, -0.08],
    stemMidOffset: [0.68, -1.18, 0.22],
    aimDir: [0.24, 0.60, 0.76],
    roll: -0.32,
    scale: 1.05,
    stemOrder: 0.06,
    unfoldDelay: 0.49,
    unfoldDuration: 0.43,
    colors: {
      base: '#17663e',
      body: '#2eb266',
      tip: '#80ea8a',
      chevron: '#c5f5d2',
      vein: '#4cd07c',
      fuzz: '#e4ffc4',
      stemBase: '#185934',
      stemTip: '#5ccc6e',
    },
    leaflets: [
      { angleOffset: 0.02, pitchTilt: 0.07, rollTilt: -0.05, scale: 1.01, unfoldDelay: 0.0, puffiness: 1.04 },
      { angleOffset: Math.PI * 0.52, pitchTilt: -0.06, rollTilt: 0.06, scale: 0.98, unfoldDelay: 0.09, puffiness: 1.02 },
      { angleOffset: Math.PI * 1.01, pitchTilt: 0.05, rollTilt: -0.04, scale: 1.02, unfoldDelay: 0.17, puffiness: 1.06 },
      { angleOffset: Math.PI * 1.51, pitchTilt: -0.04, rollTilt: 0.05, scale: 0.95, unfoldDelay: 0.24, puffiness: 1.0 },
    ],
  },
];

// Soft curly basal sprout shoots framing the twin stems at the mossy base
export const SPROUT_SHOOTS: SproutShootSpec[] = [
  {
    id: 'sprout-left',
    base: [-0.42, -2.55, 0.12],
    mid: [-0.88, -1.95, 0.25],
    tip: [-1.18, -1.42, 0.18],
    radius: 0.036,
    colorBase: '#1c5c2a',
    colorTip: '#76db62',
    growDelay: 0.12,
  },
  {
    id: 'sprout-center',
    base: [-0.02, -2.55, 0.06],
    mid: [-0.1, -2.02, 0.26],
    tip: [-0.04, -1.58, 0.34],
    radius: 0.032,
    colorBase: '#1f642e',
    colorTip: '#84e46e',
    growDelay: 0.16,
  },
  {
    id: 'sprout-right',
    base: [0.42, -2.55, -0.06],
    mid: [0.85, -2.02, 0.08],
    tip: [1.14, -1.52, 0.12],
    radius: 0.035,
    colorBase: '#1b5a30',
    colorTip: '#6cd46a',
    growDelay: 0.14,
  },
];

export function getCloverStageFromProgress(progress: number): {
  stage: GrowthStage;
  stageLabel: string;
} {
  const p = clamp01(progress);
  if (p < 0.28) {
    return { stage: 'stems', stageLabel: 'Growing Stems' };
  }
  if (p < 0.45) {
    return { stage: 'buds', stageLabel: 'Swelling Folded Buds' };
  }
  if (p < 0.94) {
    return { stage: 'blooming', stageLabel: 'Unfurling Clovers' };
  }
  return { stage: 'bloomed', stageLabel: 'Full Clover' };
}

export function computeCloverGrowthState(rawProgress: number): CloverGrowthState {
  const progress = clamp01(rawProgress);
  const { stage, stageLabel } = getCloverStageFromProgress(progress);

  const clovers: CloverInstanceState[] = CLOVER_SPECS.map((spec) => {
    const stemStart = spec.stemOrder * 0.55;
    const stemEnd = 0.27 + spec.stemOrder * 0.7;
    const stemGrowth = easeInOutSine(
      clamp01((progress - stemStart) / (stemEnd - stemStart)),
    );

    const budStart = Math.max(0.24, stemEnd - 0.02);
    const budEnd = budStart + 0.17;
    const budScale = easeOutCubic(
      clamp01((progress - budStart) / (budEnd - budStart)),
    );

    const leafletUnfold = spec.leaflets.map((leaf) => {
      const start = spec.unfoldDelay + leaf.unfoldDelay * spec.unfoldDuration;
      const span = spec.unfoldDuration * 0.78;
      return easeOutCubic(clamp01((progress - start) / span));
    }) as [number, number, number, number];

    const fluffStart = spec.unfoldDelay + 0.06;
    const fluffSpan = Math.min(spec.unfoldDuration * 0.9, 0.98 - fluffStart);
    const fluffAmount = easeOutCubic(
      clamp01((progress - fluffStart) / Math.max(fluffSpan, 0.05)),
    );

    return {
      stemGrowth,
      budScale,
      leafletUnfold,
      fluffAmount,
    };
  });

  const sprouts = SPROUT_SHOOTS.map((s) =>
    easeOutCubic(clamp01((progress - s.growDelay) / 0.24)),
  );

  return {
    progress,
    stage,
    stageLabel,
    clovers,
    sprouts,
  };
}
