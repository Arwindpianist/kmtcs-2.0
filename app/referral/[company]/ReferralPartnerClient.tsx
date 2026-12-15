'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ClipboardDocumentIcon, DocumentTextIcon } from '@heroicons/react/24/outline';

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

function formatDuration(training: PartnerTraining) {
  if (training.duration) return training.duration;
  if (training.duration_days != null) {
    return `${training.duration_days} day${training.duration_days === 1 ? '' : 's'}`;
  }
  return '—';
}

function formatPrice(price: number | null) {
  if (price == null) return '—';
  return `RM ${Number(price).toFixed(2)}`;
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
      if (id) {
        setCopiedId(id);
        window.setTimeout(() => {
          setCopiedId((current) => (current === id ? null : current));
        }, 1600);
      }
      toast.success(successMessage);
    } catch {
      toast.error('Unable to copy to clipboard.');
    }
  };

  const copyAll = () => copyText(plainAllLinks, `Copied ${trainings.length} training link(s).`, 'all');
  const copyMarkdown = () =>
    copyText(markdownAllLinks, `Copied ${trainings.length} markdown link(s).`, 'md');

  return (
    <main className="min-h-screen bg-[#F2F2F7] lg:bg-background">
      <section className="border-b border-black/[0.06] bg-white lg:border-border/60 lg:bg-gradient-to-b lg:from-slate-50 lg:to-blue-50">
        <div className="container mx-auto px-4 pb-6 pt-6 lg:py-12">
          <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mx-auto max-w-4xl">
              <p className="hidden text-sm font-medium uppercase tracking-wide text-blue-700 lg:block">
                Referral partner portal
              </p>
              <h1 className="text-[28px] font-bold tracking-tight text-slate-900 lg:mt-2 lg:text-4xl">
                {partner.company_name}
              </h1>
              <p className="mt-2 max-w-2xl text-[15px] leading-snug text-slate-500 lg:mt-3 lg:text-base lg:text-muted-foreground">
                <span className="lg:hidden">Tracked links for your site. Keep </span>
                <span className="hidden lg:inline">
                  Copy tracked training links below and place them on your website. Enquiries from
                  these links are attributed to your referral code{' '}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    copyText(partner.referral_code, 'Referral code copied.', 'code')
                  }
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700 active:scale-[0.98] lg:bg-transparent lg:px-0 lg:py-0 lg:text-foreground"
                  title="Copy referral code"
                >
                  {partner.referral_code}
                  <ClipboardDocumentIcon className="h-3.5 w-3.5 lg:hidden" />
                </button>
                <span className="lg:hidden"> intact.</span>
                <span className="hidden lg:inline">.</span>
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-5 pb-[max(6rem,env(safe-area-inset-bottom))] lg:py-10 lg:pb-10">
        <div className="mx-auto max-w-5xl space-y-5 lg:space-y-8">
          <div className="rounded-2xl bg-white p-4 lg:rounded-xl lg:border lg:border-blue-200 lg:bg-blue-50/70 lg:p-5">
            <h2 className="text-[17px] font-semibold text-slate-900 lg:text-lg lg:text-foreground">
              <span className="lg:hidden">How to use</span>
              <span className="hidden lg:inline">Agent onboarding — copy links</span>
            </h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-snug text-slate-500 lg:mt-3 lg:text-sm lg:text-muted-foreground">
              <li>Copy tracked links (all at once, or one by one).</li>
              <li>Paste them onto matching pages on your website.</li>
              <li>
                Keep the <code className="rounded bg-[#F2F2F7] px-1 lg:bg-white">?ref=</code>{' '}
                parameter intact.
              </li>
            </ol>
            <div className="mt-3 lg:hidden">
              <button
                type="button"
                disabled={trainings.length === 0}
                onClick={copyMarkdown}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-indigo-600 disabled:opacity-50"
              >
                <DocumentTextIcon className="h-4 w-4" />
                {copiedId === 'md' ? 'Markdown copied' : 'Copy as markdown'}
              </button>
            </div>
            <div className="mt-4 hidden flex-wrap gap-2 lg:flex">
              <button
                type="button"
                disabled={trainings.length === 0}
                onClick={copyAll}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {copiedId === 'all' ? 'Copied' : 'Copy all links'}
              </button>
              <button
                type="button"
                disabled={trainings.length === 0}
                onClick={copyMarkdown}
                className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {copiedId === 'md' ? 'Copied' : 'Copy markdown list'}
              </button>
            </div>
          </div>

          {trainings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500 lg:rounded-xl">
              No active trainings are available right now. Check back soon.
            </div>
          ) : (
            <>
              {/* Mobile list */}
              <ul className="overflow-hidden rounded-2xl bg-white lg:hidden">
                {trainings.map((training) => {
                  const url = buildTrackedUrl(training.path, partner.referral_code);
                  const meta = [
                    training.training_label.replace(' Training', ''),
                    formatDuration(training),
                    formatPrice(training.price),
                  ]
                    .filter((part) => part && part !== '—')
                    .join(' · ');

                  return (
                    <li
                      key={`${training.training_table}-${training.id}`}
                      className="border-b border-black/[0.06] last:border-b-0"
                    >
                      <div className="flex items-start gap-3 px-4 py-3.5">
                        <div className="min-w-0 flex-1">
                          <p className="line-clamp-2 text-[15px] font-semibold leading-snug text-slate-900">
                            {training.title}
                          </p>
                          {meta ? (
                            <p className="mt-1 line-clamp-1 text-[13px] text-slate-500">{meta}</p>
                          ) : null}
                        </div>
                        <button
                          type="button"
                          title="Copy tracked link"
                          aria-label={`Copy link for ${training.title}`}
                          onClick={() => copyText(url, 'Tracked link copied.', training.id)}
                          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-200 bg-white text-indigo-700 shadow-sm active:scale-[0.97]"
                        >
                          <ClipboardDocumentIcon className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-xl border border-border/70 bg-white shadow-sm lg:block">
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
                            <td className="px-4 py-3 text-gray-600">{formatDuration(training)}</td>
                            <td className="px-4 py-3 text-gray-600">
                              {formatPrice(training.price)}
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
            </>
          )}
        </div>
      </section>

      {trainings.length > 0 ? (
        <button
          type="button"
          onClick={copyAll}
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 active:scale-[0.97] lg:hidden"
        >
          <ClipboardDocumentIcon className="h-5 w-5" />
          {copiedId === 'all' ? 'Copied' : 'Copy all'}
        </button>
      ) : null}
    </main>
  );
}
