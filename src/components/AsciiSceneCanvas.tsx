import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { GrowthStage } from '../bouquet/bouquetConfig';
import {
  createAsciiPipeline,
  type AsciiDensity,
  type RenderMode,
} from '../bouquet/asciiRenderer';

export interface AsciiRigBase {
  root: THREE.Group;
  dispose: () => void;
}

export interface AsciiGrowthBase {
  stage: GrowthStage;
  stageLabel: string;
}

export interface AsciiSceneAdapter<
  TRig extends AsciiRigBase,
  TGrowth extends AsciiGrowthBase,
> {
  buildRig: () => TRig;
  computeGrowth: (progress: number) => TGrowth;
  applyAnimation: (rig: TRig, growth: TGrowth, elapsedTime: number) => void;
  durationSeconds: number;
  rootOffsetY?: number;
  cameraTargetY?: number;
  cameraDistDesktop?: number;
}

export interface AsciiSceneCanvasProps<
  TRig extends AsciiRigBase,
  TGrowth extends AsciiGrowthBase,
> {
  adapter: AsciiSceneAdapter<TRig, TGrowth>;
  progress: number;
  isPlaying: boolean;
  isActive?: boolean;
  density: AsciiDensity;
  renderMode: RenderMode;
  autoOrbit: boolean;
  resetCameraSignal: number;
  testId?: string;
  onProgressTick: (
    nextProgress: number,
    stage: GrowthStage,
    stageLabel: string,
  ) => void;
  onAnimationComplete: () => void;
  onWebGLError: (message: string) => void;
}

