'use client';

import { useCallback, useEffect, useState } from 'react';
import { toast } from 'sonner';
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  CheckCircleIcon,
  CheckIcon,
  ClipboardDocumentIcon,
  ClockIcon,
  EyeIcon,
  NoSymbolIcon,
  PlusIcon,
  UserGroupIcon,
  UsersIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import DataTable from '@/app/components/admin/DataTable';
import {
  AdminBadge,
  AdminEditButton,
  AdminCallout,
  AdminEyebrow,
  AdminFab,
  AdminIconButton,
  AdminMetricCard,
  AdminMobileSheet,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminWrapText,
  adminFieldClass,
} from '@/app/components/admin/AdminUI';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import { SwapPanel } from '@/app/components/motion/transitions';
import { logger } from '@/app/lib/logger';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import { Checkbox } from '@/app/components/ui/checkbox';
import { Label } from '@/app/components/ui/label';
import { formatMoney } from '@/app/lib/trainingPresentation';

type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'inactive';
type ReferralsTab = 'partners' | 'leads';
type IntlCurrency = 'usd' | 'myr';

interface ReferralPartner {
  id: string;
  company_name: string;
  slug: string;
  referral_code: string;
  contact_name: string;
  email: string;
  phone: string | null;
  website: string | null;
  notes: string | null;
  status: PartnerStatus;
  enable_local_links: boolean;
  enable_international_links: boolean;
  intl_duration_days: number;
  intl_price: number | null;
  intl_currency: IntlCurrency;
  created_at: string;
}

interface Counts {
  pending: number;
  approved: number;
  rejected: number;
  inactive: number;
  total: number;
}

interface ReferralLead {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company: string | null;
  message: string;
  status: string;
  submission_type: string;
  referral_code: string | null;
  partner_company_name: string | null;
  partner_slug: string | null;
  training_title: string | null;
  training_table: string | null;
  training_id: string | null;
  hr_name: string | null;
  hr_email: string | null;
  country: string | null;
  nationality: string | null;
  locality_mode: string | null;
  pax: number | null;
  commission_status: string | null;
  created_at: string;
}

interface LeadCounts {
  total: number;
  this_week: number;
  completed: number;
  commission_pending: number;
  commission_ready: number;
}

const partnerStatusBadgeTone: Record<PartnerStatus, 'amber' | 'emerald' | 'rose' | 'slate'> = {
  pending: 'amber',
  approved: 'emerald',
  rejected: 'rose',
  inactive: 'slate',
};

const statusLabels: Record<PartnerStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
  inactive: 'Inactive',
};

const leadStatusBadgeTone: Record<string, 'emerald' | 'amber' | 'indigo' | 'slate'> = {
  new: 'emerald',
  in_progress: 'amber',
  completed: 'indigo',
  archived: 'slate',
};

const leadStatusLabels: Record<string, string> = {
  new: 'New',
  in_progress: 'In progress',
  completed: 'Completed',
  archived: 'Archived',
};

const commissionStatusBadgeTone: Record<string, 'amber' | 'emerald' | 'slate'> = {
  commission_pending: 'amber',
  commission_ready: 'emerald',
  none: 'slate',
};

const commissionStatusLabels: Record<string, string> = {
  commission_pending: 'Commission pending',
  commission_ready: 'Commission ready',
  none: 'No commission',
};

const commissionStatusShortLabels: Record<string, string> = {
  commission_pending: 'Pending',
  commission_ready: 'Ready',
  none: 'None',
};

const INTL_DURATION_OPTIONS = [3, 4, 5, 6, 7, 8, 9, 10] as const;

const initialCreateForm = {
  company_name: '',
  contact_name: '',
  email: '',
  phone: '',
  website: '',
  slug: '',
  referral_code: '',
  notes: '',
  status: 'approved' as PartnerStatus,
  enable_local_links: false,
  enable_international_links: true,
  intl_duration_days: 5,
  intl_price: '',
  intl_currency: 'usd' as IntlCurrency,
};

function validatePartnerLinkModes(enableLocal: boolean, enableIntl: boolean): boolean {
  if (!enableLocal && !enableIntl) {
    toast.error('Enable at least one link mode (local or international).');
    return false;
  }
  return true;
}

function buildReferralSampleUrls(
  referralCode: string,
  enableLocal: boolean,
  enableIntl: boolean
): { label: string; url: string }[] {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  const code = referralCode.trim() || 'CODE';
  const trainingId = '{trainingId}';
  const trainingTable = 'technical_trainings';
  const out: { label: string; url: string }[] = [];

  if (enableLocal) {
    out.push({
      label: 'Training (local)',
      url: `${origin}/services/technical-trainings/${trainingId}?ref=${encodeURIComponent(code)}`,
    });
    out.push({
      label: 'Payment (local)',
      url: `${origin}/payment?training_table=${trainingTable}&training_id=${trainingId}&ref=${encodeURIComponent(code)}&mode=local`,
    });
  }
  if (enableIntl) {
    out.push({
      label: 'Training (intl)',
      url: `${origin}/services/technical-trainings/${trainingId}?ref=${encodeURIComponent(code)}&mode=intl`,
    });
    out.push({
      label: 'Payment (intl)',
      url: `${origin}/payment?training_table=${trainingTable}&training_id=${trainingId}&ref=${encodeURIComponent(code)}&mode=intl`,
    });
  }

  return out;
}

