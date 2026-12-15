'use client';

import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { loadStripe } from '@stripe/stripe-js';
import { Elements, PaymentElement, useElements, useStripe } from '@stripe/react-stripe-js';
import { toast } from 'sonner';
import { createEnquiry } from '@/app/services/enquiryService';
import { COUNTRY_OPTIONS, findCountry } from '@/app/lib/localityOptions';
import { formatMoney, resolveLocalityMode } from '@/app/lib/trainingPresentation';
import { Button } from '@/app/components/ui/button';
import { Input } from '@/app/components/ui/input';
import { Label } from '@/app/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';

const stripePromise = loadStripe(process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || '');

type PaymentOption = 'pay_now' | 'proforma' | 'quote' | 'custom';

type ContextState = {
  title: string;
  unitAmount: number | null;
  currency: string;
  durationDays: number;
  partnerName?: string | null;
  canPayNow: boolean;
};

function PayNowForm({
  onDone,
}: {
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
          return_url: `${window.location.origin}/success`,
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
        {submitting ? 'Processing…' : 'Pay now'}
      </Button>
    </form>
  );
}

export default function PaymentClient() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const trainingTable = searchParams.get('training_table') || '';
  const trainingId = searchParams.get('training_id') || '';
  const referralCode = (searchParams.get('ref') || '').toUpperCase() || null;
  const mode = resolveLocalityMode(searchParams.get('mode'));

  const [option, setOption] = useState<PaymentOption>(
    mode === 'international' ? 'pay_now' : 'quote'
  );
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [company, setCompany] = useState('');
  const [countryCode, setCountryCode] = useState('MY');
  const [nationality, setNationality] = useState('Malaysian');
  const [phoneLocal, setPhoneLocal] = useState('');
  const [pax, setPax] = useState(1);
  const [hrName, setHrName] = useState('');
  const [hrEmail, setHrEmail] = useState('');
  const [hrPhone, setHrPhone] = useState('');
  const [message, setMessage] = useState('');
  const [context, setContext] = useState<ContextState | null>(null);
  const [loadingContext, setLoadingContext] = useState(true);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const country = findCountry(countryCode);
  const phone = `${country.dial}${phoneLocal.replace(/^\+/, '').replace(/\s+/g, '')}`;

  const needsHr = option === 'proforma' || option === 'quote' || option === 'custom';
  const totalLabel = useMemo(() => {
    if (!context?.unitAmount) return null;
    return formatMoney(context.unitAmount * pax, context.currency);
  }, [context, pax]);

  useEffect(() => {
    const load = async () => {
      if (!trainingTable || !trainingId) {
        setLoadingContext(false);
        return;
      }
      try {
        const res = await fetch(
          `/api/payment-context?training_table=${encodeURIComponent(trainingTable)}&training_id=${encodeURIComponent(trainingId)}&ref=${encodeURIComponent(referralCode || '')}&mode=${mode === 'international' ? 'intl' : 'local'}`
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load payment context');
        setContext(data);
        if (!data.canPayNow && option === 'pay_now') setOption('quote');
      } catch (err) {
        toast.error(err instanceof Error ? err.message : 'Failed to load payment context');
      } finally {
        setLoadingContext(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trainingTable, trainingId, referralCode, mode]);

  useEffect(() => {
    const selected = findCountry(countryCode);
    setNationality(selected.nationality);
  }, [countryCode]);

  const validateBase = () => {
    if (!name.trim() || !email.trim()) {
      toast.error('Name and email are required');
      return false;
    }
    if (!trainingTable || !trainingId) {
      toast.error('Missing training context');
      return false;
    }
    if (needsHr && (!hrName.trim() || !hrEmail.trim())) {
      toast.error('HR name and HR email are required for this option');
      return false;
    }
    return true;
  };

  const startPayNow = async () => {
    if (!validateBase()) return;
    if (!context?.canPayNow) {
      toast.error('Pay Now is not available for this link');
      return;
    }
    setBusy(true);
    try {
      const res = await fetch('/api/create-payment-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          training_table: trainingTable,
          training_id: trainingId,
          referral_code: referralCode,
          mode: 'intl',
          pax,
          customer_name: name,
          customer_email: email,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to start payment');
      setClientSecret(data.clientSecret);
      toast.success('Enter your card details below');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to start payment');
    } finally {
      setBusy(false);
    }
  };

  const submitProforma = async () => {
    if (!validateBase()) return;
    setBusy(true);
    try {
      const res = await fetch('/api/proforma', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          training_table: trainingTable,
          training_id: trainingId,
          referral_code: referralCode,
          mode: 'intl',
          pax,
          name,
          email,
          company,
          hr_name: hrName,
          hr_email: hrEmail,
          hr_phone: hrPhone || phone,
          country: country.name,
          nationality,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to create proforma');

      if (data.pdfBase64 && data.fileName) {
        const link = document.createElement('a');
        link.href = `data:application/pdf;base64,${data.pdfBase64}`;
        link.download = data.fileName;
        link.click();
      }
      toast.success('Proforma created. PDF downloaded.');
      router.push('/thank-you');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Proforma failed');
    } finally {
      setBusy(false);
    }
  };

  const submitQuoteOrCustom = async () => {
    if (!validateBase()) return;
    setBusy(true);
    try {
      const kind = option === 'custom' ? 'custom_training' : 'training_enquiry';
      await createEnquiry({
        name,
        email,
        phone,
        company,
        message:
          message.trim() ||
          (option === 'custom'
            ? `Custom training request (${pax} pax)`
            : `Quote request (${pax} pax)`),
        status: 'new',
        submission_type: kind,
        referral_code: referralCode,
        training_table: trainingTable as 'technical_trainings' | 'non_technical_trainings',
        training_id: trainingId,
        training_title: context?.title || null,
        hr_name: hrName,
        hr_email: hrEmail,
        hr_phone: hrPhone || null,
        country: country.name,
        nationality,
        locality_mode: mode,
        pax,
        commission_status: referralCode ? 'commission_pending' : null,
        require_hr: true,
      });
      toast.success('Request submitted');
      router.push('/thank-you');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setBusy(false);
    }
  };

  if (loadingContext) {
    return (
      <main className="container mx-auto max-w-3xl px-4 py-16">
        <p className="text-muted-foreground">Loading payment…</p>
      </main>
    );
  }

  if (!trainingTable || !trainingId || !context) {
    return (
      <main className="container mx-auto max-w-3xl px-4 py-16">
        <h1 className="text-2xl font-bold">Payment</h1>
        <p className="mt-2 text-muted-foreground">
          Missing training context. Open a payment link from a referral partner or training page.
        </p>
      </main>
    );
  }

  return (
    <main className="container mx-auto max-w-3xl px-4 py-10 lg:py-16">
      <h1 className="text-3xl font-bold tracking-tight text-foreground">Payment</h1>
      <p className="mt-2 text-muted-foreground">
        {context.title}
        {context.partnerName ? ` · via ${context.partnerName}` : null}
      </p>
      <div className="mt-2 text-sm text-slate-600">
        {context.durationDays} days
        {totalLabel ? ` · ${totalLabel} for ${pax} pax` : ' · Quote-based'}
        {referralCode ? ` · Ref ${referralCode}` : null}
      </div>

      <div className="mt-8 grid gap-6 rounded-2xl border border-border/70 bg-white p-6 shadow-sm">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label htmlFor="name">Name</Label>
            <Input id="name" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>
          <div className="space-y-2 sm:col-span-2">
            <Label htmlFor="company">Company</Label>
            <Input id="company" value={company} onChange={(e) => setCompany(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Country</Label>
            <Select value={countryCode} onValueChange={setCountryCode}>
              <SelectTrigger>
                <SelectValue placeholder="Country" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRY_OPTIONS.map((c) => (
                  <SelectItem key={c.code} value={c.code}>
                    {c.name} ({c.dial})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label>Nationality</Label>
            <Select value={nationality} onValueChange={setNationality}>
              <SelectTrigger>
                <SelectValue placeholder="Nationality" />
              </SelectTrigger>
              <SelectContent>
                {COUNTRY_OPTIONS.map((c) => (
                  <SelectItem key={`nat-${c.code}`} value={c.nationality}>
                    {c.nationality}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="phone">Phone</Label>
            <div className="flex gap-2">
              <span className="inline-flex items-center rounded-md border px-3 text-sm text-slate-600">
                {country.dial}
              </span>
              <Input
                id="phone"
                value={phoneLocal}
                onChange={(e) => setPhoneLocal(e.target.value)}
                placeholder="Phone number"
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="pax">Pax</Label>
            <Input
              id="pax"
              type="number"
              min={1}
              max={250}
              value={pax}
              onChange={(e) => setPax(Math.max(1, Number(e.target.value) || 1))}
            />
          </div>
        </div>

        <div className="space-y-2">
          <Label>Payment option</Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {(
              [
                ['pay_now', 'Pay now', context.canPayNow],
                ['proforma', 'Proforma invoice', context.canPayNow],
                ['quote', 'Request quote', true],
                ['custom', 'Custom training', true],
              ] as const
            ).map(([value, label, enabled]) => (
              <button
                key={value}
                type="button"
                disabled={!enabled}
                onClick={() => {
                  setOption(value);
                  setClientSecret(null);
                }}
                className={`rounded-xl border px-4 py-3 text-left text-sm font-medium transition ${
                  option === value
                    ? 'border-blue-600 bg-blue-50 text-blue-800'
                    : 'border-slate-200 hover:bg-slate-50'
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {needsHr ? (
          <div className="grid gap-4 rounded-xl border border-amber-200 bg-amber-50/50 p-4 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <p className="text-sm font-medium text-amber-900">
                HR details required for approval / quote workflows
              </p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="hrName">HR name</Label>
              <Input id="hrName" value={hrName} onChange={(e) => setHrName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="hrEmail">HR email</Label>
              <Input
                id="hrEmail"
                type="email"
                value={hrEmail}
                onChange={(e) => setHrEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label htmlFor="hrPhone">HR phone</Label>
              <Input id="hrPhone" value={hrPhone} onChange={(e) => setHrPhone(e.target.value)} />
            </div>
          </div>
        ) : null}

        {(option === 'quote' || option === 'custom') && (
          <div className="space-y-2">
            <Label htmlFor="message">Message</Label>
            <textarea
              id="message"
              className="min-h-[100px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={
                option === 'custom'
                  ? 'Describe the customisation you need…'
                  : 'Any notes for your quote…'
              }
            />
          </div>
        )}

        {option === 'pay_now' && !clientSecret ? (
          <Button onClick={startPayNow} disabled={busy} className="w-full">
            {busy ? 'Preparing…' : `Continue to card payment${totalLabel ? ` (${totalLabel})` : ''}`}
          </Button>
        ) : null}

        {option === 'pay_now' && clientSecret ? (
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <PayNowForm onDone={() => undefined} />
          </Elements>
        ) : null}

        {option === 'proforma' ? (
          <Button onClick={submitProforma} disabled={busy} className="w-full">
            {busy ? 'Creating…' : `Download proforma${totalLabel ? ` (${totalLabel})` : ''}`}
          </Button>
        ) : null}

        {option === 'quote' || option === 'custom' ? (
          <Button onClick={submitQuoteOrCustom} disabled={busy} className="w-full">
            {busy ? 'Submitting…' : option === 'custom' ? 'Request custom training' : 'Request quote'}
          </Button>
        ) : null}
      </div>
    </main>
  );
}
