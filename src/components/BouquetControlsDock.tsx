import { Compass, Pause, Play, RotateCcw } from 'lucide-react';
import type { GrowthStage } from '../bouquet/bouquetConfig';

export interface BouquetControlsDockProps {
  stage: GrowthStage;
  isPlaying: boolean;
  autoOrbit: boolean;
  collapsed: boolean;
  onReplay: () => void;
  onToggleAutoOrbit: () => void;
  onTogglePlay: () => void;
}

const BASE_BUTTON_CLASS =
  'w-9 h-9 rounded-lg inline-flex items-center justify-center shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300';

export function BouquetControlsDock({
  stage,
  isPlaying,
  autoOrbit,
  collapsed,
  onReplay,
  onToggleAutoOrbit,
  onTogglePlay,
}: BouquetControlsDockProps) {
  return (
    <div
      className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 transition-all duration-200 ${
        collapsed
          ? 'opacity-0 translate-y-6 pointer-events-none'
          : 'opacity-100 translate-y-0 pointer-events-auto'
      }`}
      data-stage={stage}
      aria-hidden={collapsed}
    >
      <div
        role="toolbar"
        aria-label="Bouquet controls"
        className="inline-flex items-center gap-1.5 rounded-xl bg-[#0b0b11]/94 border border-white/12 p-1.5 shadow-2xl"
      >
        <button
          type="button"
          onClick={onReplay}
          aria-label="Replay bloom from stems"
          title="Replay"
          className={`${BASE_BUTTON_CLASS} bg-white/8 hover:bg-white/16 text-stone-200`}
        >
          <RotateCcw className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onToggleAutoOrbit}
          aria-pressed={autoOrbit}
          aria-label={autoOrbit ? 'Disable gentle orbit' : 'Enable gentle orbit'}
          title="Orbit"
          className={`${BASE_BUTTON_CLASS} border ${
            autoOrbit
              ? 'bg-rose-200/18 border-rose-300/40 text-rose-100'
              : 'bg-white/6 border-white/10 text-stone-300 hover:text-white hover:bg-white/12'
          }`}
        >
          <Compass className="w-4 h-4" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={onTogglePlay}
          aria-label={isPlaying ? 'Pause bloom animation' : 'Play bloom animation'}
          title={isPlaying ? 'Pause' : 'Play'}
          className={`${BASE_BUTTON_CLASS} bg-white/10 hover:bg-white/18 text-stone-100`}
        >
          {isPlaying ? (
            <Pause className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Play className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
    </div>
  );
}
