import {
  clamp01,
  easeInOutSine,
  easeOutCubic,
  type GrowthStage,
} from '../bouquet/bouquetConfig';

export interface SagittariusStarSpec {
  id: string;
  label?: string;
  pos: [number, number, number];
  magnitude: number; // 0.35 (faint) -> 1.0 (brightest like Kaus Australis / Nunki)
  color: string;
  glowColor: string;
  hasFlare: boolean;
  igniteAt: number; // normalized progress [0..1] when star awakens
}

export interface SagittariusEdgeSpec {
  from: string;
  to: string;
  traceStart: number;
  traceDuration: number;
}

export interface StarAnimState {
  scale: number;
  flareScale: number;
  twinklePhase: number;
}

export interface SagittariusGrowthState {
  progress: number;
  stage: GrowthStage;
  stageLabel: string;
  stars: StarAnimState[];
  edges: number[];
  nebulaIntensity: number;
}

export const SAGITTARIUS_DURATION_SECONDS = 9.5;

// Star positions faithfully mapped from the Sagittarius chart with subtle 3D parallax depth
export const SAGITTARIUS_STARS: SagittariusStarSpec[] = [
  // Upper-left crown arc
  {
    id: 'top-1',
    pos: [-1.24, 2.04, -0.35],
    magnitude: 0.72,
    color: '#e8f2ff',
    glowColor: '#8ec4ff',
    hasFlare: true,
    igniteAt: 0.42,
  },
  {
    id: 'top-2',
    pos: [-1.02, 1.82, -0.22],
    magnitude: 0.58,
    color: '#f2f6ff',
    glowColor: '#98c8ff',
    hasFlare: false,
    igniteAt: 0.36,
  },
  {
    id: 'top-3',
    pos: [-0.42, 1.32, -0.05],
    magnitude: 0.64,
    color: '#ffeed4',
    glowColor: '#ffca88',
    hasFlare: false,
    igniteAt: 0.28,
  },
  {
    id: 'top-4',
    pos: [-0.10, 1.46, 0.08],
    magnitude: 0.56,
    color: '#e4f0ff',
    glowColor: '#88c0ff',
    hasFlare: false,
    igniteAt: 0.22,
  },

  // Central Teapot core
  {
    id: 'nunki',
    label: 'Nunki',
    pos: [0.02, 0.46, 0.28],
    magnitude: 0.94,
    color: '#e6f4ff',
    glowColor: '#80c6ff',
    hasFlare: true,
    igniteAt: 0.06,
  },
  {
    id: 'handle-top',
    pos: [-0.48, 0.20, 0.12],
    magnitude: 0.66,
    color: '#fff1d8',
    glowColor: '#ffc884',
    hasFlare: false,
    igniteAt: 0.14,
  },
  {
    id: 'handle-bottom',
    pos: [-0.28, -0.26, 0.16],
    magnitude: 0.72,
    color: '#ffe8c2',
    glowColor: '#ffbc74',
    hasFlare: true,
    igniteAt: 0.18,
  },
  {
    id: 'tau',
    pos: [0.42, 0.34, 0.22],
    magnitude: 0.70,
    color: '#ffdfad',
    glowColor: '#ffb86e',
    hasFlare: false,
    igniteAt: 0.12,
  },
  {
    id: 'kaus-borealis',
    pos: [1.20, 0.64, 0.34],
    magnitude: 0.80,
    color: '#ffe4b8',
    glowColor: '#ffc478',
    hasFlare: true,
    igniteAt: 0.16,
  },
  {
    id: 'ascella',
    pos: [1.46, -0.24, 0.18],
    magnitude: 0.78,
    color: '#eef6ff',
    glowColor: '#98d2ff',
    hasFlare: true,
    igniteAt: 0.20,
  },
  {
    id: 'kaus-media',
    pos: [2.06, -0.42, 0.02],
    magnitude: 0.76,
    color: '#ffdfb0',
    glowColor: '#ffba70',
    hasFlare: true,
    igniteAt: 0.26,
  },
  {
    id: 'kaus-australis',
    label: 'Kaus Australis',
    pos: [1.28, -1.10, 0.44],
    magnitude: 1.0,
    color: '#e8f6ff',
    glowColor: '#88d2ff',
    hasFlare: true,
    igniteAt: 0.02,
  },
  {
    id: 'eta-sgr',
    pos: [1.50, -1.62, 0.12],
    magnitude: 0.62,
    color: '#ffd8ae',
    glowColor: '#ffaa66',
    hasFlare: false,
    igniteAt: 0.38,
  },

  // Upper-right & far-right bow extensions
  {
    id: 'polis',
    label: 'Polis',
    pos: [1.88, 1.44, -0.28],
    magnitude: 0.84,
    color: '#fff2d2',
    glowColor: '#ffd48c',
    hasFlare: true,
    igniteAt: 0.34,
  },
  {
    id: '3-sagitarii',
    label: '3 Sagitarii',
    pos: [2.90, 0.02, -0.42],
    magnitude: 0.56,
    color: '#e2f0ff',
    glowColor: '#8cc6ff',
    hasFlare: false,
    igniteAt: 0.44,
  },

  // Left & lower-left sweeping leg arc
  {
    id: 'shoulder-left',
    pos: [-1.74, 0.68, -0.18],
    magnitude: 0.68,
    color: '#eef5ff',
    glowColor: '#92c8ff',
    hasFlare: false,
    igniteAt: 0.26,
  },
  {
    id: 'far-left',
    pos: [-2.82, -0.08, -0.45],
    magnitude: 0.68,
    color: '#ffe8c6',
    glowColor: '#ffc27a',
    hasFlare: false,
    igniteAt: 0.36,
  },
  {
    id: 'mid-leg',
    pos: [-2.46, -1.52, -0.26],
    magnitude: 0.64,
    color: '#e8f2ff',
    glowColor: '#96caff',
    hasFlare: false,
    igniteAt: 0.46,
  },
  {
    id: 'ankle',
    pos: [-2.08, -2.74, 0.06],
    magnitude: 0.74,
    color: '#eaf4ff',
    glowColor: '#90ccff',
    hasFlare: true,
    igniteAt: 0.54,
  },
  {
    id: 'hoof-top',
    pos: [-0.98, -2.32, 0.24],
    magnitude: 0.68,
    color: '#e2f0ff',
    glowColor: '#8ec8ff',
    hasFlare: false,
    igniteAt: 0.64,
  },
  {
    id: 'hoof-bot',
    pos: [-0.88, -3.14, 0.20],
    magnitude: 0.70,
    color: '#fff0d6',
    glowColor: '#ffc882',
    hasFlare: false,
    igniteAt: 0.66,
  },
];

