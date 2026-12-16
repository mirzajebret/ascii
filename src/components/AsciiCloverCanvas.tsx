import type { GrowthStage } from '../bouquet/bouquetConfig';
import type { AsciiDensity, RenderMode } from '../bouquet/asciiRenderer';
import {
  CLOVER_DURATION_SECONDS,
  computeCloverGrowthState,
  type CloverGrowthState,
} from '../clover/cloverConfig';
import {
  applyCloverAnimation,
  buildCloverRig,
  type CloverRig,
} from '../clover/cloverGeometry';
import {
  AsciiSceneCanvas,
  type AsciiSceneAdapter,
} from './AsciiSceneCanvas';

export interface AsciiCloverCanvasProps {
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

const CLOVER_ADAPTER: AsciiSceneAdapter<CloverRig, CloverGrowthState> = {
  buildRig: buildCloverRig,
  computeGrowth: computeCloverGrowthState,
  applyAnimation: applyCloverAnimation,
  durationSeconds: CLOVER_DURATION_SECONDS,
  rootOffsetY: 0.24,
  cameraTargetY: -0.14,
  cameraDistDesktop: 9.8,
};

export function AsciiCloverCanvas(props: AsciiCloverCanvasProps) {
  return (
    <AsciiSceneCanvas
      {...props}
      adapter={CLOVER_ADAPTER}
      testId="clover-canvas-container"
    />
  );
}