function PartnerLinkModeFields({
  idPrefix,
  enableLocal,
  enableIntl,
  intlDuration,
  intlPrice,
  intlCurrency,
  onEnableLocalChange,
  onEnableIntlChange,
  onIntlDurationChange,
  onIntlPriceChange,
  onIntlCurrencyChange,
}: {
  idPrefix: string;
  enableLocal: boolean;
  enableIntl: boolean;
  intlDuration: number;
  intlPrice: string;
  intlCurrency: IntlCurrency;
  onEnableLocalChange: (value: boolean) => void;
  onEnableIntlChange: (value: boolean) => void;
  onIntlDurationChange: (value: number) => void;
  onIntlPriceChange: (value: string) => void;
  onIntlCurrencyChange: (value: IntlCurrency) => void;
}) {
  const localId = `${idPrefix}-enable-local`;
  const intlId = `${idPrefix}-enable-intl`;

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:gap-6">
        <div className="flex items-center gap-2">
          <Checkbox
            id={localId}
            checked={enableLocal}
            onCheckedChange={(checked) => onEnableLocalChange(checked === true)}
          />
          <Label htmlFor={localId} className="text-sm font-medium text-slate-700">
            Enable local links
          </Label>
        </div>
        <div className="flex items-center gap-2">
          <Checkbox
            id={intlId}
            checked={enableIntl}
            onCheckedChange={(checked) => onEnableIntlChange(checked === true)}
          />
          <Label htmlFor={intlId} className="text-sm font-medium text-slate-700">
            Enable international links
          </Label>
        </div>
      </div>
      {enableIntl ? (
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              International duration (days)
            </label>
            <Select
              value={String(intlDuration)}
              onValueChange={(value) => onIntlDurationChange(Number(value))}
            >
              <SelectTrigger className={adminFieldClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {INTL_DURATION_OPTIONS.map((days) => (
                  <SelectItem key={days} value={String(days)}>
                    {days} days
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">
              International price
              {intlCurrency === 'usd' ? ' (USD)' : intlCurrency === 'myr' ? ' (MYR)' : ''}
            </label>
            <input
              type="number"
              min={0}
              step="0.01"
              value={intlPrice}
              onChange={(e) => onIntlPriceChange(e.target.value)}
              placeholder={intlCurrency === 'usd' ? 'e.g. 1500 USD' : 'Optional'}
              className={adminFieldClass}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-slate-700">Currency</label>
            <Select
              value={intlCurrency}
              onValueChange={(value) => onIntlCurrencyChange(value as IntlCurrency)}
            >
              <SelectTrigger className={adminFieldClass}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="usd">USD</SelectItem>
                <SelectItem value="myr">MYR</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
      ) : null}
    </div>
  );
}

function PartnerSampleUrlList({
  referralCode,
  enableLocal,
  enableIntl,
  onCopy,
}: {
  referralCode: string;
  enableLocal: boolean;
  enableIntl: boolean;
  onCopy: (value: string, label: string) => void;
}) {
  const samples = buildReferralSampleUrls(referralCode, enableLocal, enableIntl);
  if (samples.length === 0) return null;

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
        Sample tracked URLs
      </p>
      <p className="mt-1 text-xs text-slate-500">
        Replace {'{trainingId}'} with a course ID from technical or non-technical trainings.
      </p>
      <ul className="mt-3 space-y-3">
        {samples.map((item) => (
          <li key={item.label}>
            <p className="text-xs font-medium text-slate-600">{item.label}</p>
            <div className="mt-1 flex items-start gap-2">
              <code className="flex-1 break-all rounded-md border border-slate-200 bg-white px-2 py-1.5 font-mono text-[11px] leading-relaxed text-slate-800">
                {item.url}
              </code>
              <AdminIconButton
                title={`Copy ${item.label}`}
                tone="primary"
                onClick={() => onCopy(item.url, item.label)}
              >
                <ClipboardDocumentIcon className="h-4 w-4" />
              </AdminIconButton>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default function AdminReferralsPage() {
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ReferralsTab>('partners');
  const [rows, setRows] = useState<ReferralPartner[]>([]);
  const [counts, setCounts] = useState<Counts>({
    pending: 0,
    approved: 0,
    rejected: 0,
    inactive: 0,
    total: 0,
  });
  const [leads, setLeads] = useState<ReferralLead[]>([]);
  const [leadCounts, setLeadCounts] = useState<LeadCounts>({
    total: 0,
    this_week: 0,
    completed: 0,
    commission_pending: 0,
    commission_ready: 0,
  });
  const [editing, setEditing] = useState<ReferralPartner | null>(null);
  const [editSlug, setEditSlug] = useState('');
  const [editCode, setEditCode] = useState('');
  const [editEnableLocal, setEditEnableLocal] = useState(false);
  const [editEnableIntl, setEditEnableIntl] = useState(true);
  const [editIntlDuration, setEditIntlDuration] = useState(5);
  const [editIntlPrice, setEditIntlPrice] = useState('');
  const [editIntlCurrency, setEditIntlCurrency] = useState<IntlCurrency>('usd');
  const [saving, setSaving] = useState(false);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [selectedLead, setSelectedLead] = useState<ReferralLead | null>(null);

  const loadData = useCallback(async () => {
    try {
      const [partnersResponse, leadsResponse] = await Promise.all([
        fetch('/api/admin/referral-partners'),
        fetch('/api/admin/referral-leads'),
      ]);
      const partnersPayload = await partnersResponse.json();
      const leadsPayload = await leadsResponse.json();

      if (!partnersResponse.ok) {
        throw new Error(partnersPayload.error || 'Failed to load partners');
      }
      if (!leadsResponse.ok) {
        throw new Error(leadsPayload.error || 'Failed to load referral leads');
      }

      setRows(partnersPayload.data || []);
      setCounts(
        partnersPayload.counts || {
          pending: 0,
          approved: 0,
          rejected: 0,
          inactive: 0,
          total: 0,
        }
      );
      setLeads(leadsPayload.data || []);
      setLeadCounts(
        leadsPayload.counts || {
          total: 0,
          this_week: 0,
          completed: 0,
          commission_pending: 0,
          commission_ready: 0,
        }
      );
    } catch (error) {
      logger.error('Admin referrals load error:', error);
      toast.error('Unable to load referral data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const createPartner = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    try {
      if (!createForm.company_name.trim() || !createForm.contact_name.trim() || !createForm.email.trim()) {
        toast.error('Company name, contact name, and email are required.');
        return;
      }
      if (!validatePartnerLinkModes(createForm.enable_local_links, createForm.enable_international_links)) {
        return;
      }

      const parsedIntlPrice =
        createForm.intl_price.trim() === '' ? null : Number(createForm.intl_price);
      if (createForm.intl_price.trim() !== '' && !Number.isFinite(parsedIntlPrice)) {
        toast.error('International price must be a valid number.');
        return;
      }

      const response = await fetch('/api/admin/referral-partners', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          company_name: createForm.company_name.trim(),
          contact_name: createForm.contact_name.trim(),
          email: createForm.email.trim(),
          phone: createForm.phone.trim() || null,
          website: createForm.website.trim() || null,
          slug: createForm.slug.trim() || undefined,
          referral_code: createForm.referral_code.trim() || undefined,
          notes: createForm.notes.trim() || null,
          status: createForm.status,
          enable_local_links: createForm.enable_local_links,
          enable_international_links: createForm.enable_international_links,
          intl_duration_days: createForm.intl_duration_days,
          intl_price: parsedIntlPrice,
          intl_currency: createForm.intl_currency,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to create partner');

      toast.success(
        createForm.status === 'approved'
          ? 'Referral tenant created and approved.'
          : 'Referral tenant created.'
      );
      setCreateForm(initialCreateForm);
      setShowCreateForm(false);
      await loadData();
    } catch (error) {
      logger.error('Create referral partner error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to create partner.');
    } finally {
      setSaving(false);
    }
  };

  const updatePartner = async (
    id: string,
    patch: Partial<{
      status: PartnerStatus;
      slug: string;
      referral_code: string;
      enable_local_links: boolean;
      enable_international_links: boolean;
      intl_duration_days: number;
      intl_price: number | null;
      intl_currency: IntlCurrency;
    }>
  ) => {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/referral-partners', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, ...patch }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Update failed');

      setRows((prev) => prev.map((row) => (row.id === id ? payload.data : row)));
      toast.success('Referral partner updated.');
      await loadData();
      setEditing(null);
    } catch (error) {
      logger.error('Update referral partner error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to update partner.');
    } finally {
      setSaving(false);
    }
  };

  const partnerPageUrl = (slug: string) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    return `${origin}/referral/${slug}`;
  };

  const copyText = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      toast.success(`${label} copied.`);
    } catch {
      toast.error('Unable to copy.');
    }
  };

  if (loading) return <AdminTablePageSkeleton />;

  const leadDetailBody = selectedLead ? (
    <div className="space-y-4 text-sm">
      <div>
        <p className="text-xs font-medium text-slate-500">Contact</p>
        <p className="mt-1 text-slate-900">{selectedLead.email}</p>
        {selectedLead.phone ? <p className="text-slate-700">{selectedLead.phone}</p> : null}
        {selectedLead.company ? <p className="text-slate-700">{selectedLead.company}</p> : null}
      </div>
      <div>
        <p className="text-xs font-medium text-slate-500">Partner attribution</p>
        <p className="mt-1 font-medium text-slate-900">
          {selectedLead.partner_company_name || 'Unknown partner'}
        </p>
        <p className="font-mono text-xs text-indigo-700">{selectedLead.referral_code}</p>
      </div>
      <div>
        <p className="text-xs font-medium text-slate-500">Training</p>
        <p className="mt-1 text-slate-900">{selectedLead.training_title || 'General enquiry'}</p>
      </div>
      <div>
        <p className="text-xs font-medium text-slate-500">Status</p>
        <div className="mt-1 flex flex-wrap items-center gap-2">
          <AdminBadge tone={leadStatusBadgeTone[selectedLead.status] || 'slate'}>
            {leadStatusLabels[selectedLead.status] || selectedLead.status}
          </AdminBadge>
          <AdminBadge
            tone={
              commissionStatusBadgeTone[selectedLead.commission_status || 'none'] || 'slate'
            }
          >
            {
              commissionStatusLabels[selectedLead.commission_status || 'none'] ||
              'No commission'
            }
          </AdminBadge>
        </div>
      </div>
      {selectedLead.locality_mode ||
      selectedLead.pax != null ||
      selectedLead.country ||
      selectedLead.nationality ||
      selectedLead.hr_name ||
      selectedLead.hr_email ? (
        <div>
          <p className="text-xs font-medium text-slate-500">Enquiry details</p>
          <dl className="mt-1 space-y-1 text-sm text-slate-700">
            {selectedLead.locality_mode ? (
              <div>
                <dt className="text-xs text-slate-500">Mode</dt>
                <dd className="capitalize">{selectedLead.locality_mode}</dd>
              </div>
            ) : null}
            {selectedLead.pax != null ? (
              <div>
                <dt className="text-xs text-slate-500">Pax</dt>
                <dd>{selectedLead.pax}</dd>
              </div>
            ) : null}
            {selectedLead.country ? (
              <div>
                <dt className="text-xs text-slate-500">Country</dt>
                <dd>{selectedLead.country}</dd>
              </div>
            ) : null}
            {selectedLead.nationality ? (
              <div>
                <dt className="text-xs text-slate-500">Nationality</dt>
                <dd>{selectedLead.nationality}</dd>
              </div>
            ) : null}
            {selectedLead.hr_name ? (
              <div>
                <dt className="text-xs text-slate-500">HR contact</dt>
                <dd>
                  {selectedLead.hr_name}
                  {selectedLead.hr_email ? ` · ${selectedLead.hr_email}` : ''}
                </dd>
              </div>
            ) : null}
          </dl>
        </div>
      ) : null}
      <div>
        <p className="text-xs font-medium text-slate-500">Message</p>
        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700">
          {selectedLead.message}
        </p>
      </div>
      {selectedLead.hr_email &&
      (selectedLead.submission_type === 'proforma_request' ||
        selectedLead.submission_type === 'training_enquiry' ||
        selectedLead.submission_type === 'custom_training') ? (
        <div>
          <AdminPrimaryButton
            type="button"
            onClick={async () => {
              try {
                const res = await fetch('/api/admin/email-hr-proforma', {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({ contact_submission_id: selectedLead.id }),
                });
                const data = await res.json();
                if (!res.ok) throw new Error(data.error || 'Failed to email HR');
                toast.success('Proforma emailed to HR (customer CC’d).');
              } catch (err) {
                toast.error(err instanceof Error ? err.message : 'Failed to email HR');
              }
            }}
          >
            Email HR (CC customer)
          </AdminPrimaryButton>
        </div>
      ) : null}
      <div>
        <p className="text-xs font-medium text-slate-500">Received</p>
        <p className="mt-1 text-slate-700">
          {new Date(selectedLead.created_at).toLocaleString('en-GB')}
        </p>
      </div>
    </div>
  ) : null;

  return (
    <AdminPageShell>
      <div
        className={
          activeTab === 'partners' && !showCreateForm && !editing ? 'max-lg:pb-20' : undefined
        }
      >
      <AdminPageHeader
        eyebrow={
          <AdminEyebrow>
            <UserGroupIcon className="h-3.5 w-3.5 shrink-0" />
            Partner program
          </AdminEyebrow>
        }
        title="Referrals"
        description="Onboard partners, share tracked training links, and review attributed leads for commission follow-up."
        actions={
          activeTab === 'partners' ? (
            <AdminPrimaryButton
              className="max-lg:!hidden"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setEditing(null);
              }}
            >
              {showCreateForm ? (
                <>
                  <XMarkIcon className="h-4 w-4" />
                  Close form
                </>
              ) : (
                <>
                  <PlusIcon className="h-4 w-4" />
                  Add referral tenant
                </>
              )}
            </AdminPrimaryButton>
          ) : (
            <AdminSecondaryButton href="/admin/contacts" className="max-lg:!hidden">
              Open contacts inbox
            </AdminSecondaryButton>
          )
        }
      />

      {activeTab === 'leads' ? (
        <div className="mb-4 lg:hidden">
          <AdminSecondaryButton href="/admin/contacts" className="w-full">
            Open contacts inbox
          </AdminSecondaryButton>
        </div>
      ) : null}

      <AdminFab
        label="Add tenant"
        hidden={activeTab !== 'partners' || showCreateForm || Boolean(editing)}
        onClick={() => {
          setEditing(null);
          setShowCreateForm(true);
        }}
      />

      <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab('partners');
            setSelectedLead(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
            activeTab === 'partners'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <UsersIcon className="h-4 w-4" />
          Partners
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === 'partners' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {counts.total}
          </span>
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('leads');
            setShowCreateForm(false);
            setEditing(null);
            setSelectedLead(null);
          }}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
            activeTab === 'leads'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <CheckCircleIcon className="h-4 w-4" />
          Successful referrals
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === 'leads' ? 'bg-indigo-50 text-indigo-700' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {leadCounts.total}
          </span>
        </button>
      </div>

      <SwapPanel id={activeTab}>
      {activeTab === 'partners' && counts.pending > 0 ? (
        <AdminCallout icon={<ClockIcon className="h-5 w-5 text-amber-600" />}>
          <p className="font-medium">
            {counts.pending} partner application{counts.pending === 1 ? '' : 's'} awaiting review
          </p>
          <p className="mt-0.5 text-amber-800/80">
            Filter by Pending below to approve or reject applicants.
          </p>
        </AdminCallout>
      ) : null}

      {activeTab === 'partners' ? (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <AdminMetricCard label="Pending" value={counts.pending} hint="Needs review" tone="amber" />
          <AdminMetricCard label="Approved" value={counts.approved} hint="Live partner pages" tone="emerald" />
          <AdminMetricCard label="Inactive" value={counts.inactive} hint="Paused tenants" tone="slate" />
          <AdminMetricCard label="Total partners" value={counts.total} hint="All statuses" tone="indigo" />
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <AdminMetricCard label="Attributed leads" value={leadCounts.total} hint="From tracked links" tone="indigo" />
          <AdminMetricCard label="This week" value={leadCounts.this_week} hint="Last 7 days" tone="sky" />
          <AdminMetricCard label="Completed" value={leadCounts.completed} hint="Marked done in contacts" tone="emerald" />
          <AdminMetricCard
            label="Commission pending"
            value={leadCounts.commission_pending}
            hint="Awaiting payment"
            tone="amber"
          />
          <AdminMetricCard
            label="Commission ready"
            value={leadCounts.commission_ready}
            hint="Paid via referral"
            tone="emerald"
          />
        </div>
      )}

      {activeTab === 'partners' && showCreateForm ? (
        <AdminPanel
          title="Add referral tenant"
          description="Creates `/referral/[slug]`. Leave slug and code blank to auto-generate."
        >
          <form onSubmit={createPartner} className="space-y-6">
            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Required details
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Company name *</label>
                  <input
                    required
                    value={createForm.company_name}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, company_name: e.target.value }))}
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Contact name *</label>
                  <input
                    required
                    value={createForm.contact_name}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, contact_name: e.target.value }))}
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Email *</label>
                  <input
                    required
                    type="email"
                    value={createForm.email}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Status</label>
                  <Select
                    value={createForm.status}
                    onValueChange={(value) =>
                      setCreateForm((prev) => ({ ...prev, status: value as PartnerStatus }))
                    }
                  >
                    <SelectTrigger className={adminFieldClass}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="approved">Approved (page live)</SelectItem>
                      <SelectItem value="pending">Pending</SelectItem>
                      <SelectItem value="inactive">Inactive</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Optional identity
              </h3>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Phone</label>
                  <input
                    value={createForm.phone}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Website</label>
                  <input
                    value={createForm.website}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, website: e.target.value }))}
                    placeholder="https://"
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Slug</label>
                  <input
                    value={createForm.slug}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, slug: e.target.value }))}
                    placeholder="acme-training"
                    className={adminFieldClass}
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Referral code</label>
                  <input
                    value={createForm.referral_code}
                    onChange={(e) =>
                      setCreateForm((prev) => ({
                        ...prev,
                        referral_code: e.target.value.toUpperCase(),
                      }))
                    }
                    placeholder="ACME12AB"
                    className={adminFieldClass}
                  />
                </div>
                <div className="md:col-span-2">
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Notes</label>
                  <textarea
                    value={createForm.notes}
                    onChange={(e) => setCreateForm((prev) => ({ ...prev, notes: e.target.value }))}
                    rows={3}
                    className={adminFieldClass}
                  />
                </div>
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tracked link modes
              </h3>
              <PartnerLinkModeFields
                idPrefix="create-partner"
                enableLocal={createForm.enable_local_links}
                enableIntl={createForm.enable_international_links}
                intlDuration={createForm.intl_duration_days}
                intlPrice={createForm.intl_price}
                intlCurrency={createForm.intl_currency}
                onEnableLocalChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, enable_local_links: value }))
                }
                onEnableIntlChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, enable_international_links: value }))
                }
                onIntlDurationChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, intl_duration_days: value }))
                }
                onIntlPriceChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, intl_price: value }))
                }
                onIntlCurrencyChange={(value) =>
                  setCreateForm((prev) => ({ ...prev, intl_currency: value }))
                }
              />
              {createForm.status === 'approved' ? (
                <div className="mt-4">
                  <PartnerSampleUrlList
                    referralCode={createForm.referral_code}
                    enableLocal={createForm.enable_local_links}
                    enableIntl={createForm.enable_international_links}
                    onCopy={copyText}
                  />
                </div>
              ) : null}
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-4">
              <AdminSecondaryButton
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setCreateForm(initialCreateForm);
                }}
              >
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit" disabled={saving}>
                {saving ? 'Creating...' : 'Create tenant'}
              </AdminPrimaryButton>
            </div>
          </form>
        </AdminPanel>
      ) : null}

      {activeTab === 'partners' && editing ? (
        <AdminPanel
          tone="accent"
          title="Edit partner identity"
          description={editing.company_name}
          footer={
            <>
              <AdminSecondaryButton type="button" onClick={() => setEditing(null)}>
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton
                type="button"
                disabled={saving}
                onClick={() => {
                  if (!validatePartnerLinkModes(editEnableLocal, editEnableIntl)) return;
                  const parsedIntlPrice =
                    editIntlPrice.trim() === '' ? null : Number(editIntlPrice);
                  if (editIntlPrice.trim() !== '' && !Number.isFinite(parsedIntlPrice)) {
                    toast.error('International price must be a valid number.');
                    return;
                  }
                  updatePartner(editing.id, {
                    slug: editSlug,
                    referral_code: editCode,
                    enable_local_links: editEnableLocal,
                    enable_international_links: editEnableIntl,
                    intl_duration_days: editIntlDuration,
                    intl_price: parsedIntlPrice,
                    intl_currency: editIntlCurrency,
                  });
                }}
              >
                Save changes
              </AdminPrimaryButton>
            </>
          }
        >
          <div className="mb-2 flex justify-end">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-md p-1 text-slate-500 hover:bg-white hover:text-slate-800"
              aria-label="Close edit panel"
            >
              <XMarkIcon className="h-5 w-5" />
            </button>
          </div>
          <div className="space-y-6">
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Slug</label>
                <input
                  value={editSlug}
                  onChange={(e) => setEditSlug(e.target.value)}
                  className={adminFieldClass}
                />
                <p className="mt-1 text-xs text-slate-500">Public page: /referral/{editSlug || '…'}</p>
              </div>
              <div>
                <label className="mb-1.5 block text-sm font-medium text-slate-700">Referral code</label>
                <input
                  value={editCode}
                  onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                  className={adminFieldClass}
                />
                <p className="mt-1 text-xs text-slate-500">Used as ?ref= on training links</p>
              </div>
            </div>
            <div>
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Tracked link modes
              </h3>
              <PartnerLinkModeFields
                idPrefix="edit-partner"
                enableLocal={editEnableLocal}
                enableIntl={editEnableIntl}
                intlDuration={editIntlDuration}
                intlPrice={editIntlPrice}
                intlCurrency={editIntlCurrency}
                onEnableLocalChange={setEditEnableLocal}
                onEnableIntlChange={setEditEnableIntl}
                onIntlDurationChange={setEditIntlDuration}
                onIntlPriceChange={setEditIntlPrice}
                onIntlCurrencyChange={setEditIntlCurrency}
              />
            </div>
            {editing.status === 'approved' ? (
              <PartnerSampleUrlList
                referralCode={editCode}
                enableLocal={editEnableLocal}
                enableIntl={editEnableIntl}
                onCopy={copyText}
              />
            ) : null}
          </div>
        </AdminPanel>
      ) : null}

      <div className="flex flex-col gap-6 lg:flex-row">
        <div className={selectedLead && activeTab === 'leads' ? 'lg:w-2/3' : 'w-full'}>
          {activeTab === 'partners' ? (
            <DataTable
              data={rows}
              searchable
              searchPlaceholder="Search company, contact, email, or code..."
              pageSize={20}
              columns={[
                {
                  key: 'company_name',
                  label: 'Company',
                  sortable: true,
                  width: '20%',
                  render: (item) => (
                    <div>
                      <AdminWrapText className="font-medium text-slate-900">{item.company_name}</AdminWrapText>
                      <p className="mt-0.5 font-mono text-xs text-slate-500">/{item.slug}</p>
                    </div>
                  ),
                },
                {
                  key: 'contact_name',
                  label: 'Contact',
                  sortable: true,
                  width: '18%',
                  render: (item) => (
                    <div>
                      <p className="text-sm text-slate-900">{item.contact_name}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                      {item.phone ? <p className="text-xs text-slate-400">{item.phone}</p> : null}
                    </div>
                  ),
                },
                {
                  key: 'referral_code',
                  label: 'Code',
                  sortable: true,
                  width: '12%',
                  render: (item) => (
                    <button
                      type="button"
                      onClick={() => copyText(item.referral_code, 'Referral code')}
                      className="inline-flex items-center gap-1 rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 font-mono text-xs font-medium text-indigo-700 hover:bg-indigo-100"
                    >
                      <ClipboardDocumentIcon className="h-3.5 w-3.5" />
                      {item.referral_code}
                    </button>
                  ),
                },
                {
                  key: 'enable_local_links',
                  label: 'Local',
                  sortable: true,
                  width: '12%',
                  cellClassName: 'whitespace-nowrap',
                  render: (item) =>
                    item.enable_local_links ? (
                      <div>
                        <AdminBadge tone="sky">Local on</AdminBadge>
                        <p className="mt-1 text-[11px] text-slate-500">3 days · quote</p>
                      </div>
                    ) : (
                      <AdminBadge tone="slate">Local off</AdminBadge>
                    ),
                },
                {
                  key: 'enable_international_links',
                  label: 'International',
                  sortable: true,
                  width: '18%',
                  render: (item) =>
                    item.enable_international_links ? (
                      <div>
                        <AdminBadge tone="indigo">Intl on</AdminBadge>
                        <p className="mt-1 text-[11px] leading-snug text-slate-600">
                          {item.intl_duration_days} day
                          {item.intl_duration_days === 1 ? '' : 's'}
                          {item.intl_price != null
                            ? ` · ${formatMoney(Number(item.intl_price), item.intl_currency || 'usd')}`
                            : ' · price not set'}
                        </p>
                      </div>
                    ) : (
                      <AdminBadge tone="slate">Intl off</AdminBadge>
                    ),
                },
                {
                  key: 'status',
                  label: 'Status',
                  sortable: true,
                  width: '1%',
                  cellClassName: 'whitespace-nowrap',
                  render: (item) => (
                    <AdminBadge tone={partnerStatusBadgeTone[item.status]}>
                      {statusLabels[item.status]}
                    </AdminBadge>
                  ),
                },
                {
                  key: 'created_at',
                  label: 'Created',
                  sortable: true,
                  width: '10%',
                  render: (item) => (
                    <span className="text-sm text-slate-600">
                      {new Date(item.created_at).toLocaleDateString('en-GB')}
                    </span>
                  ),
                },
              ]}
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  type: 'select',
                  options: [
                    { value: 'pending', label: 'Pending' },
                    { value: 'approved', label: 'Approved' },
                    { value: 'rejected', label: 'Rejected' },
                    { value: 'inactive', label: 'Inactive' },
                  ],
                },
                {
                  key: 'enable_local_links',
                  label: 'Local links',
                  type: 'select',
                  options: [
                    { value: 'true', label: 'Enabled' },
                    { value: 'false', label: 'Disabled' },
                  ],
                },
                {
                  key: 'enable_international_links',
                  label: 'Intl links',
                  type: 'select',
                  options: [
                    { value: 'true', label: 'Enabled' },
                    { value: 'false', label: 'Disabled' },
                  ],
                },
              ]}
              actions={(item) => (
                <>
                  {item.status === 'pending' ? (
                    <>
                      <AdminIconButton
                        title="Approve"
                        tone="success"
                        onClick={() => updatePartner(item.id, { status: 'approved' })}
                      >
                        <CheckIcon className="h-4 w-4" />
                      </AdminIconButton>
                      <AdminIconButton
                        title="Reject"
                        tone="danger"
                        onClick={() => updatePartner(item.id, { status: 'rejected' })}
                      >
                        <XMarkIcon className="h-4 w-4" />
                      </AdminIconButton>
                    </>
                  ) : null}
                  {item.status === 'approved' ? (
                    <>
                      <AdminIconButton
                        title="Copy page link"
                        tone="primary"
                        onClick={() => copyText(partnerPageUrl(item.slug), 'Partner page URL')}
                      >
                        <ClipboardDocumentIcon className="h-4 w-4" />
                      </AdminIconButton>
                      <AdminIconButton
                        title="Open partner page"
                        tone="neutral"
                        onClick={() =>
                          window.open(partnerPageUrl(item.slug), '_blank', 'noopener,noreferrer')
                        }
                      >
                        <ArrowTopRightOnSquareIcon className="h-4 w-4" />
                      </AdminIconButton>
                      <AdminIconButton
                        title="Deactivate"
                        tone="neutral"
                        onClick={() => updatePartner(item.id, { status: 'inactive' })}
                      >
                        <NoSymbolIcon className="h-4 w-4" />
                      </AdminIconButton>
                    </>
                  ) : null}
                  {item.status === 'inactive' ? (
                    <AdminIconButton
                      title="Reactivate"
                      tone="success"
                      onClick={() => updatePartner(item.id, { status: 'approved' })}
                    >
                      <ArrowPathIcon className="h-4 w-4" />
                    </AdminIconButton>
                  ) : null}
                  <AdminEditButton
                    onClick={() => {
                      setShowCreateForm(false);
                      setEditing(item);
                      setEditSlug(item.slug);
                      setEditCode(item.referral_code);
                      setEditEnableLocal(Boolean(item.enable_local_links));
                      setEditEnableIntl(
                        item.enable_international_links !== undefined
                          ? Boolean(item.enable_international_links)
                          : true
                      );
                      setEditIntlDuration(item.intl_duration_days ?? 5);
                      setEditIntlPrice(
                        item.intl_price != null && item.intl_price !== undefined
                          ? String(item.intl_price)
                          : ''
                      );
                      setEditIntlCurrency(item.intl_currency ?? 'usd');
                    }}
                  />
                </>
              )}
              emptyMessage="No referral partners yet. Add a tenant or wait for /referral applications."
            />
          ) : (
            <DataTable
              data={leads}
              searchable
              searchPlaceholder="Search lead, partner, training, or referral code..."
              pageSize={25}
              onRowClick={(item) => setSelectedLead(item)}
              columns={[
                {
                  key: 'partner_company_name',
                  label: 'Partner',
                  sortable: true,
                  width: '18%',
                  render: (item) => (
                    <div>
                      <AdminWrapText className="font-medium text-slate-900">
                        {item.partner_company_name || 'Unknown partner'}
                      </AdminWrapText>
                      {item.partner_slug ? (
                        <p className="font-mono text-xs text-slate-500">/{item.partner_slug}</p>
                      ) : null}
                    </div>
                  ),
                },
                {
                  key: 'referral_code',
                  label: 'Code',
                  sortable: true,
                  width: '12%',
                  render: (item) => (
                    <span className="inline-flex rounded-md border border-indigo-200 bg-indigo-50 px-2 py-1 font-mono text-xs font-medium text-indigo-700">
                      {item.referral_code || '—'}
                    </span>
                  ),
                },
                {
                  key: 'name',
                  label: 'Lead',
                  sortable: true,
                  width: '20%',
                  render: (item) => (
                    <div>
                      <p className="text-sm font-medium text-slate-900">{item.name}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                      {item.company ? <p className="text-xs text-slate-400">{item.company}</p> : null}
                    </div>
                  ),
                },
                {
                  key: 'training_title',
                  label: 'Training',
                  sortable: true,
                  width: '18%',
                  render: (item) => (
                    <div>
                      <AdminWrapText className="text-sm text-slate-900">
                        {item.training_title || 'General enquiry'}
                      </AdminWrapText>
                      <p className="text-xs text-slate-500">
                        {item.submission_type === 'training_enquiry'
                          ? 'Training enquiry'
                          : item.submission_type === 'proforma_request'
                            ? 'Proforma'
                            : item.submission_type === 'payment'
                              ? 'Payment'
                              : 'General'}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  label: 'Lead',
                  sortable: true,
                  width: '1%',
                  cellClassName: 'whitespace-nowrap',
                  render: (item) => (
                    <AdminBadge tone={leadStatusBadgeTone[item.status] || 'slate'}>
                      {leadStatusLabels[item.status] || item.status}
                    </AdminBadge>
                  ),
                },
                {
                  key: 'commission_status',
                  label: 'Commission',
                  sortable: true,
                  width: '1%',
                  cellClassName: 'whitespace-nowrap',
                  render: (item) => {
                    const key = item.commission_status || 'none';
                    return (
                      <AdminBadge tone={commissionStatusBadgeTone[key] || 'slate'}>
                        {commissionStatusShortLabels[key] || key}
                      </AdminBadge>
                    );
                  },
                },
                {
                  key: 'created_at',
                  label: 'Received',
                  sortable: true,
                  width: '12%',
                  render: (item) => (
                    <div className="text-sm text-slate-600">
                      {new Date(item.created_at).toLocaleDateString('en-GB')}
                      <div className="text-xs text-slate-400">
                        {new Date(item.created_at).toLocaleTimeString('en-GB', {
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </div>
                    </div>
                  ),
                },
              ]}
              filters={[
                {
                  key: 'status',
                  label: 'Lead status',
                  type: 'select',
                  options: [
                    { value: 'new', label: 'New' },
                    { value: 'in_progress', label: 'In Progress' },
                    { value: 'completed', label: 'Completed' },
                    { value: 'archived', label: 'Archived' },
                  ],
                },
                {
                  key: 'commission_status',
                  label: 'Commission',
                  type: 'select',
                  options: [
                    { value: 'commission_pending', label: 'Pending' },
                    { value: 'commission_ready', label: 'Ready' },
                    { value: 'null', label: 'None' },
                  ],
                },
                {
                  key: 'submission_type',
                  label: 'Type',
                  type: 'select',
                  options: [
                    { value: 'training_enquiry', label: 'Training enquiry' },
                    { value: 'proforma_request', label: 'Proforma' },
                    { value: 'payment', label: 'Payment' },
                    { value: 'general', label: 'General' },
                  ],
                },
              ]}
              actions={(item) => (
                <AdminIconButton
                  title="View details"
                  tone="primary"
                  onClick={() => setSelectedLead(item)}
                >
                  <EyeIcon className="h-4 w-4" />
                </AdminIconButton>
              )}
              emptyMessage="No successful referrals yet. Leads appear when visitors submit enquiries via a partner ?ref= link."
            />
          )}
        </div>

        {activeTab === 'leads' && selectedLead ? (
          <aside className="hidden w-full self-start rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:block lg:w-1/3">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  Lead detail
                </p>
                <h2 className="mt-1 text-lg font-semibold text-slate-900">{selectedLead.name}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedLead(null)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <XMarkIcon className="h-5 w-5" />
              </button>
            </div>

            {leadDetailBody}

            <AdminPrimaryButton href="/admin/contacts" className="mt-5 w-full">
              Manage in contacts
            </AdminPrimaryButton>
          </aside>
        ) : null}
      </div>
      </SwapPanel>

      <AdminMobileSheet
        open={activeTab === 'leads' && Boolean(selectedLead)}
        onClose={() => setSelectedLead(null)}
        title={selectedLead?.name || 'Lead detail'}
      >
        {selectedLead ? (
          <div>
            {leadDetailBody}
            <AdminPrimaryButton href="/admin/contacts" className="mt-5 w-full">
              Manage in contacts
            </AdminPrimaryButton>
          </div>
        ) : null}
      </AdminMobileSheet>
      </div>
    </AdminPageShell>
  );
}