// Every connecting line matching the reference Sagittarius constellation diagram
export const SAGITTARIUS_EDGES: SagittariusEdgeSpec[] = [
  // Teapot core outward from Kaus Australis & Nunki
  { from: 'kaus-australis', to: 'handle-bottom', traceStart: 0.16, traceDuration: 0.16 },
  { from: 'kaus-australis', to: 'ascella', traceStart: 0.18, traceDuration: 0.15 },
  { from: 'kaus-australis', to: 'kaus-media', traceStart: 0.22, traceDuration: 0.15 },
  { from: 'kaus-australis', to: 'eta-sgr', traceStart: 0.32, traceDuration: 0.14 },

  { from: 'nunki', to: 'handle-top', traceStart: 0.14, traceDuration: 0.14 },
  { from: 'nunki', to: 'tau', traceStart: 0.14, traceDuration: 0.14 },
  { from: 'handle-top', to: 'handle-bottom', traceStart: 0.22, traceDuration: 0.14 },
  { from: 'handle-bottom', to: 'tau', traceStart: 0.26, traceDuration: 0.15 },

  { from: 'tau', to: 'kaus-borealis', traceStart: 0.24, traceDuration: 0.15 },
  { from: 'tau', to: 'ascella', traceStart: 0.26, traceDuration: 0.15 },
  { from: 'kaus-borealis', to: 'ascella', traceStart: 0.30, traceDuration: 0.14 },
  { from: 'ascella', to: 'kaus-media', traceStart: 0.32, traceDuration: 0.14 },

  // Bow & arrow tips (Polis and 3 Sagitarii)
  { from: 'kaus-borealis', to: 'polis', traceStart: 0.36, traceDuration: 0.18 },
  { from: 'kaus-media', to: '3-sagitarii', traceStart: 0.40, traceDuration: 0.18 },

  // Upper crown arc from Nunki upward
  { from: 'nunki', to: 'top-4', traceStart: 0.24, traceDuration: 0.15 },
  { from: 'top-4', to: 'top-3', traceStart: 0.34, traceDuration: 0.13 },
  { from: 'top-3', to: 'top-2', traceStart: 0.42, traceDuration: 0.14 },
  { from: 'top-2', to: 'top-1', traceStart: 0.50, traceDuration: 0.12 },

  // Sweeping left & lower-left leg arc
  { from: 'handle-top', to: 'shoulder-left', traceStart: 0.28, traceDuration: 0.16 },
  { from: 'shoulder-left', to: 'far-left', traceStart: 0.38, traceDuration: 0.16 },
  { from: 'far-left', to: 'mid-leg', traceStart: 0.48, traceDuration: 0.16 },
  { from: 'mid-leg', to: 'ankle', traceStart: 0.58, traceDuration: 0.16 },
  { from: 'ankle', to: 'hoof-top', traceStart: 0.68, traceDuration: 0.16 },
  { from: 'ankle', to: 'hoof-bot', traceStart: 0.70, traceDuration: 0.16 },
];

export function getSagittariusStageFromProgress(progress: number): {
  stage: GrowthStage;
  stageLabel: string;
} {
  const p = clamp01(progress);
  if (p < 0.24) {
    return { stage: 'stems', stageLabel: 'Awakening Core Stars' };
  }
  if (p < 0.52) {
    return { stage: 'buds', stageLabel: 'Tracing Starlight Arcs' };
  }
  if (p < 0.92) {
    return { stage: 'blooming', stageLabel: 'Igniting Sagittarius' };
  }
  return { stage: 'bloomed', stageLabel: 'Sagittarius Ascendant' };
}

export function computeSagittariusGrowthState(
  rawProgress: number,
): SagittariusGrowthState {
  const progress = clamp01(rawProgress);
  const { stage, stageLabel } = getSagittariusStageFromProgress(progress);

  const stars: StarAnimState[] = SAGITTARIUS_STARS.map((star, idx) => {
    const t = clamp01((progress - star.igniteAt) / 0.18);
    const scale = easeOutCubic(t);
    const flareT = clamp01((progress - (star.igniteAt + 0.06)) / 0.24);
    const flareScale = star.hasFlare ? easeOutCubic(flareT) : 0;

    return {
      scale,
      flareScale,
      twinklePhase: idx * 1.37,
    };
  });

  const edges = SAGITTARIUS_EDGES.map((edge) =>
    easeInOutSine(clamp01((progress - edge.traceStart) / edge.traceDuration)),
  );

  const nebulaIntensity = easeOutCubic(clamp01((progress - 0.32) / 0.58));

  return {
    progress,
    stage,
    stageLabel,
    stars,
    edges,
    nebulaIntensity,
  };
}
