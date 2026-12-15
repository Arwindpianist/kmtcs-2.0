'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';

export interface PartnerTraining {
  id: string;
  title: string;
  description: string | null;
  duration: string | null;
  duration_days: number | null;
  price: number | null;
  category: string | null;
  training_table: string;
  training_label: string;
  path: string;
}

interface PartnerInfo {
  id: string;
  company_name: string;
  slug: string;
  referral_code: string;
}

function buildTrackedUrl(path: string, referralCode: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${path}?ref=${encodeURIComponent(referralCode)}`;
}

export default function ReferralPartnerClient({
  partner,
  trainings,
}: {
  partner: PartnerInfo;
  trainings: PartnerTraining[];
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const plainAllLinks = useMemo(
    () =>
      trainings
        .map((training) => `${training.title} — ${buildTrackedUrl(training.path, partner.referral_code)}`)
        .join('\n'),
    [partner.referral_code, trainings]
  );

  const markdownAllLinks = useMemo(
    () =>
      trainings
        .map(
          (training) =>
            `- [${training.title}](${buildTrackedUrl(training.path, partner.referral_code)})`
        )
        .join('\n'),
    [partner.referral_code, trainings]
  );

  const copyText = async (value: string, successMessage: string, id?: string) => {
    try {
      await navigator.clipboard.writeText(value);
      if (id) setCopiedId(id);
      toast.success(successMessage);
    } catch {
      toast.error('Unable to copy to clipboard.');
    }
  };

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/60 bg-gradient-to-b from-slate-50 to-blue-50">
        <div className="container mx-auto px-4 py-12">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mx-auto max-w-4xl">
              <p className="text-sm font-medium uppercase tracking-wide text-blue-700">
                Referral partner portal
              </p>
              <h1 className="mt-2 text-3xl font-bold text-foreground md:text-4xl">
                {partner.company_name}
              </h1>
              <p className="mt-3 text-muted-foreground">
                Copy tracked training links below and place them on your website. Enquiries from these
                links are attributed to your referral code{' '}
                <span className="font-semibold text-foreground">{partner.referral_code}</span>.
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-10">
        <div className="mx-auto max-w-5xl space-y-8">
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-5">
            <h2 className="text-lg font-semibold text-foreground">Agent onboarding — copy links</h2>
            <ol className="mt-3 list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
              <li>Copy all tracked links (or copy one training at a time).</li>
              <li>Paste each link onto the matching training page on your website.</li>
              <li>Keep the <code className="rounded bg-white px-1">?ref=</code> parameter intact so commissions can be tracked.</li>
            </ol>
            <div className="mt-4 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={trainings.length === 0}
                onClick={() =>
                  copyText(plainAllLinks, `Copied ${trainings.length} training link(s).`)
                }
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                Copy all links
              </button>
              <button
                type="button"
                disabled={trainings.length === 0}
                onClick={() =>
                  copyText(markdownAllLinks, `Copied ${trainings.length} markdown link(s).`)
                }
                className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                Copy markdown list
              </button>
            </div>
          </div>

          {trainings.length === 0 ? (
            <div className="rounded-xl border border-dashed border-gray-300 bg-white p-8 text-center text-muted-foreground">
              No active trainings are available right now. Check back soon.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Training</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Type</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Duration</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Price</th>
                      <th className="px-4 py-3 text-right font-medium text-gray-600">Link</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {trainings.map((training) => {
                      const url = buildTrackedUrl(training.path, partner.referral_code);
                      return (
                        <tr key={`${training.training_table}-${training.id}`}>
                          <td className="px-4 py-3">
                            <p className="font-medium text-gray-900">{training.title}</p>
                            {training.description ? (
                              <p className="mt-1 line-clamp-2 text-xs text-gray-500">
                                {training.description}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3 text-gray-600">{training.training_label}</td>
                          <td className="px-4 py-3 text-gray-600">
                            {training.duration ||
                              (training.duration_days
                                ? `${training.duration_days} day${training.duration_days === 1 ? '' : 's'}`
                                : '—')}
                          </td>
                          <td className="px-4 py-3 text-gray-600">
                            {training.price != null ? `RM ${Number(training.price).toFixed(2)}` : '—'}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                copyText(url, 'Tracked link copied.', training.id)
                              }
                              className="rounded border border-indigo-300 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                            >
                              {copiedId === training.id ? 'Copied' : 'Copy link'}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>
    </main>
  );
}
