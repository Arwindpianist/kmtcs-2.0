'use client';

import { useEffect, useState } from 'react';
import { createEnquiry, readReferralCodeFromLocation } from '@/app/services/enquiryService';
import { logger } from '@/app/lib/logger';
import ServiceDetailShell, {
  ServiceInfoCard,
} from '@/app/components/services/ServiceDetailShell';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import CheckoutChooser from '@/app/components/payments/CheckoutChooser';

interface ConsultingService {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: number | null;
  objectives: string[];
  service_contents: string;
  target_audience: string;
  methodology: string;
  deliverables: string[];
  status: boolean;
  created_at: string;
}

const fieldClass =
  'w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring';

export default function ConsultingClient({ service }: { service: ConsultingService }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    message: '',
    status: 'new' as const,
  });
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');
  const [referralCode, setReferralCode] = useState<string | null>(null);
  const [checkoutQuote, setCheckoutQuote] = useState<{
    quoteId: string;
    displayCurrency: string;
    displayAmount: number;
    chargeAmount: number;
    chargeCurrency: string;
    expiresAt: string;
  } | null>(null);
  const [checkoutBusy, setCheckoutBusy] = useState(false);

  useEffect(() => {
    setReferralCode(readReferralCodeFromLocation());
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const inquiryMessage = `
        Consulting Inquiry: ${service.title}
        ---------------------------------
        ${formData.message}
      `;

      await createEnquiry({
        ...formData,
        message: inquiryMessage,
        status: 'new',
      });
      setStatus('success');
      setFormData({
        name: '',
        email: '',
        phone: '',
        company: '',
        message: '',
        status: 'new',
      });
    } catch (error) {
      logger.error('Error submitting enquiry:', error);
      setStatus('error');
      setErrorMessage('Failed to send message. Please try again later.');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handlePayment = async () => {
    if (!service.price) return;
    if (!formData.name.trim() || !formData.email.trim()) {
      setErrorMessage('Enter your name and email before paying.');
      setStatus('error');
      return;
    }

    setCheckoutBusy(true);
    try {
      const response = await fetch('/api/payment-quotes', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          consulting_service_id: service.id,
          customer_name: formData.name,
          customer_email: formData.email,
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        throw new Error(data.error || 'Unable to start checkout');
      }
      setCheckoutQuote({
        quoteId: data.quoteId,
        displayCurrency: data.displayCurrency,
        displayAmount: data.displayAmount,
        chargeAmount: data.chargeAmount,
        chargeCurrency: data.chargeCurrency,
        expiresAt: data.expiresAt,
      });
    } catch (error) {
      logger.error('Error creating checkout quote:', error);
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Unable to start checkout');
    } finally {
      setCheckoutBusy(false);
    }
  };

  const enquiryForm = (
    <div className="space-y-5">
      {service.price ? (
        <div className="space-y-3">
          <p className="text-2xl font-bold text-foreground">RM {service.price.toFixed(2)}</p>
          <Button type="button" className="w-full" size="lg" onClick={handlePayment} disabled={checkoutBusy}>
            {checkoutBusy ? 'Preparing…' : 'Book now'}
          </Button>
          {checkoutQuote ? (
            <CheckoutChooser
              quote={checkoutQuote}
              customerName={formData.name}
              customerEmail={formData.email}
              checkout={{ consulting_service_id: service.id }}
              onQuoteExpired={() => {
                setCheckoutQuote(null);
                setErrorMessage('This payment quote expired. Start checkout again to get a new MYR amount.');
                setStatus('error');
              }}
            />
          ) : (
            <p className="text-xs text-muted-foreground">
              Enter your name and email below, then choose Razorpay Curlec or Stripe.
            </p>
          )}
        </div>
      ) : null}

      {status === 'success' ? (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/80 p-4">
          <h3 className="font-semibold text-emerald-900">Message sent</h3>
          <p className="mt-1 text-sm text-emerald-800">
            Thank you for your inquiry. We will get back to you soon.
          </p>
          <Button className="mt-4" variant="outline" onClick={() => setStatus('idle')}>
            Send another message
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <h3 className="text-lg font-semibold text-foreground">
              {service.price ? 'Have a question?' : 'Request a quote'}
            </h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Share your requirements and we will follow up shortly.
            </p>
          </div>
          <input
            type="text"
            name="name"
            required
            value={formData.name}
            onChange={handleChange}
            className={fieldClass}
            placeholder="Name *"
          />
          <input
            type="email"
            name="email"
            required
            value={formData.email}
            onChange={handleChange}
            className={fieldClass}
            placeholder="Email *"
          />
          <input
            type="tel"
            name="phone"
            value={formData.phone}
            onChange={handleChange}
            className={fieldClass}
            placeholder="Phone (optional)"
          />
          <input
            type="text"
            name="company"
            value={formData.company}
            onChange={handleChange}
            className={fieldClass}
            placeholder="Company (optional)"
          />
          <textarea
            name="message"
            required
            rows={4}
            value={formData.message}
            onChange={handleChange}
            className={fieldClass}
            placeholder="Message *"
          />
          {status === 'error' && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {errorMessage}
            </div>
          )}
          <Button type="submit" className="w-full" size="lg" disabled={status === 'submitting'}>
            {status === 'submitting' ? 'Sending…' : 'Send inquiry'}
          </Button>
        </form>
      )}
    </div>
  );

  return (
    <ServiceDetailShell
      tone="slate"
      backHref="/services/consulting"
      backLabel="All consulting services"
      badgeLabel="Consulting Service"
      title={service.title}
      description={service.description}
      priceLabel={
        service.price ? (
          <span className="text-xl font-bold text-slate-800">RM {service.price.toFixed(2)}</span>
        ) : null
      }
      meta={
        referralCode && service.duration ? (
          <Badge variant="secondary">Duration: {service.duration}</Badge>
        ) : null
      }
      aside={enquiryForm}
    >
      {service.objectives &&
      Array.isArray(service.objectives) &&
      service.objectives.length > 0 ? (
        <ServiceInfoCard title="Service objectives" tone="blue">
          <ul className="space-y-2">
            {service.objectives.map((objective, index) => (
              <li key={index} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-blue-500" />
                <span>{objective}</span>
              </li>
            ))}
          </ul>
        </ServiceInfoCard>
      ) : null}

      {service.target_audience ? (
        <ServiceInfoCard title="Target audience">{service.target_audience}</ServiceInfoCard>
      ) : null}

      {service.deliverables &&
      Array.isArray(service.deliverables) &&
      service.deliverables.length > 0 ? (
        <ServiceInfoCard title="Service deliverables" tone="blue">
          <ul className="space-y-2">
            {service.deliverables.map((deliverable, index) => (
              <li key={index} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-slate-500" />
                <span>{deliverable}</span>
              </li>
            ))}
          </ul>
        </ServiceInfoCard>
      ) : null}

      {service.methodology ? (
        <ServiceInfoCard title="Our approach" tone="amber">
          {service.methodology}
        </ServiceInfoCard>
      ) : null}

      {service.service_contents ? (
        <ServiceInfoCard title="Service contents">{service.service_contents}</ServiceInfoCard>
      ) : null}
    </ServiceDetailShell>
  );
}
