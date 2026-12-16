import {
  BOUQUET_DURATION_SECONDS,
  computeGrowthState,
  type BouquetGrowthState,
  type GrowthStage,
} from '../bouquet/bouquetConfig';
import {
  applyBouquetAnimation,
  buildLilyBouquetRig,
  type LilyRig,
} from '../bouquet/lilyGeometry';
import type { AsciiDensity, RenderMode } from '../bouquet/asciiRenderer';
import {
  AsciiSceneCanvas,
  type AsciiSceneAdapter,
} from './AsciiSceneCanvas';

export interface AsciiBouquetCanvasProps {
  progress: number;
  isPlaying: boolean;
  isActive?: boolean;
  density: AsciiDensity;
  renderMode: RenderMode;
  autoOrbit: boolean;
  resetCameraSignal: number;
  onProgressTick: (
    nextProgress: number,
    stage: GrowthStage,
    stageLabel: string,
  ) => void;
  onAnimationComplete: () => void;
  onWebGLError: (message: string) => void;
}

const BOUQUET_ADAPTER: AsciiSceneAdapter<LilyRig, BouquetGrowthState> = {
  buildRig: buildLilyBouquetRig,
  computeGrowth: computeGrowthState,
  applyAnimation: applyBouquetAnimation,
  durationSeconds: BOUQUET_DURATION_SECONDS,
  rootOffsetY: 0.34,
  cameraTargetY: -0.18,
  cameraDistDesktop: 11.4,
};

export function AsciiBouquetCanvas(props: AsciiBouquetCanvasProps) {
  return (
    <AsciiSceneCanvas
      {...props}
      adapter={BOUQUET_ADAPTER}
      testId="bouquet-canvas-container"
    />
  );
}
