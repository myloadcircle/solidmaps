'use client';

export interface PlaybackTimelineScrubberProps {
  /** Instant being shown (unix seconds), or null at the live edge. */
  at: number | null;
  /** Earliest instant the 48-hour buffer reaches (unix seconds). */
  windowStart: number;
  /** The live edge — latest instant the buffer reaches (unix seconds). */
  windowEnd: number;
  isLive: boolean;
  /** Ask for 48-hour playback access; return false to leave the field unchanged (locked). */
  onScrub: (atUnix: number) => boolean;
  onResumeLive: () => void;
}

const HOUR_SEC = 3600;

/** Quick jumps back from the live edge. */
const JUMPS = [
  { label: '-1h', hours: 1 },
  { label: '-6h', hours: 6 },
  { label: '-24h', hours: 24 },
] as const;

/** UK-local timestamp for a unix-second instant; the timezone tag reads GMT or BST as appropriate. */
function formatUkTime(unixSeconds: number): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Europe/London',
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
    timeZoneName: 'short',
  }).format(new Date(unixSeconds * 1000));
}

/** 48-hour playback scrubbing control for the Live 3D UK Twin. */
export function PlaybackTimelineScrubber({
  at,
  windowStart,
  windowEnd,
  isLive,
  onScrub,
  onResumeLive,
}: PlaybackTimelineScrubberProps) {
  const value = at ?? windowEnd;

  const jumpTo = (hours: number) => {
    const target = Math.max(windowStart, Math.min(windowEnd, windowEnd - hours * HOUR_SEC));
    onScrub(target);
  };

  return (
    <div className="pointer-events-auto flex w-72 flex-col gap-2 rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-2 shadow-lg backdrop-blur sm:w-96">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onResumeLive}
            className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
              isLive ? 'bg-rose-600 text-white' : 'border border-slate-600 text-slate-300'
            }`}
          >
            <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${isLive ? 'bg-white' : 'bg-slate-500'}`} />
            {isLive ? 'LIVE' : 'GO LIVE'}
          </button>
          <span className="text-[11px] font-semibold tabular-nums text-slate-200">{formatUkTime(value)}</span>
        </div>

        <div className="flex items-center gap-1">
          {JUMPS.map((jump) => (
            <button
              key={jump.label}
              type="button"
              onClick={() => jumpTo(jump.hours)}
              className="rounded-md border border-slate-600 px-1.5 py-0.5 text-[11px] text-slate-300 hover:border-slate-400 hover:text-slate-100"
            >
              {jump.label}
            </button>
          ))}
        </div>
      </div>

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
        aria-label="48-hour playback timeline"
        className="h-1.5 w-full cursor-pointer appearance-none rounded-full bg-slate-700 accent-sky-500"
      />

      <div className="flex items-center justify-between text-[10px] tabular-nums text-slate-500">
        <span>-48h</span>
        <span>{isLive ? 'Streaming 15s deltas' : 'Historical playback'}</span>
        <span>Now</span>
      </div>
    </div>
  );
}
