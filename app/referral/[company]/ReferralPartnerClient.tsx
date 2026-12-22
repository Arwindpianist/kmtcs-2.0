'use client';

import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import {
  ClipboardDocumentIcon,
  DocumentTextIcon,
  SparklesIcon,
} from '@heroicons/react/24/outline';
import {
  buildPaymentPath,
  formatMoney,
  type LocalityMode,
} from '@/app/lib/trainingPresentation';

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
  enable_local?: boolean;
  enable_international?: boolean;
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
  intl_currency: 'usd' | 'myr';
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
      modes
        .filter((mode) =>
          mode === 'international'
            ? training.enable_international !== false
            : training.enable_local !== false
        )
        .map((mode) => {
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
              ? formatMoney(partner.intl_price, 'usd')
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

  const agentOnboardingPrompt = useMemo(() => {
    const modeLine = modes
      .map((mode) => (mode === 'international' ? 'International' : 'Local'))
      .join(' and ');
    const catalog = linkRows
      .map(
        (row, index) =>
          `${index + 1}. ${row.training.title} [${row.modeLabel} · ${row.training.training_label} · ${row.durationLabel} · ${row.priceLabel}]
   - Training page: ${row.trainingUrl}
   - Payment / enrol page: ${row.paymentUrl}`
      )
      .join('\n\n');

    return `You are an onboarding agent for ${partner.company_name}, a KMTCS referral partner.

Goal: import EVERY KMTCS training and payment link below onto ${partner.company_name}'s own website (or CMS), so visitors can open programme pages and enrol/pay with tracking intact.

Hard rules:
1. Never remove or rewrite the query string. Every URL must keep ?ref=${partner.referral_code} (and mode=intl where present).
2. Create or update one page/section per programme. Use the Training page URL for programme details and the Payment URL for the enrol / pay CTA.
3. Prefer absolute HTTPS URLs exactly as listed. Do not shorten, proxy, or replace the domain.
4. If the site already has a matching course page, update its CTAs instead of duplicating content.
5. After importing, provide a short checklist of pages updated and confirm each link still includes ref=${partner.referral_code}.

Partner context:
- Company: ${partner.company_name}
- Referral code: ${partner.referral_code}
- Enabled modes: ${modeLine}
${
  partner.enable_international_links && partner.intl_price != null
    ? `- International offer: ${formatMoney(partner.intl_price, 'usd')} / ${partner.intl_duration_days} days`
    : ''
}

Catalogue to import (${linkRows.length} link pair${linkRows.length === 1 ? '' : 's'}):

${catalog || '(No active trainings available yet.)'}

When finished, reply with:
- Pages created or updated
- Any programmes you could not match
- Confirmation that every published CTA still contains ref=${partner.referral_code}`;
  }, [linkRows, modes, partner]);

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
  const copyAgentPrompt = () =>
    copyText(agentOnboardingPrompt, 'Agent onboarding prompt copied.', 'agent');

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
                Import all tracked <strong>Training</strong> and <strong>Payment</strong> links onto
                your site. Keep{' '}
                <button
                  type="button"
                  onClick={() => copyText(partner.referral_code, 'Referral code copied.', 'code')}
                  className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-1.5 py-0.5 font-semibold text-indigo-700"
                >
                  {partner.referral_code}
                  <ClipboardDocumentIcon className="h-3.5 w-3.5" />
                </button>{' '}
                in every URL.
              </p>
              <p className="mt-2 text-sm text-slate-500">
                Modes:{' '}
                {modes.map((m) => (m === 'international' ? 'International' : 'Local')).join(' · ')}
                {partner.enable_international_links && partner.intl_price != null
                  ? ` · Intl ${formatMoney(partner.intl_price, 'usd')} / ${partner.intl_duration_days} days`
                  : null}
              </p>
            </div>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-5 pb-[max(6rem,env(safe-area-inset-bottom))] lg:py-10 lg:pb-10">
        <div className="mx-auto max-w-5xl space-y-5 lg:space-y-8">
          <div className="rounded-2xl border border-indigo-200 bg-gradient-to-br from-indigo-50 via-white to-blue-50 p-4 shadow-sm lg:rounded-xl lg:p-6">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
              <div className="min-w-0 flex-1">
                <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-indigo-600/10 px-2.5 py-1 text-xs font-semibold uppercase tracking-wide text-indigo-700">
                  <SparklesIcon className="h-3.5 w-3.5" />
                  Agent onboarding
                </div>
                <h2 className="text-[17px] font-semibold text-slate-900 lg:text-xl">
                  Copy one prompt to import every link onto your site
                </h2>
                <p className="mt-1.5 max-w-2xl text-[13px] leading-snug text-slate-600 lg:text-sm">
                  Paste this into Cursor, ChatGPT, or your site-building agent. It includes your
                  referral code, hard rules, and the full catalogue of training + payment URLs so
                  the agent can wire CTAs on your pages without dropping{' '}
                  <code className="rounded bg-white/80 px-1">?ref=</code>.
                </p>
                <ol className="mt-3 list-decimal space-y-1 pl-5 text-[13px] leading-snug text-slate-600 lg:text-sm">
                  <li>Copy the agent onboarding prompt below.</li>
                  <li>Paste it into your coding/site agent with access to your website repo or CMS.</li>
                  <li>Ask it to create or update programme pages and enrol CTAs from the catalogue.</li>
                </ol>
              </div>
              <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
                <button
                  type="button"
                  disabled={linkRows.length === 0}
                  onClick={copyAgentPrompt}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                >
                  <SparklesIcon className="h-4 w-4" />
                  {copiedId === 'agent' ? 'Prompt copied' : 'Copy agent prompt'}
                </button>
                <button
                  type="button"
                  disabled={linkRows.length === 0}
                  onClick={copyAll}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                >
                  <ClipboardDocumentIcon className="h-4 w-4" />
                  {copiedId === 'all' ? 'Copied' : 'Copy all link pairs'}
                </button>
              </div>
            </div>

            {linkRows.length > 0 ? (
              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    Prompt preview · {linkRows.length} link pair
                    {linkRows.length === 1 ? '' : 's'}
                  </p>
                  <button
                    type="button"
                    onClick={copyAgentPrompt}
                    className="text-xs font-medium text-indigo-700 hover:underline"
                  >
                    {copiedId === 'agent' ? 'Copied' : 'Copy prompt'}
                  </button>
                </div>
                <pre className="max-h-56 overflow-auto rounded-xl border border-indigo-100 bg-white/90 p-3 text-[11px] leading-relaxed text-slate-700 whitespace-pre-wrap lg:max-h-72 lg:text-xs">
                  {agentOnboardingPrompt}
                </pre>
              </div>
            ) : null}
          </div>

          <div className="rounded-2xl bg-white p-4 lg:rounded-xl lg:border lg:border-slate-200 lg:p-5">
            <h2 className="text-[17px] font-semibold text-slate-900 lg:text-lg">
              Manual options
            </h2>
            <p className="mt-1 text-[13px] text-slate-500 lg:text-sm">
              Prefer to paste links yourself? Copy plain text or markdown, then keep{' '}
              <code className="rounded bg-[#F2F2F7] px-1">?ref=</code> intact on every URL.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-blue-300 bg-white px-4 py-2 text-sm font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50"
              >
                <DocumentTextIcon className="h-4 w-4" />
                {copiedId === 'md' ? 'Copied' : 'Copy markdown'}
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
          onClick={copyAgentPrompt}
          className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg lg:hidden"
        >
          <SparklesIcon className="h-5 w-5" />
          {copiedId === 'agent' ? 'Copied' : 'Copy agent prompt'}
        </button>
      ) : null}
    </main>
  );
}
