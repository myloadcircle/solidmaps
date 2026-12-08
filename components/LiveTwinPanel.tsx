'use client';

interface LiveTwinCountdownPillProps {
  secondsRemaining: number;
  onUpgrade: () => void;
}

/** Top pill shown during the free 60-second 3D Live Twin preview. */
export function LiveTwinCountdownPill({ secondsRemaining, onUpgrade }: LiveTwinCountdownPillProps) {
  return (
    <button
      type="button"
      onClick={onUpgrade}
      className="pointer-events-auto flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-slate-900/90 px-3 py-1.5 text-xs font-medium text-slate-100 shadow-lg backdrop-blur transition hover:border-amber-300"
    >
      <span aria-hidden="true" className="h-2 w-2 animate-pulse rounded-full bg-rose-500" />
      <span className="font-semibold tracking-tight text-sky-300">LIVE 3D UK TWIN</span>
      <span aria-hidden="true" className="text-slate-500">
        ·
      </span>
      <span className="tabular-nums">{secondsRemaining}s Preview</span>
      <span aria-hidden="true" className="text-slate-500">
        ·
      </span>
      <span className="font-semibold text-amber-300">Unlock Pro</span>
    </button>
  );
}

interface LiveTwinPlaybackScrubberProps {
  /** Instant being shown (unix seconds), or null at the live edge. */
  at: number | null;
  windowStart: number;
  windowEnd: number;
  isLive: boolean;
  /** Ask for 48-hour playback access; return false to leave the field unchanged. */
  onScrub: (atUnix: number) => boolean;
  onResumeLive: () => void;
}

/** Formats how far back the scrubber sits from the live edge. */
function formatOffset(fromEndSec: number): string {
  if (fromEndSec <= 0) return 'LIVE';
  const hours = Math.floor(fromEndSec / 3600);
  const minutes = Math.floor((fromEndSec % 3600) / 60);
  return hours > 0 ? `-${hours}h ${minutes}m` : `-${minutes}m`;
}

/** 48-hour playback scrubbing control for the Live 3D UK Twin. */
export function LiveTwinPlaybackScrubber({
  at,
  windowStart,
  windowEnd,
  isLive,
  onScrub,
  onResumeLive,
}: LiveTwinPlaybackScrubberProps) {
  const value = at ?? windowEnd;

  return (
    <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 shadow-lg backdrop-blur">
      <button
        type="button"
        onClick={onResumeLive}
        className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
          isLive ? 'bg-rose-600 text-white' : 'border border-slate-600 text-slate-300'
        }`}
      >
        <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-white' : 'bg-slate-500'}`} />
        LIVE
      </button>
      <input
        type="range"
        min={windowStart}
        max={windowEnd}
        step={60}
        value={value}
        onChange={(e) => {
          const next = Number(e.target.value);
          if (!onScrub(next)) e.target.value = String(value); // locked — snap the thumb back
        }}
        aria-label="48-hour playback"
        className="h-1.5 w-40 cursor-pointer appearance-none rounded-full bg-slate-700 accent-sky-500 sm:w-56"
      />
      <span className="w-14 text-right text-[11px] tabular-nums text-slate-400">
        {formatOffset(windowEnd - value)}
      </span>
    </div>
  );
}
