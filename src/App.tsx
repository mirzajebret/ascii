import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type WheelEvent as ReactWheelEvent,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import {
  computeGrowthState,
  type GrowthStage,
} from './bouquet/bouquetConfig';
import { computeCloverGrowthState } from './clover/cloverConfig';
import { computeSagittariusGrowthState } from './sagittarius/sagittariusConfig';
import { AsciiBouquetCanvas } from './components/AsciiBouquetCanvas';
import { AsciiCloverCanvas } from './components/AsciiCloverCanvas';
import { AsciiSagittariusCanvas } from './components/AsciiSagittariusCanvas';
import { BouquetControlsDock } from './components/BouquetControlsDock';

type ScreenIndex = 0 | 1 | 2;

interface ScreenAnimState {
  progress: number;
  stage: GrowthStage;
  isPlaying: boolean;
  autoOrbit: boolean;
  hasVisited: boolean;
}

const SCREEN_TITLES: Record<ScreenIndex, string> = {
  0: '💙🩵',
  1: '🍀🍀',
  2: '✨🏹',
};

function computeStageForScreen(idx: ScreenIndex, progress: number): GrowthStage {
  if (idx === 0) return computeGrowthState(progress).stage;
  if (idx === 1) return computeCloverGrowthState(progress).stage;
  return computeSagittariusGrowthState(progress).stage;
}

function getInitialParams() {
  if (typeof window === 'undefined') {
    return { progress: 0.02, playing: true };
  }
  const params = new URLSearchParams(window.location.search);
  const progressParam = params.get('progress');
  if (progressParam !== null) {
    const parsed = Number(progressParam);
    if (Number.isFinite(parsed)) {
      const clamped = Math.max(0, Math.min(1, parsed));
      return { progress: clamped, playing: false };
    }
  }
  return { progress: 0.02, playing: true };
}

