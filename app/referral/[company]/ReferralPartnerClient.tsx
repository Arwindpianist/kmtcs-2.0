'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { ClipboardDocumentIcon, DocumentTextIcon } from '@heroicons/react/24/outline';
import {
  buildPaymentPath,
  formatMoney,
  type LocalityMode,
} from '@/app/lib/trainingPresentation';
import type { IntlCurrency } from '@/app/lib/db/referralRepository';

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
  enable_local_links: boolean;
  enable_international_links: boolean;
  intl_duration_days: number;
  intl_price: number | null;
  intl_currency: IntlCurrency;
}

function buildTrackedUrl(path: string, referralCode: string, extraParams?: Record<string, string>) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const url = new URL(`${origin}${path}`, origin || 'http://localhost');
  url.searchParams.set('ref', referralCode);
  if (extraParams) {
    for (const [key, value] of Object.entries(extraParams)) {
      url.searchParams.set(key, value);
    }
  }
  return `${url.pathname}${url.search}`;
}

function absoluteUrl(pathWithQuery: string) {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}${pathWithQuery}`;
}

export default function ReferralPartnerClient({
  partner,
  trainings,
}: {
  partner: PartnerInfo;
  trainings: PartnerTraining[];
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const modes = useMemo(() => {
    const list: LocalityMode[] = [];
    if (partner.enable_international_links) list.push('international');
    if (partner.enable_local_links) list.push('local');
    if (list.length === 0) list.push('international');
    return list;
  }, [partner.enable_international_links, partner.enable_local_links]);

  const linkRows = useMemo(() => {
    return trainings.flatMap((training) =>
      modes.map((mode) => {
        const trainingPath =
          mode === 'international'
            ? buildTrackedUrl(training.path, partner.referral_code, { mode: 'intl' })
            : buildTrackedUrl(training.path, partner.referral_code);
        const paymentPath = buildPaymentPath({
          trainingTable: training.training_table,
          trainingId: training.id,
          referralCode: partner.referral_code,
          mode,
        });
        const durationLabel =
          mode === 'international'
            ? `${partner.intl_duration_days} day${partner.intl_duration_days === 1 ? '' : 's'}`
            : '3 days';
        const priceLabel =
          mode === 'international'
            ? partner.intl_price != null
              ? formatMoney(partner.intl_price, partner.intl_currency)
              : 'Price not set'
            : 'Quote only';

        return {
          key: `${training.training_table}-${training.id}-${mode}`,
          training,
          mode,
          modeLabel: mode === 'international' ? 'International' : 'Local',
          durationLabel,
          priceLabel,
          trainingUrl: absoluteUrl(trainingPath),
          paymentUrl: absoluteUrl(paymentPath),
        };
      })
    );
  }, [modes, partner, trainings]);

  const plainAllLinks = useMemo(
    () =>
      linkRows
        .map(
          (row) =>
            `${row.training.title} [${row.modeLabel}]\nTraining: ${row.trainingUrl}\nPayment: ${row.paymentUrl}`
        )
        .join('\n\n'),
    [linkRows]
  );

  const markdownAllLinks = useMemo(
    () =>
      linkRows
        .map(
          (row) =>
            `- **${row.training.title}** (${row.modeLabel})\n  - [Training site](${row.trainingUrl})\n  - [Payment](${row.paymentUrl})`
        )
        .join('\n'),
    [linkRows]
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

  const copyAll = () => copyText(plainAllLinks, `Copied ${linkRows.length} link pair(s).`, 'all');
  const copyMarkdown = () =>
    copyText(markdownAllLinks, `Copied ${linkRows.length} markdown link pair(s).`, 'md');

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
                Each training has a <strong>Training site</strong> link and a <strong>Payment</strong>{' '}
                link. Keep{' '}
                <button
                  type="button"
                  onClick={() => copyText(partner.referral_code, 'Referral code copied.', 'code')}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700"
                >
                  {partner.referral_code}
                  <ClipboardDocumentIcon className="h-3.5 w-3.5" />
                </button>{' '}
                intact.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Modes:{' '}
                {modes.map((m) => (m === 'international' ? 'International' : 'Local')).join(' · ')}
                {partner.enable_international_links && partner.intl_price != null
                  ? ` · Intl ${formatMoney(partner.intl_price, partner.intl_currency)} / ${partner.intl_duration_days} days`
                  : null}
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-5 pb-[max(6rem,env(safe-area-inset-bottom))] lg:py-10 lg:pb-10">
        <div className="mx-auto max-w-5xl space-y-5 lg:space-y-8">
          <div className="rounded-2xl bg-white p-4 lg:rounded-xl lg:border lg:border-blue-200 lg:bg-blue-50/70 lg:p-5">
            <h2 className="text-[17px] font-semibold text-slate-900 lg:text-lg">How to use</h2>
            <ol className="mt-2 list-decimal space-y-1 pl-5 text-[13px] leading-snug text-slate-500 lg:text-sm">
              <li>Copy Training site and/or Payment links for each course.</li>
              <li>Paste them onto matching pages on your website.</li>
              <li>
                Keep the <code className="rounded bg-[#F2F2F7] px-1">?ref=</code> parameter intact.
              </li>
            </ol>
            <div className="mt-4 hidden flex-wrap gap-2 lg:flex">
              <button
                type="button"
                disabled={linkRows.length === 0}
                onClick={copyAll}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
              >
                {copiedId === 'all' ? 'Copied' : 'Copy all link pairs'}
              </button>
              <button
                type="button"
                disabled={linkRows.length === 0}
                onClick={copyMarkdown}
                className="rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                {copiedId === 'md' ? 'Copied' : 'Copy markdown'}
              </button>
            </div>
            <div className="mt-3 lg:hidden">
              <button
                type="button"
                disabled={linkRows.length === 0}
                onClick={copyMarkdown}
                className="inline-flex min-h-[40px] items-center gap-1.5 text-[13px] font-medium text-indigo-600 disabled:opacity-50"
              >
                <DocumentTextIcon className="h-4 w-4" />
                {copiedId === 'md' ? 'Markdown copied' : 'Copy as markdown'}
              </button>
            </div>
          </div>

          {linkRows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-500">
              No active trainings are available right now. Check back soon.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-border/70 bg-white shadow-sm">
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Training</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Mode</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Duration</th>
                      <th className="px-4 py-3 text-left font-medium text-gray-600">Price</th>
                      <th className="px-4 py-3 text-right font-medium text-gray-600">Links</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {linkRows.map((row) => (
                      <tr key={row.key}>
                        <td className="px-4 py-3">
                          <p className="font-medium text-gray-900">{row.training.title}</p>
                          <p className="mt-0.5 text-xs text-gray-500">{row.training.training_label}</p>
                        </td>
                        <td className="px-4 py-3 text-gray-600">{row.modeLabel}</td>
                        <td className="px-4 py-3 text-gray-600">{row.durationLabel}</td>
                        <td className="px-4 py-3 text-gray-600">{row.priceLabel}</td>
                        <td className="px-4 py-3 text-right">
                          <div className="flex flex-wrap justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                copyText(row.trainingUrl, 'Training site link copied.', `${row.key}-t`)
                              }
                              className="rounded border border-indigo-300 px-3 py-1.5 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                            >
                              {copiedId === `${row.key}-t` ? 'Copied' : 'Training site'}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                copyText(row.paymentUrl, 'Payment link copied.', `${row.key}-p`)
                              }
                              className="rounded border border-emerald-300 px-3 py-1.5 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                            >
                              {copiedId === `${row.key}-p` ? 'Copied' : 'Payment'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </section>

      {linkRows.length > 0 ? (
        <button
          type="button"
          onClick={copyAll}
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg lg:hidden"
        >
          <ClipboardDocumentIcon className="h-5 w-5" />
          {copiedId === 'all' ? 'Copied' : 'Copy all'}
        </button>
      ) : null}
    </main>
  );
}
