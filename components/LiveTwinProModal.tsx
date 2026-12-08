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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold">Unlock SolidMaps Pro</h2>
        <p className="mt-2 text-sm text-slate-300">
          Your free 3D Live Twin preview has ended. Go Pro for the full UK twin.
        </p>
        <ul className="mt-3 space-y-1 text-sm text-slate-300">
          <li>· Continuous live 15-second UK telemetry — buses, rail and rivers</li>
          <li>· 48-hour historical playback scrubbing along your route</li>
          <li>· Full turn-by-turn navigation with low-bridge HGV routing</li>
        </ul>
        <button
          type="button"
          onClick={onUpgrade}
          disabled={isUpgrading}
          className="mt-4 block w-full rounded-xl bg-sky-600 py-3 text-center font-semibold disabled:opacity-60"
        >
          {isUpgrading ? 'Opening checkout…' : `Unlock Pro — ${priceLabel}`}
        </button>
        <button onClick={onClose} className="mt-3 w-full rounded-xl border border-slate-600 py-2 text-sm">
          Continue with standard navigation
        </button>
      </div>
    </div>
  );
}
