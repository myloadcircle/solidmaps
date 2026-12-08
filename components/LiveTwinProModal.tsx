'use client';

interface LiveTwinProModalProps {
  isOpen: boolean;
  priceLabel: string;
  isUpgrading: boolean;
  onUpgrade: () => void;
  onClose: () => void;
}

/**
 * Upgrade prompt for the 3D Live Twin. Shown when the free 60-second preview runs out
 * (or a locked 48-hour scrub is attempted); dismissing it keeps standard navigation.
 */
export default function LiveTwinProModal({
  isOpen,
  priceLabel,
  isUpgrading,
  onUpgrade,
  onClose,
}: LiveTwinProModalProps) {
  if (!isOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="solidmaps-pro-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="inline-flex items-center rounded-full bg-sky-400/15 px-2.5 py-1 text-[11px] font-semibold text-sky-300">
          60s Live Twin Preview Ended
        </span>
        <h2 id="solidmaps-pro-title" className="mt-3 text-xl font-bold">
          Keep the Live 3D UK Twin Unlocked
        </h2>
        <p className="mt-2 text-sm text-slate-300">
          Your 60-second preview of real-time UK transit, waterways and 48-hour time travel has wrapped
          up. Upgrade to <strong className="font-semibold text-slate-100">SolidMaps Pro</strong> for
          continuous access — standard navigation stays active either way.
        </p>
        <ul className="mt-3 space-y-1.5 text-sm text-slate-300">
          <li>
            <strong className="font-semibold text-slate-200">15s Live Transit &amp; River Feed</strong> —
            snapped buses, rail and EA gauges
          </li>
          <li>
            <strong className="font-semibold text-slate-200">48-Hour Playback Scrubber</strong> — replay
            past traffic, weather and water levels
          </li>
          <li>
            <strong className="font-semibold text-slate-200">3D UK LiDAR &amp; Streetscapes</strong> —
            full buildings, trees and dusk lighting
          </li>
        </ul>
        <button
          type="button"
          onClick={onUpgrade}
          disabled={isUpgrading}
          className="mt-5 block w-full rounded-xl bg-sky-600 py-3 text-center font-semibold disabled:opacity-60"
        >
          {isUpgrading ? 'Opening checkout…' : `Unlock SolidMaps Pro (${priceLabel})`}
        </button>
        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full rounded-xl border border-slate-600 py-2 text-sm"
        >
          Continue with Standard Navigation
        </button>
      </div>
    </div>
  );
}
