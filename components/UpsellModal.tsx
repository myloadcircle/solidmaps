'use client';

import { useState } from 'react';
import { api } from '@/lib/api';

interface UpsellModalProps {
  feature: string | null;
  onClose: () => void;
}

export default function UpsellModal({ feature, onClose }: UpsellModalProps) {
  const [truckId, setTruckId] = useState('');
  const [state, setState] = useState<'idle' | 'busy' | 'ok' | 'error'>('idle');
  const [msg, setMsg] = useState<string | null>(null);
  const [checkout, setCheckout] = useState<'idle' | 'busy' | 'error'>('idle');

  if (!feature) return null;

  // The worker attaches the signed-in user (or lets Stripe collect the email) and returns a hosted URL.
  const startCheckout = () => {
    setCheckout('busy');
    api
      .createCheckout({ planId: 'solo_pro', returnUrl: window.location.origin })
      .then((res) => {
        window.location.href = res.checkoutUrl;
      })
      .catch(() => setCheckout('error'));
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-xl font-bold">Go Pro</h2>
        <p className="mt-2 text-sm text-slate-300">{feature}</p>
        <ul className="mt-3 space-y-1 text-sm text-slate-300">
          <li>· Truck routing with bridge-height and weight-limit warnings</li>
          <li>· Live parking data around your destination (OpenStreetMap)</li>
          <li>· ULEZ / LEZ compliance warnings across the UK</li>
        </ul>
        <p className="mt-3 text-xs text-slate-500">
          Height and weight limits are flagged as warnings; routes avoid them only where the
          underlying OpenStreetMap data supports it.
        </p>

        <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800/60 p-3">
          <p className="text-xs font-semibold text-slate-300">Already Pro on TruckRoute?</p>
          <div className="mt-2 flex gap-2">
            <input
              value={truckId}
              onChange={(e) => {
                setTruckId(e.target.value);
                setState('idle');
                setMsg(null);
              }}
              placeholder="Your TruckRoute account ID or email"
              aria-label="TruckRoute account ID"
              className="min-w-0 flex-1 rounded-lg border border-slate-600 bg-slate-900 px-2.5 py-2 text-xs text-slate-200 placeholder:text-slate-500"
            />
            <button
              type="button"
              disabled={state === 'busy' || truckId.trim().length === 0}
              onClick={() => {
                setState('busy');
                setMsg(null);
                api
                  .exchangeTruckroute(truckId.trim())
                  .then(() => {
                    setState('ok');
                    setMsg('Pro unlocked — reload to see it.');
                    setTimeout(onClose, 1600);
                  })
                  .catch((err: unknown) => {
                    setState('error');
                    setMsg(err instanceof Error ? err.message : 'Exchange failed');
                  });
              }}
              className="shrink-0 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {state === 'busy' ? 'Checking…' : 'Use it here'}
            </button>
          </div>
          {msg && (
            <p className={'mt-2 text-xs ' + (state === 'ok' ? 'text-emerald-400' : 'text-rose-400')} role="status">
              {msg}
            </p>
          )}
          <p className="mt-2 text-[11px] text-slate-500">
            We check your TruckRoute subscription with RevenueCat and unlock SolidMaps Pro for the
            matching period. No payment is taken here.
          </p>
        </div>

        <button
          type="button"
          onClick={startCheckout}
          disabled={checkout === 'busy'}
          className="mt-4 block w-full rounded-xl bg-sky-600 py-3 text-center font-semibold disabled:opacity-60"
        >
          {checkout === 'busy' ? 'Opening checkout…' : 'Upgrade now'}
        </button>
        {checkout === 'error' && (
          <p className="mt-2 text-center text-xs text-rose-400" role="alert">
            Could not open checkout — please try again.
          </p>
        )}
        <button onClick={onClose} className="mt-3 w-full rounded-xl border border-slate-600 py-2 text-sm">
          Maybe later
        </button>
      </div>
    </div>
  );
}
