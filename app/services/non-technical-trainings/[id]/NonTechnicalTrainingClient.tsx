'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  createEnquiry,
  persistReferralCode,
  readLocalityModeFromLocation,
  readReferralCodeFromUrl,
} from '@/app/services/enquiryService';
import { logger } from '@/app/lib/logger';
import { buildPaymentPath, formatMoney } from '@/app/lib/trainingPresentation';
import CourseContentsDisplay from '@/app/components/CourseContentsDisplay';
import ServiceDetailShell, {
  ServiceInfoCard,
} from '@/app/components/services/ServiceDetailShell';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';

interface TrainingCourse {
  id: string;
  title: string;
  description: string;
  price: number | null;
  duration: string;
  target_audience: string;
  objectives: string[];
  course_contents: string;
  methodology: string;
  certification: string;
  hrdcorp_approval_no: string;
  status: boolean;
  enable_local?: boolean;
  enable_international?: boolean;
}

type PaymentContextState = {
  unitAmount: number | null;
  currency: string;
  durationDays: number;
  canPayNow: boolean;
  partnerName?: string | null;
};

const TRAINING_TABLE = 'non_technical_trainings' as const;

const fieldClass =
  'w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm text-foreground shadow-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring';

export default function NonTechnicalTrainingClient({ course }: { course: TrainingCourse }) {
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
  const [localityMode, setLocalityMode] = useState<'local' | 'international'>('local');
  const [paymentContext, setPaymentContext] = useState<PaymentContextState | null>(null);
  const [loadingPaymentContext, setLoadingPaymentContext] = useState(false);
  const [intlLinkError, setIntlLinkError] = useState<string | null>(null);

  const isLocal = localityMode === 'local';
  const isIntl = localityMode === 'international';
  const localEnabled = course.enable_local !== false;
  const internationalEnabled = course.enable_international !== false;
  const showHrdcorp = isLocal && localEnabled && Boolean(course.hrdcorp_approval_no?.trim());
  const durationLabel = isLocal
    ? '3 days'
    : `${paymentContext?.durationDays ?? 5} day${(paymentContext?.durationDays ?? 5) === 1 ? '' : 's'}`;

  useEffect(() => {
    const urlReferralCode = readReferralCodeFromUrl();
    if (urlReferralCode) persistReferralCode(urlReferralCode);
    setReferralCode(urlReferralCode);
    setLocalityMode(readLocalityModeFromLocation());
  }, []);

  useEffect(() => {
    if (isIntl && !internationalEnabled) {
      setPaymentContext(null);
      setIntlLinkError('This international training link is unavailable.');
      setLoadingPaymentContext(false);
      return;
    }
    if (!isIntl || !referralCode) {
      setPaymentContext(null);
      setIntlLinkError(
        isIntl && !referralCode
          ? 'This international training link is unavailable (referral code missing).'
          : null
      );
      setLoadingPaymentContext(false);
      return;
    }

    let cancelled = false;
    const load = async () => {
      setLoadingPaymentContext(true);
      setIntlLinkError(null);
      try {
        const res = await fetch(
          `/api/payment-context?training_table=${encodeURIComponent(TRAINING_TABLE)}&training_id=${encodeURIComponent(course.id)}&ref=${encodeURIComponent(referralCode)}&mode=intl`
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'International referral partner unavailable');
        }
        if (!cancelled) {
          setPaymentContext({
            unitAmount: data.unitAmount ?? null,
            currency: data.currency ?? 'usd',
            durationDays: data.durationDays ?? 5,
            canPayNow: Boolean(data.canPayNow),
            partnerName: data.partnerName ?? null,
          });
        }
      } catch (err) {
        if (!cancelled) {
          setPaymentContext(null);
          setIntlLinkError(
            err instanceof Error
              ? err.message
              : 'This international training link is unavailable.'
          );
        }
      } finally {
        if (!cancelled) setLoadingPaymentContext(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [isIntl, referralCode, course.id, internationalEnabled]);

  const paymentHref =
    referralCode &&
    ((isLocal && localEnabled) || (isIntl && internationalEnabled)) &&
    buildPaymentPath({
      trainingTable: TRAINING_TABLE,
      trainingId: course.id,
      referralCode,
      mode: localityMode,
    });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const inquiryMessage = `
        Non-Technical Training Inquiry: ${course.title}
        ---------------------------------
        ${formData.message}
      `;

      await createEnquiry({
        ...formData,
        message: inquiryMessage,
        status: 'new',
        submission_type: 'training_enquiry',
        referral_code: referralCode,
        training_table: TRAINING_TABLE,
        training_id: course.id,
        training_title: course.title,
        locality_mode: localityMode,
        commission_status: referralCode ? 'commission_pending' : null,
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

  const enquiryForm = (
    <div className="space-y-5">
      {isLocal && !localEnabled && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          Local enrolment is unavailable for this course.
        </div>
      )}

      {isIntl && (
        <div className="space-y-3">
          {loadingPaymentContext && (
            <p className="text-sm text-muted-foreground">Loading international pricing…</p>
          )}
          {intlLinkError && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              {intlLinkError}
            </div>
          )}
          {paymentContext && !intlLinkError && (
            <>
              {paymentContext.canPayNow && paymentContext.unitAmount != null && (
                <p className="text-2xl font-bold text-foreground">
                  {formatMoney(paymentContext.unitAmount, paymentContext.currency)}
                </p>
              )}
              {paymentHref && (
                <Button asChild className="w-full" size="lg">
                  <Link href={paymentHref}>Proceed to payment</Link>
                </Button>
              )}
            </>
          )}
        </div>
      )}

      {isLocal && paymentHref && (
        <Button asChild variant="outline" className="w-full" size="lg">
          <Link href={paymentHref}>Request quote / payment options</Link>
        </Button>
      )}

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
            <h3 className="text-lg font-semibold text-foreground">Request a quote</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Tell us about your team and preferred dates.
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
      tone="emerald"
      backHref="/services/non-technical-trainings"
      backLabel="All non-technical trainings"
      badgeLabel="Non-Technical Training"
      title={course.title}
      description={course.description}
      priceLabel={
        isIntl && paymentContext?.canPayNow && paymentContext.unitAmount != null ? (
          <span className="text-xl font-bold text-emerald-700">
            {formatMoney(paymentContext.unitAmount, paymentContext.currency)}
          </span>
        ) : null
      }
      meta={
        <>
          {referralCode ? <Badge variant="secondary">Duration: {durationLabel}</Badge> : null}
          {showHrdcorp ? (
            <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100">
              HRDCorp Claimable
            </Badge>
          ) : null}
          {course.certification ? (
            <Badge className="bg-indigo-100 text-indigo-800 hover:bg-indigo-100">
              Certification included
            </Badge>
          ) : null}
        </>
      }
      aside={enquiryForm}
    >
      {course.objectives && course.objectives.length > 0 ? (
        <ServiceInfoCard title="Course objectives" tone="emerald">
          <ul className="space-y-2">
            {course.objectives.map((objective, index) => (
              <li key={index} className="flex gap-2">
                <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                <span>{objective}</span>
              </li>
            ))}
          </ul>
        </ServiceInfoCard>
      ) : null}

      {course.target_audience ? (
        <ServiceInfoCard title="Target audience">{course.target_audience}</ServiceInfoCard>
      ) : null}

      <CourseContentsDisplay courseContents={course.course_contents} />

      {course.methodology ? (
        <ServiceInfoCard title="Training methodology" tone="amber">
          {course.methodology}
        </ServiceInfoCard>
      ) : null}

      {course.certification ? (
        <ServiceInfoCard title="Certification" tone="emerald">
          {course.certification}
        </ServiceInfoCard>
      ) : null}

      {showHrdcorp ? (
        <ServiceInfoCard title="HRDCorp approval" tone="emerald">
          This course is HRDCorp claimable. Approval number:{' '}
          <strong>{course.hrdcorp_approval_no}</strong>
        </ServiceInfoCard>
      ) : null}
    </ServiceDetailShell>
  );
}
