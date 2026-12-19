import type { Metadata } from 'next';
import Pricing from '@/components/Pricing';

export const metadata: Metadata = {
  title: 'Pricing — SolidMaps',
  description:
    'Commercial HGV routing without per-request vendor taxes. Driver, fleet and developer API plans on dedicated bare-metal routing across Great Britain and Ireland.',
  alternates: { canonical: '/pricing' },
};

export default function PricingPage() {
  return <Pricing />;
}
