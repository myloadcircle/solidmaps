'use client';

import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '@/lib/auth';
import { api, type ApiKeySummary } from '@/lib/api';
import {
  DEVELOPER_PLAN_IDS,
  DRIVER_PLAN_IDS,
  FLEET_MAX_VEHICLES,
  FLEET_MIN_VEHICLES,
  PLANS,
  PRICING_COVERAGE_NOTE,
  PRICING_HEADLINE,
  PRICING_SUBHEAD,
  X402,
  clampVehicleQuantity,
  formatGBPFromMinor,
  planQuoteMinor,
  tierLabel,
  x402CurlSample,
  type BillingCycle,
  type PlanDefinition,
} from '@/shared/plans';

type Track = 'driver' | 'developer';

const cardShell = 'flex flex-col rounded-2xl border bg-slate-900/70 p-6';
const ctaShell =
  'mt-6 block w-full rounded-xl py-3 text-center text-sm font-semibold transition-colors disabled:opacity-60';

export default function Pricing() {
  const { user } = useAuth();
  const [track, setTrack] = useState<Track>('driver');
  const [cycle, setCycle] = useState<BillingCycle>('monthly');
  const [vehicles, setVehicles] = useState(FLEET_MIN_VEHICLES);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [showX402, setShowX402] = useState(false);

  // The Monthly / Lifetime switch belongs to the driver track (Solo Driver Pro); reset it
  // when the developer track is active so its prices never mislead.
  useEffect(() => {
    if (track !== 'driver') setCycle('monthly');
  }, [track]);

  const startCheckout = async (plan: PlanDefinition, billingCycle: BillingCycle) => {
    setError(null);
    setBusyPlan(plan.id);
    try {
      const res = await api.createCheckout({
        planId: plan.id,
        billingCycle,
        quantity: plan.perVehicle ? clampVehicleQuantity(vehicles) : undefined,
        returnUrl: window.location.origin,
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setBusyPlan(null);
      setError(err instanceof Error ? err.message : 'Could not start checkout right now.');
    }
  };

  const fleetTotal = planQuoteMinor(PLANS.fleet, vehicles);

  return (
    <div className="min-h-dvh bg-slate-900 font-sans text-slate-100">
      <div className="mx-auto max-w-5xl px-4 py-10 sm:py-14">
        <header className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">SolidMaps Pricing</p>
          <h1 className="mt-3 text-balance text-3xl font-bold tracking-tight sm:text-4xl">
            {PRICING_HEADLINE}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm text-slate-400">{PRICING_SUBHEAD}</p>
        </header>

        {/* Segmented track toggle */}
        <div className="mt-8 flex justify-center">
          <div
            role="tablist"
            aria-label="Plan track"
            className="inline-flex rounded-xl border border-slate-700 bg-slate-900 p-1"
          >
            {(['driver', 'developer'] as const).map((id) => (
              <button
                key={id}
                role="tab"
                aria-selected={track === id}
                onClick={() => setTrack(id)}
                className={`rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  track === id ? 'bg-sky-600 text-white' : 'text-slate-300 hover:text-slate-100'
                }`}
              >
                {id === 'driver' ? 'Driver & Fleet' : 'Developer & Agent API'}
              </button>
            ))}
          </div>
        </div>

        {/* Monthly / Lifetime switch — driver track only */}
        {track === 'driver' && (
          <div className="mt-5 flex items-center justify-center gap-3 text-sm">
            <span className={cycle === 'monthly' ? 'font-semibold text-slate-100' : 'text-slate-500'}>Monthly</span>
            <button
              type="button"
              role="switch"
              aria-checked={cycle === 'lifetime'}
              aria-label="Toggle lifetime pricing"
              onClick={() => setCycle((c) => (c === 'monthly' ? 'lifetime' : 'monthly'))}
              className={`relative h-6 w-11 rounded-full transition-colors ${
                cycle === 'lifetime' ? 'bg-sky-600' : 'bg-slate-700'
              }`}
            >
              <span
                className={`absolute top-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                  cycle === 'lifetime' ? 'translate-x-5' : 'translate-x-0.5'
                }`}
              />
            </button>
            <span className={cycle === 'lifetime' ? 'font-semibold text-slate-100' : 'text-slate-500'}>
              Lifetime
            </span>
          </div>
        )}

        {error && (
          <p role="alert" className="mt-6 text-center text-sm text-rose-400">
            {error}
          </p>
        )}

        {/* Track A — Driver & Fleet */}
        {track === 'driver' && (
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {DRIVER_PLAN_IDS.map((id) => {
              const plan = PLANS[id];
              if (plan.perVehicle) {
                return (
                  <PlanCard
                    key={id}
                    plan={plan}
                    amountLabel={formatGBPFromMinor(plan.amountMinor)}
                    unit="/ vehicle / month"
                    busy={busyPlan === plan.id}
                    disabled={Boolean(busyPlan)}
                    onSelect={() => startCheckout(plan, 'monthly')}
                  >
                    <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800/50 p-3">
                      <label htmlFor="fleet-vehicles" className="text-xs font-semibold text-slate-300">
                        Vehicles: {vehicles}
                      </label>
                      <input
                        id="fleet-vehicles"
                        type="range"
                        min={FLEET_MIN_VEHICLES}
                        max={FLEET_MAX_VEHICLES}
                        step={1}
                        value={vehicles}
                        onChange={(e) => setVehicles(clampVehicleQuantity(Number(e.target.value)))}
                        className="mt-2 w-full accent-sky-500"
                      />
                      <p className="mt-1 flex items-baseline gap-1">
                        <span className="text-2xl font-bold text-slate-100">{formatGBPFromMinor(fleetTotal)}</span>
                        <span className="text-xs text-slate-400">/ month total</span>
                      </p>
                    </div>
                  </PlanCard>
                );
              }

              const lifetime = cycle === 'lifetime' && plan.lifetimePlanId != null;
              const amountLabel = lifetime
                ? formatGBPFromMinor(plan.lifetimeAmountMinor ?? plan.amountMinor)
                : formatGBPFromMinor(plan.amountMinor);
              const unit =
                plan.mode === 'subscription'
                  ? lifetime
                    ? 'one-off'
                    : '/ month'
                  : plan.amountMinor === 0
                    ? 'free forever'
                    : '';
              return (
                <PlanCard
                  key={id}
                  plan={plan}
                  amountLabel={amountLabel}
                  unit={unit}
                  badge={plan.highlighted ? 'Most Popular' : undefined}
                  busy={busyPlan === plan.id}
                  disabled={Boolean(busyPlan)}
                  ctaLabel={
                    lifetime ? 'Unlock Lifetime' : plan.mode === null ? 'Start Free' : plan.cta
                  }
                  onSelect={() => {
                    if (plan.mode === null) {
                      window.location.href = '/';
                      return;
                    }
                    void startCheckout(plan, lifetime ? 'lifetime' : 'monthly');
                  }}
                />
              );
            })}
          </div>
        )}

        {/* Track B — Developer & Agent API */}
        {track === 'developer' && (
          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            <PlanCard
              plan={{
                id: 'api_growth',
                name: 'Pay-As-You-Go · x402',
                tagline: 'Metered micropayments — no monthly commitment.',
                features: [
                  'HGV turn-by-turn routing',
                  'Low-bridge & restriction checks',
                  'Isochrones',
                  'Zero monthly commitment',
                ],
                cta: 'View x402 Endpoint',
                highlighted: false,
                listed: true,
                amountMinor: X402.unitPriceMinor,
                currency: 'GBP',
                mode: null,
                track: 'developer',
              }}
              amountLabel={X402.unitDisplay}
              unit="/ route"
              extra={`${X402.bulkDisplay} · pay per call`}
              onSelect={() => setShowX402(true)}
            />
            {DEVELOPER_PLAN_IDS.map((id) => {
              const plan = PLANS[id];
              return (
                <PlanCard
                  key={id}
                  plan={plan}
                  amountLabel={formatGBPFromMinor(plan.amountMinor)}
                  unit="/ month"
                  badge={plan.highlighted ? 'Most Popular' : undefined}
                  busy={busyPlan === plan.id}
                  disabled={Boolean(busyPlan)}
                  onSelect={() => void startCheckout(plan, 'monthly')}
                />
              );
            })}
          </div>
        )}

        {/* Coverage disclaimer */}
        <p className="mx-auto mt-10 max-w-2xl text-center text-xs text-slate-500">{PRICING_COVERAGE_NOTE}</p>

        {!user && (
          <p className="mt-4 text-center text-xs text-slate-500">
            Sign in on the map to attach plans to your account — or check out with any email.
          </p>
        )}
      </div>

      {showX402 && (
        <X402Modal onClose={() => setShowX402(false)} signedIn={Boolean(user)} />
      )}
    </div>
  );
}

interface PlanCardProps {
  plan: PlanDefinition;
  amountLabel: string;
  unit: string;
  badge?: string;
  ctaLabel?: string;
  extra?: string;
  busy?: boolean;
  disabled?: boolean;
  onSelect: () => void;
  children?: ReactNode;
}

function PlanCard({
  plan,
  amountLabel,
  unit,
  badge,
  ctaLabel,
  extra,
  busy,
  disabled,
  onSelect,
  children,
}: PlanCardProps) {
  return (
    <div className={`${cardShell} ${plan.highlighted || badge ? 'border-sky-500/60 ring-1 ring-sky-500/40' : 'border-slate-700'}`}>
      <div className="flex items-start justify-between gap-2">
        <h2 className="text-base font-semibold text-slate-100">{plan.name}</h2>
        {badge && (
          <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-900">
            {badge}
          </span>
        )}
      </div>
      <p className="mt-1 text-xs text-slate-400">{plan.tagline}</p>

      <p className="mt-4 flex items-baseline gap-1">
        <span className="text-3xl font-bold tracking-tight text-slate-100">{amountLabel}</span>
        {unit && <span className="text-xs text-slate-400">{unit}</span>}
      </p>
      {extra && <p className="mt-1 text-xs text-slate-500">{extra}</p>}

      {children}

      <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-300">
        {plan.features.map((f) => (
          <li key={f} className="flex gap-2">
            <span className="text-sky-400" aria-hidden="true">·</span>
            <span>{f}</span>
          </li>
        ))}
      </ul>

      <button type="button" onClick={onSelect} disabled={disabled} className={`${ctaShell} bg-sky-600 text-white hover:bg-sky-500`}>
        {busy ? 'Opening checkout…' : ctaLabel ?? plan.cta}
      </button>
    </div>
  );
}

function X402Modal({ onClose, signedIn }: { onClose: () => void; signedIn: boolean }) {
  const [keys, setKeys] = useState<ApiKeySummary[] | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    api
      .apiKeys()
      .then((res) => setKeys(res.keys))
      .catch(() => setKeys(null));
  }, [signedIn]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="x402 quick start"
        className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 className="text-lg font-bold">x402 quick start</h2>
        <p className="mt-1 text-sm text-slate-400">
          {X402.unitDisplay} per route · {X402.bulkDisplay}. No monthly commitment — pay per call.
        </p>

        <dl className="mt-4 space-y-1 text-xs">
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">Endpoint</dt>
            <dd className="break-all font-mono text-slate-300">{X402.routeEndpoint}</dd>
          </div>
          <div className="flex gap-2">
            <dt className="w-20 shrink-0 text-slate-500">Gate</dt>
            <dd className="break-all font-mono text-slate-300">{X402.gateUrl}</dd>
          </div>
        </dl>

        <p className="mt-4 text-xs font-semibold text-slate-300">Sample HGV request</p>
        <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-700 bg-slate-950 p-3 text-[11px] leading-relaxed text-slate-300">
          <code>{x402CurlSample()}</code>
        </pre>

        <p className="mt-4 text-xs font-semibold text-slate-300">x402 payment headers</p>
        <ul className="mt-2 space-y-1 text-xs text-slate-400">
          <li>
            · Send your scoped key in <code className="font-mono text-slate-300">X-API-Key</code>.
          </li>
          <li>
            · Attach the micropayment proof in{' '}
            <code className="font-mono text-slate-300">{X402.paymentRequestHeader}</code> (base64 x402 payload).
          </li>
          <li>
            · Without a key or payment the API replies <code className="font-mono text-slate-300">402</code> with{' '}
            <code className="font-mono text-slate-300">{X402.paymentResponseHeader}</code>,{' '}
            <code className="font-mono text-slate-300">X-402-Price</code> and{' '}
            <code className="font-mono text-slate-300">X-402-Payment-Endpoint</code> so your client can settle and retry.
          </li>
          <li>
            · Monthly quota headers (<code className="font-mono text-slate-300">X-Quota-Limit</code>,{' '}
            <code className="font-mono text-slate-300">X-Quota-Used</code>,
            <code className="font-mono text-slate-300">X-Quota-Reset</code>) are returned on every metered call.
          </li>
        </ul>

        {signedIn && (
          <div className="mt-4 rounded-xl border border-slate-700 bg-slate-800/50 p-3">
            <p className="text-xs font-semibold text-slate-300">Your API keys</p>
            {keys === null ? (
              <p className="mt-1 text-xs text-slate-500">No active metered key on this account yet.</p>
            ) : (
              <ul className="mt-1 space-y-1 text-xs text-slate-400">
                {keys.map((k) => (
                  <li key={k.key} className="flex items-center justify-between gap-2">
                    <code className="font-mono text-slate-300">{k.key_prefix}…</code>
                    <span>
                      {tierLabel(k.tier)} · {k.used.toLocaleString()}/{k.quota.toLocaleString()} used
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full rounded-xl border border-slate-600 py-2 text-sm text-slate-200 hover:border-slate-500"
        >
          Close
        </button>
      </div>
    </div>
  );
}
