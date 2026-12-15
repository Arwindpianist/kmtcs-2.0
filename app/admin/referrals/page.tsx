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
import { logger } from '@/app/lib/logger';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';

type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'inactive';
type ReferralsTab = 'partners' | 'leads';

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
  created_at: string;
}

interface LeadCounts {
  total: number;
  this_week: number;
  completed: number;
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
};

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
  });
  const [editing, setEditing] = useState<ReferralPartner | null>(null);
  const [editSlug, setEditSlug] = useState('');
  const [editCode, setEditCode] = useState('');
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
    patch: Partial<{ status: PartnerStatus; slug: string; referral_code: string }>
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
        <AdminBadge tone={leadStatusBadgeTone[selectedLead.status] || 'slate'}>
          {leadStatusLabels[selectedLead.status] || selectedLead.status}
        </AdminBadge>
      </div>
      <div>
        <p className="text-xs font-medium text-slate-500">Message</p>
        <p className="mt-1 whitespace-pre-wrap leading-relaxed text-slate-700">
          {selectedLead.message}
        </p>
      </div>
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
        <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-3">
          <AdminMetricCard label="Attributed leads" value={leadCounts.total} hint="From tracked links" tone="indigo" />
          <AdminMetricCard label="This week" value={leadCounts.this_week} hint="Last 7 days" tone="sky" />
          <AdminMetricCard label="Completed" value={leadCounts.completed} hint="Marked done in contacts" tone="emerald" />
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
                onClick={() => updatePartner(editing.id, { slug: editSlug, referral_code: editCode })}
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
                  width: '24%',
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
                  width: '22%',
                  render: (item) => (
                    <div>
                      <p className="text-sm text-slate-900">{item.contact_name}</p>
                      <p className="text-xs text-slate-500">{item.email}</p>
                    </div>
                  ),
                },
                {
                  key: 'referral_code',
                  label: 'Code',
                  sortable: true,
                  width: '14%',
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
                  width: '12%',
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
                  width: '20%',
                  render: (item) => (
                    <div>
                      <AdminWrapText className="text-sm text-slate-900">
                        {item.training_title || 'General enquiry'}
                      </AdminWrapText>
                      <p className="text-xs text-slate-500">
                        {item.submission_type === 'training_enquiry'
                          ? 'Training enquiry'
                          : 'General'}
                      </p>
                    </div>
                  ),
                },
                {
                  key: 'status',
                  label: 'Status',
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
                  key: 'submission_type',
                  label: 'Type',
                  type: 'select',
                  options: [
                    { value: 'training_enquiry', label: 'Training enquiry' },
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
