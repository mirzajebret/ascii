import type { GrowthStage } from '../bouquet/bouquetConfig';
import type { AsciiDensity, RenderMode } from '../bouquet/asciiRenderer';
import {
  SAGITTARIUS_DURATION_SECONDS,
  computeSagittariusGrowthState,
  type SagittariusGrowthState,
} from '../sagittarius/sagittariusConfig';
import {
  applySagittariusAnimation,
  buildSagittariusRig,
  type SagittariusRig,
} from '../sagittarius/sagittariusGeometry';
import {
  AsciiSceneCanvas,
  type AsciiSceneAdapter,
} from './AsciiSceneCanvas';

export interface AsciiSagittariusCanvasProps {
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

const SAGITTARIUS_ADAPTER: AsciiSceneAdapter<
  SagittariusRig,
  SagittariusGrowthState
> = {
  buildRig: buildSagittariusRig,
  computeGrowth: computeSagittariusGrowthState,
  applyAnimation: applySagittariusAnimation,
  durationSeconds: SAGITTARIUS_DURATION_SECONDS,
  rootOffsetY: 0.72,
  cameraTargetY: -0.05,
  cameraDistDesktop: 10.6,
};

export function AsciiSagittariusCanvas(props: AsciiSagittariusCanvasProps) {
  return (
    <AsciiSceneCanvas
      {...props}
      adapter={SAGITTARIUS_ADAPTER}
      testId="sagittarius-canvas-container"
    />
  );
}
