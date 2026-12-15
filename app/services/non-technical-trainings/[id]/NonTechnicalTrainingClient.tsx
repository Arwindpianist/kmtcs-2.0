'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  createEnquiry,
  readLocalityModeFromLocation,
  readReferralCodeFromLocation,
} from '@/app/services/enquiryService';
import { logger } from '@/app/lib/logger';
import { buildPaymentPath, formatMoney } from '@/app/lib/trainingPresentation';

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
}

type PaymentContextState = {
  unitAmount: number | null;
  currency: string;
  durationDays: number;
  canPayNow: boolean;
  partnerName?: string | null;
};

const TRAINING_TABLE = 'non_technical_trainings' as const;

export default function NonTechnicalTrainingClient({ course }: { course: TrainingCourse }) {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    company: '',
    message: '',
    status: 'new' as const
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
  const showHrdcorp = isLocal && Boolean(course.hrdcorp_approval_no?.trim());
  const durationLabel = isLocal
    ? '3 days'
    : `${paymentContext?.durationDays ?? 5} day${(paymentContext?.durationDays ?? 5) === 1 ? '' : 's'}`;

  useEffect(() => {
    setReferralCode(readReferralCodeFromLocation());
    setLocalityMode(readLocalityModeFromLocation());
  }, []);

  useEffect(() => {
    if (!isIntl || !referralCode) {
      setPaymentContext(null);
      setIntlLinkError(
        isIntl && !referralCode ? 'This international training link is unavailable (referral code missing).' : null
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
  }, [isIntl, referralCode, course.id]);

  const paymentHref =
    referralCode &&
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
        status: 'new'
      });
    } catch (error) {
      logger.error('Error submitting enquiry:', error);
      setStatus('error');
      setErrorMessage('Failed to send message. Please try again later.');
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: value
    }));
  };

  if (status === 'success') {
    return (
      <div className="container mx-auto px-4 py-12">
        <div className="bg-green-50 border border-green-200 rounded-lg p-6 text-center">
          <h2 className="text-2xl font-semibold text-green-800 mb-4">Message Sent Successfully!</h2>
          <p className="text-green-700 mb-6">Thank you for your inquiry. We will get back to you soon.</p>
          <button
            onClick={() => setStatus('idle')}
            className="bg-green-600 text-white px-6 py-2 rounded-md hover:bg-green-700 transition-colors"
          >
            Send Another Message
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="container mx-auto px-4 py-12">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-xl shadow-lg overflow-hidden">
          <div className="p-8">
            <div className="flex items-center justify-between mb-6">
              <span className="px-4 py-2 rounded-full text-sm font-semibold bg-green-100 text-green-800">
                Non-Technical Training
              </span>
              {isIntl && paymentContext?.canPayNow && paymentContext.unitAmount != null && (
                <span className="text-2xl font-bold text-blue-600">
                  {formatMoney(paymentContext.unitAmount, paymentContext.currency)}
                </span>
              )}
            </div>
            
            <h1 className="text-3xl md:text-4xl font-bold text-gray-900 mb-6">
              {course.title}
            </h1>
            
            <div className="prose prose-lg max-w-none mb-8">
              <p className="text-gray-600 leading-relaxed">
                {course.description}
              </p>
            </div>

            <div className="flex flex-wrap gap-4 mb-8">
              <div className="bg-green-100 text-green-800 text-sm font-semibold px-4 py-2 rounded-full">
                Duration: {durationLabel}
              </div>
              {showHrdcorp && (
                <div className="bg-blue-100 text-blue-800 text-sm font-semibold px-4 py-2 rounded-full">
                  HRDCorp Claimable
                </div>
              )}
              {course.certification && (
                <div className="bg-purple-100 text-purple-800 text-sm font-semibold px-4 py-2 rounded-full">
                  Certification Included
                </div>
              )}
            </div>

            {course.objectives && course.objectives.length > 0 && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Course Objectives</h3>
                <div className="bg-green-50 p-6 rounded-lg">
                  <ul className="space-y-3">
                    {course.objectives.map((objective, index) => (
                      <li key={index} className="flex items-start">
                        <span className="text-green-600 mr-3 mt-1">•</span>
                        <span className="text-gray-700 leading-relaxed">{objective}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            {course.target_audience && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Target Audience</h3>
                <div className="bg-green-50 p-6 rounded-lg">
                  <p className="text-gray-700 leading-relaxed">{course.target_audience}</p>
                </div>
              </div>
            )}

            {course.course_contents && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Course Contents</h3>
                <div className="bg-gray-50 p-6 rounded-lg">
                  <div className="prose prose-gray max-w-none">
                    <div className="whitespace-pre-wrap text-gray-700 leading-relaxed">
                      {course.course_contents}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {course.methodology && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Training Methodology</h3>
                <div className="bg-orange-50 p-6 rounded-lg">
                  <p className="text-gray-700 leading-relaxed">{course.methodology}</p>
                </div>
              </div>
            )}

            {course.certification && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">Certification</h3>
                <div className="bg-green-50 p-6 rounded-lg">
                  <p className="text-gray-700 leading-relaxed">{course.certification}</p>
                </div>
              </div>
            )}

            {showHrdcorp && (
              <div className="mb-8">
                <h3 className="text-xl font-bold text-gray-900 mb-4">HRDCorp Approval</h3>
                <div className="bg-blue-50 p-6 rounded-lg">
                  <p className="text-gray-700 leading-relaxed">
                    This course is HRDCorp claimable. Approval Number: <strong>{course.hrdcorp_approval_no}</strong>
                  </p>
                </div>
              </div>
            )}

            <div className="bg-gray-50 p-6 rounded-lg">
              {isIntl && (
                <div className="mb-8">
                  {loadingPaymentContext && (
                    <p className="text-sm text-gray-600 mb-4">Loading international pricing…</p>
                  )}
                  {intlLinkError && (
                    <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                      {intlLinkError}
                    </div>
                  )}
                  {paymentContext && !intlLinkError && (
                    <>
                      {paymentContext.canPayNow && paymentContext.unitAmount != null && (
                        <h3 className="text-2xl font-bold text-gray-900 mb-3">
                          {formatMoney(paymentContext.unitAmount, paymentContext.currency)}
                        </h3>
                      )}
                      {paymentHref && (
                        <Link
                          href={paymentHref}
                          className="mb-6 block w-full rounded-md bg-green-600 px-8 py-3 text-center font-semibold text-white transition-colors hover:bg-green-700"
                        >
                          Proceed to payment
                        </Link>
                      )}
                    </>
                  )}
                </div>
              )}

              {isLocal && paymentHref && (
                <div className="mb-8">
                  <Link
                    href={paymentHref}
                    className="block w-full rounded-md border border-green-600 bg-white px-8 py-3 text-center font-semibold text-green-600 transition-colors hover:bg-green-50"
                  >
                    Request quote / payment options
                  </Link>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <h3 className="text-2xl font-bold text-gray-900 mb-4">
                  Request a Quote
                </h3>
                <div>
                  <label htmlFor="name" className="block text-sm font-medium text-gray-700 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    required
                    value={formData.name}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Your Name"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
                    Email *
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    required
                    value={formData.email}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Your Email"
                  />
                </div>
                <div>
                  <label htmlFor="phone" className="block text-sm font-medium text-gray-700 mb-1">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    id="phone"
                    name="phone"
                    value={formData.phone}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Your Phone (Optional)"
                  />
                </div>
                <div>
                  <label htmlFor="company" className="block text-sm font-medium text-gray-700 mb-1">
                    Company
                  </label>
                  <input
                    type="text"
                    id="company"
                    name="company"
                    value={formData.company}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Your Company (Optional)"
                  />
                </div>
                <div>
                  <label htmlFor="message" className="block text-sm font-medium text-gray-700 mb-1">
                    Message *
                  </label>
                  <textarea
                    id="message"
                    name="message"
                    required
                    rows={4}
                    value={formData.message}
                    onChange={handleChange}
                    className="w-full p-3 border border-gray-300 rounded-md focus:ring-2 focus:ring-green-500 focus:border-green-500"
                    placeholder="Your Message"
                  />
                </div>
                {status === 'error' && (
                  <div className="bg-red-50 border border-red-200 text-red-700 px-4 py-3 rounded-md">
                    {errorMessage}
                  </div>
                )}
                <button
                  type="submit"
                  disabled={status === 'submitting'}
                  className={`w-full bg-green-600 text-white px-8 py-3 rounded-md font-semibold hover:bg-green-700 transition-colors ${
                    status === 'submitting' ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  {status === 'submitting' ? 'Sending...' : 'Send Inquiry'}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}