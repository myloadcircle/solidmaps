import {
  FLEET_MAX_VEHICLES,
  FLEET_MIN_VEHICLES,
  PLANS,
  formatGBPFromMinor,
  planQuoteMinor,
} from '@/shared/plans';

/**
 * Compact, map-first pricing teaser for the landing page. It sits BELOW the
 * full-viewport map so the primary viewport and every map control stay
 * unobstructed — the section is discovered by scrolling, never overlaid.
 *
 * Consumer / fleet tiers only (Free Preview, Solo Driver Pro, Small Fleet).
 * The developer API and x402 surfaces deliberately stay off `/` and live on
 * `/pricing`. Every card CTA routes to `/pricing`.
 */

const FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900';

interface HomePlanCardProps {
  name: string;
  price: string;
  unit: string;
  badge?: string;
  subline?: string;
  features: string[];
  cta: string;
  highlighted?: boolean;
}

function HomePlanCard({ name, price, unit, badge, subline, features, cta, highlighted }: HomePlanCardProps) {
  return (
    <div
      className={`flex min-w-0 flex-col rounded-2xl border bg-slate-900/70 p-5 ${
        highlighted ? 'border-sky-500/60 ring-1 ring-sky-500/40' : 'border-slate-700'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <h3 className="text-base font-semibold text-slate-100">{name}</h3>
        {badge && (
          <span className="shrink-0 rounded-full bg-amber-400 px-2 py-0.5 text-[11px] font-bold uppercase text-slate-900">
            {badge}
          </span>
        )}
      </div>

      <p className="mt-3 flex items-baseline gap-1">
        <span className="text-3xl font-bold tracking-tight text-slate-100">{price}</span>
        <span className="text-xs text-slate-400">{unit}</span>
      </p>
      {subline && <p className="mt-1 text-xs text-slate-400">{subline}</p>}

      <ul className="mt-4 flex-1 space-y-1.5 text-sm text-slate-300">
        {features.map((feature) => (
          <li key={feature} className="flex gap-2">
            <span className="text-sky-400" aria-hidden="true">
              ·
            </span>
            <span className="min-w-0">{feature}</span>
          </li>
        ))}
      </ul>

      <a
        href="/pricing"
        className={`mt-5 block w-full rounded-xl bg-sky-600 py-3 text-center text-sm font-semibold text-white transition-colors hover:bg-sky-500 ${FOCUS}`}
      >
        {cta}
      </a>
    </div>
  );
}

export default function HomePricing() {
  const free = PLANS.free;
  const solo = PLANS.solo_pro;
  const fleet = PLANS.fleet;

  const soloMonthly = formatGBPFromMinor(solo.amountMinor); // £9.99
  const soloLifetime = formatGBPFromMinor(solo.lifetimeAmountMinor ?? solo.amountMinor); // £59.99
  const fleetPerVehicle = formatGBPFromMinor(fleet.amountMinor); // £19.99
  const fleetMin = formatGBPFromMinor(planQuoteMinor(fleet, FLEET_MIN_VEHICLES)); // £99.95
  const fleetMax = formatGBPFromMinor(planQuoteMinor(fleet, FLEET_MAX_VEHICLES)); // £499.75

  return (
    <section
      aria-labelledby="home-pricing-heading"
      className="border-t border-slate-800 bg-slate-950 px-4 py-12 font-sans text-slate-100 sm:py-16"
    >
      <div className="mx-auto w-full max-w-5xl">
        <header className="text-center">
          <p className="text-xs font-semibold uppercase tracking-widest text-sky-400">Plans</p>
          <h2
            id="home-pricing-heading"
            className="mt-3 text-balance text-2xl font-bold tracking-tight sm:text-3xl"
          >
            HGV routing, priced per driver
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-sm text-slate-400">
            Driver and fleet plans in GBP — commercial HGV routing with no per-request vendor taxes.
          </p>
        </header>

        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <HomePlanCard
            name={free.name}
            price="£0"
            unit="free forever"
            features={['Standard route previews', 'Basic map & postcode lookup', 'No HGV dimension overrides']}
            cta={free.cta}
          />
          <HomePlanCard
            name={solo.name}
            price={soloMonthly}
            unit="/ month"
            subline={`or ${soloLifetime} Lifetime`}
            badge="Most Popular"
            highlighted
            features={['HGV height, weight & width routing', 'Low-bridge & restriction warnings', 'Multi-stop runs across GB & Ireland']}
            cta={solo.cta}
          />
          <HomePlanCard
            name={fleet.name}
            price={fleetPerVehicle}
            unit="/ vehicle / month"
            subline={`From ${fleetMin}/mo for ${FLEET_MIN_VEHICLES} vehicles to ${fleetMax}/mo for ${FLEET_MAX_VEHICLES}`}
            features={['Multi-vehicle dispatch', 'Saved depot profiles', 'Shared vehicle dimensions']}
            cta={fleet.cta}
          />
        </div>

        <div className="mt-6 flex flex-col items-center gap-3 text-center">
          <p className="text-xs text-slate-500">GB &amp; Ireland live · Europe &amp; Rest of World upcoming</p>
          <a
            href="/pricing"
            className={`rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-200 transition-colors hover:border-slate-500 hover:text-slate-100 ${FOCUS}`}
          >
            See full pricing
          </a>
        </div>
      </div>
    </section>
  );
}
