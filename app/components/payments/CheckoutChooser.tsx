'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { toast } from 'sonner';
import { Button } from '@/app/components/ui/button';
import { formatMoney } from '@/app/lib/trainingPresentation';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '');

type QuoteSummary = {
  quoteId: string;
  displayCurrency: string;
  displayAmount: number;
  chargeAmount: number;
  chargeCurrency: string;
  expiresAt: string;
  fxRate?: number | null;
};

export type CheckoutBinding = {
  payment_link_id?: string;
  training_table?: string;
  training_id?: string;
  referral_code?: string | null;
  mode?: string;
  pax?: number;
  consulting_service_id?: string;
};

type CheckoutMethods = {
  curlecAvailable: boolean;
  stripeAvailable: boolean;
  curlecKeyId: string | null;
  defaultMethod: 'curlec' | 'stripe';
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function StripePayForm({
  quoteId,
  onDone,
}: {
  quoteId: string;
  onDone: () => void;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setSubmitting(true);
    try {
      const { error } = await stripe.confirmPayment({
        elements,
        confirmParams: {
          return_url: `${window.location.origin}/success?quote_id=${encodeURIComponent(quoteId)}`,
        },
      });
      if (error) {
        toast.error(error.message || 'Payment failed');
        setSubmitting(false);
        return;
      }
      onDone();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payment failed');
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <PaymentElement />
      <Button type="submit" disabled={!stripe || submitting} className="w-full">
        {submitting ? 'Processing…' : 'Pay with Stripe'}
      </Button>
    </form>
  );
}

async function loadRazorpayScript() {
  if (window.Razorpay) return;
  await new Promise<void>((resolve, reject) => {
    const existing = document.querySelector('script[data-curlec-checkout="true"]');
    if (existing) {
      existing.addEventListener('load', () => resolve());
      existing.addEventListener('error', () => reject(new Error('Failed to load Curlec checkout')));
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.dataset.curlecCheckout = 'true';
    script.onload = () => resolve();
    script.onerror = () => reject(new Error('Failed to load Curlec checkout'));
    document.body.appendChild(script);
  });
}

export default function CheckoutChooser({
  quote,
  customerName,
  customerEmail,
  checkout,
  onQuoteExpired,
}: {
  quote: QuoteSummary;
  customerName: string;
  customerEmail: string;
  checkout: CheckoutBinding;
  onQuoteExpired?: () => void;
}) {
  const [methods, setMethods] = useState<CheckoutMethods | null>(null);
  const [method, setMethod] = useState<'curlec' | 'stripe'>('curlec');
  const [busy, setBusy] = useState(false);
  const [clientSecret, setClientSecret] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      const res = await fetch('/api/checkout-methods');
      const data = (await res.json()) as CheckoutMethods;
      setMethods(data);
      setMethod(data.curlecAvailable ? 'curlec' : 'stripe');
    };
    load().catch(() => {
      setMethods({
        curlecAvailable: false,
        stripeAvailable: true,
        curlecKeyId: null,
        defaultMethod: 'stripe',
      });
      setMethod('stripe');
    });
  }, []);

  const startCurlec = async () => {
    setBusy(true);
    try {
      await loadRazorpayScript();
      const res = await fetch('/api/create-curlec-order', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quote_id: quote.quoteId,
          customer_name: customerName,
          customer_email: customerEmail,
          ...checkout,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (String(data.error || '').toLowerCase().includes('expired')) {
          onQuoteExpired?.();
        }
        throw new Error(data.error || 'Unable to start Curlec checkout');
      }
      if (!window.Razorpay) throw new Error('Curlec checkout is unavailable');

      const razorpayCheckout = new window.Razorpay({
        key: data.keyId,
        amount: data.amount,
        currency: 'MYR',
        name: 'KMTCS',
        description: data.title || 'Payment',
        order_id: data.orderId,
        prefill: {
          name: customerName,
          email: customerEmail,
        },
        handler: async (response: {
          razorpay_payment_id: string;
          razorpay_order_id: string;
          razorpay_signature: string;
        }) => {
          const confirm = await fetch('/api/confirm-curlec', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              quote_id: quote.quoteId,
              ...response,
            }),
          });
          const confirmed = await confirm.json();
          if (!confirm.ok) {
            toast.error(confirmed.error || 'Curlec confirmation failed');
            return;
          }
          const params = new URLSearchParams({
            quote_id: quote.quoteId,
            razorpay_payment_id: response.razorpay_payment_id,
            razorpay_order_id: response.razorpay_order_id,
            razorpay_signature: response.razorpay_signature,
          });
          window.location.href = `/success?${params.toString()}`;
        },
      });
      razorpayCheckout.open();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to start Curlec checkout');
    } finally {
      setBusy(false);
    }
  };

  const startStripe = async () => {
    setBusy(true);
    try {
      const res = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          quote_id: quote.quoteId,
          customer_name: customerName,
          customer_email: customerEmail,
          ...checkout,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (String(data.error || '').toLowerCase().includes('expired')) {
          onQuoteExpired?.();
        }
        throw new Error(data.error || 'Unable to start Stripe checkout');
      }
      setClientSecret(data.clientSecret);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to start Stripe checkout');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
      <div className="space-y-1 text-sm text-slate-700">
        {quote.displayCurrency === 'usd' ? (
          <p>
            Course price: <strong>{formatMoney(quote.displayAmount, 'usd')}</strong>
          </p>
        ) : null}
        <p>
          Amount charged: <strong>{formatMoney(quote.chargeAmount, 'myr')}</strong>
        </p>
        <p className="text-xs text-slate-500">
          Quote locked until {new Date(quote.expiresAt).toLocaleTimeString('en-GB')}
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          disabled={!methods?.curlecAvailable}
          onClick={() => {
            setMethod('curlec');
            setClientSecret(null);
          }}
          className={`rounded-xl border px-4 py-3 text-left text-sm font-medium ${
            method === 'curlec' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white'
          } disabled:cursor-not-allowed disabled:opacity-40`}
        >
          Razorpay Curlec
          <span className="mt-1 block text-xs font-normal text-slate-500">
            {methods?.curlecAvailable ? 'Preferred method' : 'Currently unavailable'}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMethod('stripe');
            setClientSecret(null);
          }}
          className={`rounded-xl border px-4 py-3 text-left text-sm font-medium ${
            method === 'stripe' ? 'border-blue-600 bg-blue-50 text-blue-800' : 'border-slate-200 bg-white'
          }`}
        >
          Stripe
          <span className="mt-1 block text-xs font-normal text-slate-500">Alternate card checkout</span>
        </button>
      </div>

      {method === 'curlec' ? (
        <Button onClick={startCurlec} disabled={busy || !methods?.curlecAvailable} className="w-full">
          {busy ? 'Preparing…' : `Pay with Curlec (${formatMoney(quote.chargeAmount, 'myr')})`}
        </Button>
      ) : null}

      {method === 'stripe' && !clientSecret ? (
        <Button onClick={startStripe} disabled={busy} variant="outline" className="w-full">
          {busy ? 'Preparing…' : `Pay with Stripe (${formatMoney(quote.chargeAmount, 'myr')})`}
        </Button>
      ) : null}

      {method === 'stripe' && clientSecret ? (
        <Elements stripe={stripePromise} options={{ clientSecret }}>
          <StripePayForm quoteId={quote.quoteId} onDone={() => undefined} />
        </Elements>
      ) : null}
    </div>
  );
}
