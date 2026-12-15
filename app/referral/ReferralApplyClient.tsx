'use client';

import { useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { logger } from '@/app/lib/logger';

const initialForm = {
  company_name: '',
  contact_name: '',
  email: '',
  phone: '',
  website: '',
  notes: '',
};

export default function ReferralApplyClient() {
  const [form, setForm] = useState(initialForm);
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus('submitting');
    setErrorMessage('');

    try {
      const response = await fetch('/api/referral-partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const payload = await response.json();
      if (!response.ok) {
        throw new Error(payload.error || 'Failed to submit application');
      }

      setStatus('success');
      setForm(initialForm);
      toast.success('Application submitted. We will review and get back to you.');
    } catch (error) {
      logger.error('Referral application error:', error);
      setStatus('error');
      setErrorMessage(error instanceof Error ? error.message : 'Failed to submit application.');
      toast.error('Unable to submit referral application.');
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="relative border-b border-border/60 bg-gradient-to-b from-blue-50 to-blue-100">
        <div className="container mx-auto px-4 py-16">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <p className="mb-3 text-sm font-medium uppercase tracking-wide text-blue-700">
                Referral Partner Program
              </p>
              <h1 className="text-4xl md:text-5xl font-bold text-foreground">
                Earn commissions by referring training leads
              </h1>
              <p className="mt-4 text-lg text-muted-foreground">
                Apply to become a KMTCS referral partner. Once approved, you will receive a
                dedicated page with tracked training links for your website.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12">
        <div className="mx-auto max-w-2xl rounded-xl border border-border/70 bg-white p-6 shadow-sm md:p-8">
          {status === 'success' ? (
            <div className="space-y-3 text-center">
              <h2 className="text-2xl font-semibold text-foreground">Application received</h2>
              <p className="text-muted-foreground">
                Our team will review your details and contact you once your partner page is ready.
              </p>
              <button
                type="button"
                onClick={() => setStatus('idle')}
                className="mt-4 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
              >
                Submit another application
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <h2 className="text-xl font-semibold text-foreground">Partner application</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tell us about your company and how you plan to refer training clients.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Company name *
                  </label>
                  <input
                    required
                    name="company_name"
                    value={form.company_name}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Contact name *
                  </label>
                  <input
                    required
                    name="contact_name"
                    value={form.contact_name}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Email *</label>
                  <input
                    required
                    type="email"
                    name="email"
                    value={form.email}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Phone</label>
                  <input
                    name="phone"
                    value={form.phone}
                    onChange={handleChange}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">Website</label>
                  <input
                    name="website"
                    value={form.website}
                    onChange={handleChange}
                    placeholder="https://"
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-gray-700">
                    Notes / how you will refer clients
                  </label>
                  <textarea
                    name="notes"
                    value={form.notes}
                    onChange={handleChange}
                    rows={4}
                    className="w-full rounded-lg border border-gray-300 px-3 py-2"
                  />
                </div>
              </div>

              {status === 'error' && errorMessage ? (
                <p className="text-sm text-red-600">{errorMessage}</p>
              ) : null}

              <button
                type="submit"
                disabled={status === 'submitting'}
                className="rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {status === 'submitting' ? 'Submitting...' : 'Submit application'}
              </button>
            </form>
          )}
        </div>
      </section>
    </main>
  );
}
