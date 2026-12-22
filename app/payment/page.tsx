import { Suspense } from 'react';
import {
  redirectReferralLocalityIfNeeded,
  type PageSearchParams,
} from '@/app/lib/referralLocalityRedirect';
import PaymentClient from './PaymentClient';

export const metadata = {
  title: 'Payment | KMTCS',
  description: 'Pay for KMTCS training, request a proforma invoice, or ask for a custom quote.',
};

export default async function PaymentPage({
  searchParams,
}: {
  searchParams: Promise<PageSearchParams>;
}) {
  await redirectReferralLocalityIfNeeded({
    pathname: '/payment',
    searchParams: await searchParams,
    skipIfPaymentLink: true,
  });

  return (
    <Suspense
      fallback={
        <main className="container mx-auto max-w-3xl px-4 py-16">
          <p className="text-muted-foreground">Loading payment…</p>
        </main>
      }
    >
      <PaymentClient />
    </Suspense>
  );
}