function detectSoftwareGl(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AsciiSceneCanvas<
  TRig extends AsciiRigBase,
  TGrowth extends AsciiGrowthBase,
>({
  adapter,
  progress,
  isPlaying,
  isActive = true,
  density,
  renderMode,
  autoOrbit,
  resetCameraSignal,
  testId = 'ascii-canvas-container',
  onProgressTick,
  onAnimationComplete,
  onWebGLError,
}: AsciiSceneCanvasProps<TRig, TGrowth>) {
  const mountRef = useRef<HTMLDivElement | null>(null);

  const adapterRef = useRef(adapter);
  const progressRef = useRef(progress);
  const lastEmittedProgressRef = useRef(progress);
  const isPlayingRef = useRef(isPlaying);
  const isActiveRef = useRef(isActive);
  const densityRef = useRef<AsciiDensity>(density);
  const renderModeRef = useRef<RenderMode>(renderMode);
  const autoOrbitRef = useRef(autoOrbit);
  const callbacksRef = useRef({
    onProgressTick,
    onAnimationComplete,
    onWebGLError,
  });
  const cameraResetFnRef = useRef<(() => void) | null>(null);
  const resumeLoopRef = useRef<(() => void) | null>(null);

  adapterRef.current = adapter;
  if (progress !== lastEmittedProgressRef.current) {
    progressRef.current = progress;
    lastEmittedProgressRef.current = progress;
  }
  isPlayingRef.current = isPlaying;
  isActiveRef.current = isActive;
  densityRef.current = density;
  renderModeRef.current = renderMode;
  autoOrbitRef.current = autoOrbit;
  callbacksRef.current = {
    onProgressTick,
    onAnimationComplete,
    onWebGLError,
  };

  useEffect(() => {
    if (resetCameraSignal > 0) {
      cameraResetFnRef.current?.();
    }
  }, [resetCameraSignal]);

  useEffect(() => {
    if (isActive) {
      resumeLoopRef.current?.();
    }
  }, [isActive]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const currentAdapter = adapterRef.current;
    const isSoftwareGl = detectSoftwareGl();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      callbacksRef.current.onWebGLError(
        'WebGL is unavailable in this browser environment.',
      );
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.setPixelRatio(
      isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2),
    );
    renderer.shadowMap.enabled = false;

    const width = container.clientWidth || window.innerWidth;
    const height = container.clientHeight || window.innerHeight;
    renderer.setSize(width, height);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.appendChild(canvas);

    const scene = new THREE.Scene();

    const pmremGenerator = new THREE.PMREMGenerator(renderer);
    const envTex = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;
    pmremGenerator.dispose();

    const keyLight = new THREE.DirectionalLight(0xfff4e8, 2.2);
    keyLight.position.set(4, 7, 6);
    scene.add(keyLight);

    const hemiLight = new THREE.HemisphereLight(0xc8dcff, 0x26341c, 0.95);
    scene.add(hemiLight);

    const rimLight = new THREE.DirectionalLight(0xffd8eb, 1.1);
    rimLight.position.set(-3, 4, -6);
    scene.add(rimLight);

    const baseDist = currentAdapter.cameraDistDesktop ?? 11.4;
    const targetY = currentAdapter.cameraTargetY ?? -0.18;

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    const getFramedDistance = (aspect: number) => {
      if (aspect < 0.65) return baseDist + 2.8;
      if (aspect < 1.0) return baseDist + 1.2;
      return baseDist;
    };

    const setDefaultCamera = () => {
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      const dist = getFramedDistance(w / Math.max(h, 1));
      camera.position.set(0, 0.15, dist);
      controls.target.set(0, targetY, 0);
      controls.update();
    };

    const controls = new OrbitControls(camera, canvas);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.enablePan = false;
    controls.minDistance = 4.5;
    controls.maxDistance = 18.0;
    controls.maxPolarAngle = Math.PI * 0.85;
    controls.minPolarAngle = Math.PI * 0.15;
    controls.autoRotate = false;
    controls.autoRotateSpeed = 0.75;
    setDefaultCamera();
    cameraResetFnRef.current = setDefaultCamera;

    const rig = currentAdapter.buildRig();
    rig.root.position.set(0, currentAdapter.rootOffsetY ?? 0.34, 0);
    scene.add(rig.root);

    const asciiPipeline = createAsciiPipeline();

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const handleContextLost = (e: Event) => {
      e.preventDefault();
      callbacksRef.current.onWebGLError('WebGL rendering context was paused.');
    };
    const handleContextRestored = () => {
      callbacksRef.current.onWebGLError('');
    };
    canvas.addEventListener('webglcontextlost', handleContextLost);
    canvas.addEventListener('webglcontextrestored', handleContextRestored);

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || window.innerWidth;
      const h = container.clientHeight || window.innerHeight;
      camera.aspect = w / Math.max(h, 1);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    let frameId = 0;
    let disposed = false;
    let runningLoop = false;
    let lastTime = performance.now();
    let totalElapsed = 0;
    let lastHudEmitTime = 0;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function renderFrame() {
      const now = performance.now();
      const dt = Math.min((now - lastTime) / 1000, 0.1);
      lastTime = now;
      totalElapsed += dt;

      if (isActiveRef.current && isPlayingRef.current) {
        const nextP = Math.min(
          1,
          progressRef.current + dt / adapterRef.current.durationSeconds,
        );
        progressRef.current = nextP;

        if (now - lastHudEmitTime > 100 || nextP >= 1) {
          lastHudEmitTime = now;
          lastEmittedProgressRef.current = nextP;
          const growthSnapshot = adapterRef.current.computeGrowth(nextP);
          callbacksRef.current.onProgressTick(
            nextP,
            growthSnapshot.stage,
            growthSnapshot.stageLabel,
          );
          if (nextP >= 1) {
            callbacksRef.current.onAnimationComplete();
          }
        }
      }

      const growth = adapterRef.current.computeGrowth(progressRef.current);
      adapterRef.current.applyAnimation(rig, growth, totalElapsed);

      controls.autoRotate = !isSoftwareGl && autoOrbitRef.current;
      controls.update();

      const w = container?.clientWidth || window.innerWidth;
      const h = container?.clientHeight || window.innerHeight;
      asciiPipeline.render(
        renderer,
        scene,
        camera,
        w,
        h,
        densityRef.current,
        renderModeRef.current,
        totalElapsed,
      );
    }

    function tick() {
      if (disposed) return;

      renderFrame();

      if (!isActiveRef.current) {
        runningLoop = false;
        return;
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    resumeLoopRef.current = () => {
      if (disposed || runningLoop) return;
      runningLoop = true;
      lastTime = performance.now();
      tick();
    };

    // Always render initial frame so offscreen slide-in preview is already painted
    if (isActiveRef.current) {
      runningLoop = true;
      tick();
    } else {
      renderFrame();
    }

    return () => {
      disposed = true;
      runningLoop = false;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('webglcontextlost', handleContextLost);
      canvas.removeEventListener('webglcontextrestored', handleContextRestored);
      controls.dispose();
      asciiPipeline.dispose();
      rig.dispose();
      envTex.dispose();
      renderer.dispose();
      if (canvas.parentElement === container) {
        container.removeChild(canvas);
      }
    };
  }, []);

  return (
    <div
      ref={mountRef}
      data-testid={testId}
      className="w-full h-full cursor-grab active:cursor-grabbing"
    />
  );
}
