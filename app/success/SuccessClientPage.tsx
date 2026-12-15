'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';

type PaymentSummary = {
  id: string;
  amount_total: number | null;
  currency: string | null;
  customer_email?: string | null;
  product_name?: string | null;
  source: 'checkout' | 'payment_intent';
};

function formatPaidAmount(amountTotal: number | null | undefined, currency: string | null | undefined) {
  const code = (currency || 'myr').toUpperCase();
  const value = (amountTotal || 0) / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
    }).format(value);
  } catch {
    return `${code} ${value.toFixed(2)}`;
  }
}

export default function SuccessClientPage() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get('session_id');
  const paymentIntentId = searchParams.get('payment_intent');
  const [summary, setSummary] = useState<PaymentSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sessionId && !paymentIntentId) {
      setLoading(false);
      return;
    }

    const fetchPayment = async () => {
      try {
        if (paymentIntentId) {
          const res = await fetch(`/api/confirm-payment?payment_intent=${encodeURIComponent(paymentIntentId)}`);
          if (!res.ok) throw new Error('Failed to confirm payment');
          const data = await res.json();
          if (data.status !== 'succeeded') {
            throw new Error(`Payment status: ${data.status}`);
          }
          setSummary({
            id: data.id,
            amount_total: data.amount_total,
            currency: data.currency,
            customer_email: data.customer_email,
            product_name: data.product_name,
            source: 'payment_intent',
          });
          return;
        }

        const res = await fetch(`/api/get-payment-details?session_id=${sessionId}`);
        if (!res.ok) throw new Error('Failed to fetch payment details');
        const sessionData = await res.json();
        setSummary({
          id: sessionData.id,
          amount_total: sessionData.amount_total,
          currency: sessionData.currency,
          customer_email: sessionData.customer_details?.email || null,
          product_name: null,
          source: 'checkout',
        });
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Payment verification failed');
      } finally {
        setLoading(false);
      }
    };

    fetchPayment();
  }, [sessionId, paymentIntentId]);

  if (loading) return null;

  if (error) {
    return (
      <Card className="max-w-2xl mx-auto border-destructive/30">
        <CardContent className="p-8 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">Payment Verification Failed</h1>
          <p className="text-destructive">{error}</p>
        </CardContent>
      </Card>
    );
  }

  if (!summary) {
    return (
      <Card className="max-w-2xl mx-auto">
        <CardContent className="p-8 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-2">No Session Found</h1>
          <p className="text-muted-foreground">
            If you completed payment, check your email for confirmation.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="max-w-2xl mx-auto border-border/70 shadow-sm">
      <CardContent className="p-8 text-center">
        <Badge variant="outline" className="mb-4">
          Payment Success
        </Badge>
        <h1 className="text-3xl font-bold text-foreground mb-2">Payment Successful</h1>
        <p className="text-muted-foreground mb-6">
          Thank you for your purchase.
          {summary.customer_email
            ? ` A confirmation email has been sent to ${summary.customer_email}.`
            : null}
        </p>
        <div className="text-left bg-muted/40 p-4 rounded-md space-y-1">
          {summary.product_name ? (
            <p>
              <strong>Item:</strong> {summary.product_name}
            </p>
          ) : null}
          <p>
            <strong>Amount Paid:</strong> {formatPaidAmount(summary.amount_total, summary.currency)}
          </p>
          <p>
            <strong>Transaction ID:</strong> {summary.id}
          </p>
        </div>
        <Button asChild className="mt-8">
          <Link href="/">Back to Homepage</Link>
        </Button>
      </CardContent>
    </Card>
  );
}
