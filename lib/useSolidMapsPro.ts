'use client';

import { useCallback, useEffect, useState } from 'react';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { isPaidTier } from '@/shared/plans';

/** Shown until the Worker reports the real label from its Stripe price. */
const FALLBACK_PRICE_LABEL = '£9.99/month';

export interface SolidMapsProState {
  /** True when Pro is active — from the signed-in user or a hydrated entitlement token. */
  isPro: boolean;
  /** Human-readable price for the upgrade CTA. */
  priceLabel: string;
  /** True while a checkout round-trip is in flight. */
  isUpgrading: boolean;
  /** Begin the Pro upgrade (Stripe Checkout on web; the native build unlocks via RevenueCat). */
  startUpgrade: () => Promise<void>;
  /** Re-read the entitlement from the Worker, e.g. after returning from checkout. */
  refreshEntitlement: () => Promise<boolean>;
}

/**
 * Unified Pro entitlement + upgrade wiring. Pro state comes from the signed-in user's
 * `subscription_tier`, cross-checked against the Worker's `/billing/entitlement` so a
 * webhook that landed after the last profile load still flips the UI.
 */
export function useSolidMapsPro(): SolidMapsProState {
  const { user, refresh } = useAuth();
  const [priceLabel, setPriceLabel] = useState(FALLBACK_PRICE_LABEL);
  const [entitled, setEntitled] = useState(false);
  const [isUpgrading, setUpgrading] = useState(false);

  const isPro = isPaidTier(user?.subscription_tier) || entitled;

  const refreshEntitlement = useCallback(async (): Promise<boolean> => {
    try {
      const res = await api.billingEntitlement({});
      if (res.priceLabel) setPriceLabel(res.priceLabel);
      if (res.isPro) {
        setEntitled(true);
        if (!isPaidTier(user?.subscription_tier)) await refresh();
      }
      return res.isPro;
    } catch {
      return false;
    }
  }, [refresh, user?.subscription_tier]);

  // Hydrate the price label, and pick up any Pro state the webhook already landed.
  useEffect(() => {
    void refreshEntitlement();
  }, [refreshEntitlement]);

  const startUpgrade = useCallback(async () => {
    setUpgrading(true);
    try {
      const res = await api.createCheckout({
        planId: 'solo_pro',
        returnUrl: window.location.origin,
      });
      window.location.href = res.checkoutUrl;
    } catch (err) {
      setUpgrading(false);
      throw err;
    }
  }, []);

  return { isPro, priceLabel, isUpgrading, startUpgrade, refreshEntitlement };
}