export default function App() {
  const initial = getInitialParams();

  const [activeScreen, setActiveScreen] = useState<ScreenIndex>(0);
  const [isTransitioning, setIsTransitioning] = useState<boolean>(false);
  const [dragOffsetPx, setDragOffsetPx] = useState<number>(0);
  const [collapsed, setCollapsed] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string>('');

  const [screens, setScreens] = useState<
    [ScreenAnimState, ScreenAnimState, ScreenAnimState]
  >([
    {
      progress: initial.progress,
      stage: computeStageForScreen(0, initial.progress),
      isPlaying: initial.playing,
      autoOrbit: false,
      hasVisited: true,
    },
    {
      progress: 0.02,
      stage: computeStageForScreen(1, 0.02),
      isPlaying: false,
      autoOrbit: false,
      hasVisited: false,
    },
    {
      progress: 0.02,
      stage: computeStageForScreen(2, 0.02),
      isPlaying: false,
      autoOrbit: false,
      hasVisited: false,
    },
  ]);

  const wheelLockUntilRef = useRef<number>(0);
  const transitionTimerRef = useRef<number>(0);
  const edgeDragRef = useRef<{
    pointerId: number;
    startX: number;
    currentX: number;
    edge: 'left' | 'right';
  } | null>(null);

  const stepScreen = useCallback((delta: -1 | 1) => {
    setActiveScreen((prev) => {
      const target = Math.max(0, Math.min(2, prev + delta)) as ScreenIndex;
      if (prev === target) return prev;
      setIsTransitioning(true);
      window.clearTimeout(transitionTimerRef.current);
      transitionTimerRef.current = window.setTimeout(() => {
        setIsTransitioning(false);
      }, 520);

      setScreens((curr) => {
        const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
          { ...curr[0] },
          { ...curr[1] },
          { ...curr[2] },
        ];
        if (!next[target].hasVisited) {
          next[target] = {
            ...next[target],
            hasVisited: true,
            isPlaying: true,
          };
        }
        return next;
      });
      return target;
    });
  }, []);

  useEffect(() => {
    return () => window.clearTimeout(transitionTimerRef.current);
  }, []);

  const makeProgressTickHandler = useCallback(
    (idx: ScreenIndex) => (nextProgress: number, nextStage: GrowthStage) => {
      setScreens((curr) => {
        const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
          { ...curr[0] },
          { ...curr[1] },
          { ...curr[2] },
        ];
        next[idx] = {
          ...next[idx],
          progress: nextProgress,
          stage: nextStage,
        };
        return next;
      });
    },
    [],
  );

  const handleBouquetTick = useCallback(makeProgressTickHandler(0), [makeProgressTickHandler]);
  const handleCloverTick = useCallback(makeProgressTickHandler(1), [makeProgressTickHandler]);
  const handleSagittariusTick = useCallback(makeProgressTickHandler(2), [makeProgressTickHandler]);

  const makeCompleteHandler = useCallback(
    (idx: ScreenIndex) => () => {
      setScreens((curr) => {
        const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
          { ...curr[0] },
          { ...curr[1] },
          { ...curr[2] },
        ];
        next[idx] = {
          ...next[idx],
          isPlaying: false,
          progress: 1,
          stage: 'bloomed',
        };
        return next;
      });
    },
    [],
  );

  const handleBouquetComplete = useCallback(makeCompleteHandler(0), [makeCompleteHandler]);
  const handleCloverComplete = useCallback(makeCompleteHandler(1), [makeCompleteHandler]);
  const handleSagittariusComplete = useCallback(makeCompleteHandler(2), [makeCompleteHandler]);

  const handleTogglePlay = useCallback(() => {
    setScreens((curr) => {
      const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
        { ...curr[0] },
        { ...curr[1] },
        { ...curr[2] },
      ];
      const active = next[activeScreen];
      if (!active.isPlaying && active.progress >= 0.999) {
        next[activeScreen] = {
          ...active,
          progress: 0,
          stage: computeStageForScreen(activeScreen, 0),
          isPlaying: true,
        };
      } else {
        next[activeScreen] = {
          ...active,
          isPlaying: !active.isPlaying,
        };
      }
      return next;
    });
  }, [activeScreen]);

  const handleReplay = useCallback(() => {
    setScreens((curr) => {
      const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
        { ...curr[0] },
        { ...curr[1] },
        { ...curr[2] },
      ];
      next[activeScreen] = {
        ...next[activeScreen],
        progress: 0,
        stage: computeStageForScreen(activeScreen, 0),
        isPlaying: true,
        hasVisited: true,
      };
      return next;
    });
  }, [activeScreen]);

  const handleToggleAutoOrbit = useCallback(() => {
    setScreens((curr) => {
      const next: [ScreenAnimState, ScreenAnimState, ScreenAnimState] = [
        { ...curr[0] },
        { ...curr[1] },
        { ...curr[2] },
      ];
      next[activeScreen] = {
        ...next[activeScreen],
        autoOrbit: !next[activeScreen].autoOrbit,
      };
      return next;
    });
  }, [activeScreen]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'h' || event.key === 'H') {
        setCollapsed((c) => !c);
      } else if (event.key === ' ') {
        event.preventDefault();
        handleTogglePlay();
      } else if (event.key === 'ArrowRight') {
        stepScreen(1);
      } else if (event.key === 'ArrowLeft') {
        stepScreen(-1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, stepScreen]);

  // Intercept horizontal two-finger trackpad swipes without blocking OrbitControls vertical zoom
  const handleWheelCapture = useCallback(
    (e: ReactWheelEvent<HTMLElement>) => {
      const absX = Math.abs(e.deltaX);
      const absY = Math.abs(e.deltaY);
      if (absX > absY * 1.25 && absX > 16) {
        e.stopPropagation();
        const now = performance.now();
        if (now < wheelLockUntilRef.current) return;
        wheelLockUntilRef.current = now + 480;
        stepScreen(e.deltaX > 0 ? 1 : -1);
      }
    },
    [stepScreen],
  );

  // Edge swipe / drag handlers (left/right viewport edges)
  const handleEdgePointerDown = useCallback(
    (edge: 'left' | 'right') => (e: ReactPointerEvent<HTMLButtonElement>) => {
      e.currentTarget.setPointerCapture(e.pointerId);
      edgeDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        currentX: e.clientX,
        edge,
      };
    },
    [],
  );

  const handleEdgePointerMove = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = edgeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      drag.currentX = e.clientX;
      const dx = e.clientX - drag.startX;
      const movingOutOfBounds =
        (activeScreen === 0 && dx > 0) || (activeScreen === 2 && dx < 0);
      setDragOffsetPx(movingOutOfBounds ? dx * 0.22 : dx);
    },
    [activeScreen],
  );

  const handleEdgePointerUp = useCallback(
    (e: ReactPointerEvent<HTMLButtonElement>) => {
      const drag = edgeDragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dx = drag.currentX - drag.startX;
      const edge = drag.edge;
      edgeDragRef.current = null;
      setDragOffsetPx(0);

      if (Math.abs(dx) < 8) {
        stepScreen(edge === 'right' ? 1 : -1);
      } else if (dx < -48 && activeScreen < 2) {
        stepScreen(1);
      } else if (dx > 48 && activeScreen > 0) {
        stepScreen(-1);
      }
    },
    [activeScreen, stepScreen],
  );

  const activeState = screens[activeScreen];
  const isDragging = dragOffsetPx !== 0;
  const trackTransform = `translate3d(calc(${-(activeScreen * 100) / 3}% + ${dragOffsetPx}px), 0, 0)`;

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#030306] select-none"
      data-app-stage={activeState.stage}
      data-app-mode="ascii"
      data-screen-index={activeScreen}
      onWheelCapture={handleWheelCapture}
    >
      {/* Subtle minimal top-left header */}
      <header className="fixed top-4 left-5 z-10 pointer-events-none">
        <h1 className="font-editorial text-xl sm:text-2xl font-medium tracking-tight text-stone-100/95">
          {SCREEN_TITLES[activeScreen]}
        </h1>
        <p className="text-xs text-stone-400/90 mt-0.5">
          Drag to orbit · Scroll to zoom · Slide to switch · H zen
        </p>
      </header>

      {/* Primary 3-Screen Horizontal 3D ASCII Carousel */}
      {webglError ? (
        <div className="w-full h-full flex items-center justify-center px-6 text-center">
          <div className="max-w-md rounded-xl border border-white/12 bg-[#0b0b11] p-6">
            <h2 className="font-editorial text-2xl text-stone-100">
              3D Renderer Unavailable
            </h2>
            <p className="text-sm text-stone-400 mt-2">{webglError}</p>
          </div>
        </div>
      ) : (
        <div
          className={`flex w-[300vw] h-full ${isDragging
            ? ''
            : 'transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]'
            }`}
          style={{ transform: trackTransform }}
        >
          <section
            className="w-screen h-full shrink-0 relative"
            aria-hidden={activeScreen !== 0}
          >
            <AsciiBouquetCanvas
              progress={screens[0].progress}
              isPlaying={screens[0].isPlaying}
              isActive={activeScreen === 0 || isTransitioning || isDragging}
              density="fine"
              renderMode="ascii"
              autoOrbit={screens[0].autoOrbit}
              resetCameraSignal={0}
              onProgressTick={handleBouquetTick}
              onAnimationComplete={handleBouquetComplete}
              onWebGLError={setWebglError}
            />
          </section>

          <section
            className="w-screen h-full shrink-0 relative"
            aria-hidden={activeScreen !== 1}
          >
            <AsciiCloverCanvas
              progress={screens[1].progress}
              isPlaying={screens[1].isPlaying}
              isActive={activeScreen === 1 || isTransitioning || isDragging}
              density="fine"
              renderMode="ascii"
              autoOrbit={screens[1].autoOrbit}
              resetCameraSignal={0}
              onProgressTick={handleCloverTick}
              onAnimationComplete={handleCloverComplete}
              onWebGLError={setWebglError}
            />
          </section>

          <section
            className="w-screen h-full shrink-0 relative"
            aria-hidden={activeScreen !== 2}
          >
            <AsciiSagittariusCanvas
              progress={screens[2].progress}
              isPlaying={screens[2].isPlaying}
              isActive={activeScreen === 2 || isTransitioning || isDragging}
              density="fine"
              renderMode="ascii"
              autoOrbit={screens[2].autoOrbit}
              resetCameraSignal={0}
              onProgressTick={handleSagittariusTick}
              onAnimationComplete={handleSagittariusComplete}
              onWebGLError={setWebglError}
            />
          </section>
        </div>
      )}

      {/* Subtle Edge Slide Handles (click or drag to switch screens) */}
      {activeScreen < 2 && (
        <button
          type="button"
          onPointerDown={handleEdgePointerDown('right')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          aria-label="Slide to next screen"
          title="Next Screen"
          className="fixed right-3 top-1/2 -translate-y-1/2 z-20 w-9 h-14 text-stone-300/70 hover:text-white inline-flex items-center justify-center transition-all touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
        >
          <ChevronRight className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {activeScreen > 0 && (
        <button
          type="button"
          onPointerDown={handleEdgePointerDown('left')}
          onPointerMove={handleEdgePointerMove}
          onPointerUp={handleEdgePointerUp}
          onPointerCancel={handleEdgePointerUp}
          aria-label="Slide to previous screen"
          title="Previous Screen"
          className="fixed left-3 top-1/2 -translate-y-1/2 z-20 w-9 h-14 text-stone-300/70 hover:text-white inline-flex items-center justify-center transition-all touch-none cursor-grab active:cursor-grabbing focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300"
        >
          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
        </button>
      )}

      {/* Simplified Bottom Control Bar (UI Tetap) */}
      <BouquetControlsDock
        stage={activeState.stage}
        isPlaying={activeState.isPlaying}
        autoOrbit={activeState.autoOrbit}
        collapsed={collapsed}
        onReplay={handleReplay}
        onToggleAutoOrbit={handleToggleAutoOrbit}
        onTogglePlay={handleTogglePlay}
      />
    </main>
  );
}
