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
      <span className="tabular-nums">{secondsRemaining}s Free Preview</span>
      <span aria-hidden="true" className="text-slate-500">
        ·
      </span>
      <span className="font-semibold text-amber-300">Unlock Pro</span>
    </button>
  );
}

/**
 * Mid-preview hint that points first-time users at the 48-hour playback scrubber
 * directly beneath it. Sits inside the input-free overlay, so it never steals a tap.
 */
export function TimeTravelNudge() {
  return (
    <div
      role="status"
      className="sm-anim-nudge relative mb-1 max-w-[16rem] rounded-xl border border-sky-400/40 bg-slate-900/95 px-3 py-2 text-left text-xs leading-snug text-slate-200 backdrop-blur"
    >
      <span
        aria-hidden="true"
        className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-sky-400 align-middle"
      />
      Drag the timeline to scrub 48 hours of live UK transit, weather &amp; river levels.
      <span
        aria-hidden="true"
        className="absolute -bottom-1 left-6 h-2 w-2 rotate-45 border-b border-r border-sky-400/40 bg-slate-900"
      />
    </div>
  );
}

