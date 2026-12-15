import type { Metadata } from 'next';
import Link from 'next/link';
import { Suspense } from 'react';
import SuccessClientPage from './SuccessClientPage';
import { PaymentVerificationSkeleton } from '@/app/components/skeletons/PageSkeletons';

const SITE_URL = 'https://www.kmtcs.com.my';

export const metadata: Metadata = {
  title: 'Payment Successful',
  description:
    'Thank you for your payment to KM Training & Consulting Services (KMTCS). Your transaction confirmation and next steps.',
  alternates: {
    canonical: `${SITE_URL}/success`,
  },
  openGraph: {
    title: 'Payment Successful | KMTCS',
    description: 'Thank you for your purchase from KMTCS.',
    url: `${SITE_URL}/success`,
    siteName: 'KMTCS',
    locale: 'en_MY',
    type: 'website',
  },
};

function Loading() {
  return <PaymentVerificationSkeleton />;
}

export default function SuccessPageContainer() {
  return (
    <main className="min-h-screen bg-background">
      <div className="sr-only">
        <h1>Payment Successful</h1>
        <p>
          Thank you for your payment to KM Training &amp; Consulting Services (KMTCS). We appreciate your trust in our
          training and consulting programmes. Your transaction helps us continue delivering accredited professional
          development for corporate and government teams across Malaysia. If you completed checkout, you should receive a
          confirmation email shortly with your receipt and enrolment details. Our team reviews every registration and
          will contact you if any additional information is required before your scheduled programme begins.
        </p>
        <p>
          KMTCS is registered with SSM, HRD Corp, SMECorp, and the Ministry of Finance (MoF). For questions about your
          booking, invoices, or programme schedules, please reach out through our contact page and include your
          transaction reference when available.
        </p>
        <p>
          <Link href="/contact">Contact KMTCS</Link>
        </p>
        <p>
          <Link href="/">Return to the KMTCS homepage</Link>
        </p>
        <p>
          <Link href="/services">Explore our training and consulting services</Link>
        </p>
      </div>
      <div className="container mx-auto px-4 py-16 text-center">
        <Suspense fallback={<Loading />}>
          <SuccessClientPage />
        </Suspense>
      </div>
    </main>
  );
}