'use client';

import { useCallback, useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import DataTable from '@/app/components/admin/DataTable';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import { logger } from '@/app/lib/logger';

type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'inactive';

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

function openContactsAdmin() {
  window.location.href = '/admin/contacts';
}

interface LeadCounts {
  total: number;
  this_week: number;
  completed: number;
}

type ReferralsTab = 'partners' | 'leads';

const statusStyles: Record<PartnerStatus, string> = {
  pending: 'bg-yellow-100 text-yellow-800',
  approved: 'bg-green-100 text-green-800',
  rejected: 'bg-red-100 text-red-800',
  inactive: 'bg-gray-100 text-gray-700',
};

const leadStatusStyles: Record<string, string> = {
  new: 'bg-green-100 text-green-800',
  in_progress: 'bg-yellow-100 text-yellow-800',
  completed: 'bg-blue-100 text-blue-800',
  archived: 'bg-gray-100 text-gray-700',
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

  return (
    <div className="mx-auto max-w-7xl p-4 lg:p-8">
      <motion.div initial={{ opacity: 0, y: -16 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <h1 className="text-2xl lg:text-3xl font-bold text-gray-900">Referrals</h1>
            <p className="mt-1 text-gray-600">
              Manage referral tenants and track successful leads attributed from partner links.
            </p>
          </div>
          {activeTab === 'partners' ? (
            <button
              type="button"
              onClick={() => {
                setShowCreateForm((prev) => !prev);
                setEditing(null);
              }}
              className="rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {showCreateForm ? 'Close Form' : 'Add Referral Tenant'}
            </button>
          ) : null}
        </div>
      </motion.div>

      <div className="mb-6 flex gap-2 border-b border-gray-200">
        <button
          type="button"
          onClick={() => setActiveTab('partners')}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'partners'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Partners ({counts.total})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab('leads');
            setShowCreateForm(false);
            setEditing(null);
          }}
          className={`border-b-2 px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === 'leads'
              ? 'border-indigo-600 text-indigo-700'
              : 'border-transparent text-gray-500 hover:text-gray-800'
          }`}
        >
          Successful Referrals ({leadCounts.total})
        </button>
      </div>

      {activeTab === 'partners' ? (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            { label: 'Pending', value: counts.pending },
            { label: 'Approved', value: counts.approved },
            { label: 'Inactive', value: counts.inactive },
            { label: 'Total', value: counts.total },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-gray-500">{card.label}</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">{card.value}</p>
            </div>
          ))}
        </div>
      ) : (
        <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-3">
          {[
            { label: 'Attributed leads', value: leadCounts.total },
            { label: 'This week', value: leadCounts.this_week },
            { label: 'Completed', value: leadCounts.completed },
          ].map((card) => (
            <div key={card.label} className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
              <p className="text-xs uppercase tracking-wide text-gray-500">{card.label}</p>
              <p className="mt-1 text-2xl font-semibold text-gray-900">{card.value}</p>
            </div>
          ))}
        </div>
      )}

      {activeTab === 'partners' && showCreateForm ? (
        <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm lg:p-6">
          <h2 className="text-lg font-semibold text-gray-900">Add referral tenant</h2>
          <p className="mt-1 text-sm text-gray-600">
            Creates a partner page at /referral/[slug]. Leave slug/code blank to auto-generate.
          </p>
          <form onSubmit={createPartner} className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Company name *</label>
              <input
                required
                value={createForm.company_name}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, company_name: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Contact name *</label>
              <input
                required
                value={createForm.contact_name}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, contact_name: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Email *</label>
              <input
                required
                type="email"
                value={createForm.email}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, email: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Phone</label>
              <input
                value={createForm.phone}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, phone: e.target.value }))}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Website</label>
              <input
                value={createForm.website}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, website: e.target.value }))}
                placeholder="https://"
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Status</label>
              <select
                value={createForm.status}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, status: e.target.value as PartnerStatus }))
                }
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              >
                <option value="approved">Approved (page live)</option>
                <option value="pending">Pending</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Slug (optional)</label>
              <input
                value={createForm.slug}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, slug: e.target.value }))}
                placeholder="acme-training"
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">
                Referral code (optional)
              </label>
              <input
                value={createForm.referral_code}
                onChange={(e) =>
                  setCreateForm((prev) => ({ ...prev, referral_code: e.target.value.toUpperCase() }))
                }
                placeholder="ACME12AB"
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div className="md:col-span-2">
              <label className="mb-1 block text-sm font-medium text-gray-700">Notes</label>
              <textarea
                value={createForm.notes}
                onChange={(e) => setCreateForm((prev) => ({ ...prev, notes: e.target.value }))}
                rows={3}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div className="md:col-span-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setCreateForm(initialCreateForm);
                }}
                className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
              >
                {saving ? 'Creating...' : 'Create Tenant'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {activeTab === 'partners' && editing ? (
        <div className="mb-6 rounded-xl border border-gray-200 bg-white p-4 shadow-sm">
          <h2 className="text-lg font-semibold text-gray-900">
            Edit partner — {editing.company_name}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Slug</label>
              <input
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-medium text-gray-700">Referral code</label>
              <input
                value={editCode}
                onChange={(e) => setEditCode(e.target.value.toUpperCase())}
                className="w-full rounded-lg border border-gray-300 px-3 py-2"
              />
            </div>
          </div>
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                updatePartner(editing.id, { slug: editSlug, referral_code: editCode })
              }
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700"
            >
              Cancel
            </button>
          </div>
        </div>
      ) : null}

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
              render: (item) => (
                <div>
                  <p className="font-medium text-gray-900">{item.company_name}</p>
                  <p className="text-xs text-gray-500">/{item.slug}</p>
                </div>
              ),
            },
            {
              key: 'contact_name',
              label: 'Contact',
              sortable: true,
              render: (item) => (
                <div>
                  <p className="text-sm text-gray-900">{item.contact_name}</p>
                  <p className="text-xs text-gray-500">{item.email}</p>
                </div>
              ),
            },
            {
              key: 'referral_code',
              label: 'Code',
              sortable: true,
              render: (item) => (
                <button
                  type="button"
                  onClick={() => copyText(item.referral_code, 'Referral code')}
                  className="rounded border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-700 hover:bg-indigo-50"
                >
                  {item.referral_code}
                </button>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              sortable: true,
              render: (item) => (
                <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyles[item.status]}`}>
                  {item.status}
                </span>
              ),
            },
            {
              key: 'created_at',
              label: 'Applied',
              sortable: true,
              render: (item) => new Date(item.created_at).toLocaleDateString('en-GB'),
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
            <div className="flex flex-wrap gap-1.5">
              {item.status === 'pending' ? (
                <>
                  <button
                    type="button"
                    onClick={() => updatePartner(item.id, { status: 'approved' })}
                    className="rounded border border-green-600 px-2 py-1 text-xs text-green-700 hover:bg-green-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePartner(item.id, { status: 'rejected' })}
                    className="rounded border border-red-500 px-2 py-1 text-xs text-red-600 hover:bg-red-50"
                  >
                    Reject
                  </button>
                </>
              ) : null}
              {item.status === 'approved' ? (
                <>
                  <button
                    type="button"
                    onClick={() => copyText(partnerPageUrl(item.slug), 'Partner page URL')}
                    className="rounded border border-indigo-600 px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-50"
                  >
                    Copy page
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open(partnerPageUrl(item.slug), '_blank', 'noopener,noreferrer')}
                    className="rounded border border-gray-400 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    Open
                  </button>
                  <button
                    type="button"
                    onClick={() => updatePartner(item.id, { status: 'inactive' })}
                    className="rounded border border-gray-400 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                  >
                    Deactivate
                  </button>
                </>
              ) : null}
              {item.status === 'inactive' ? (
                <button
                  type="button"
                  onClick={() => updatePartner(item.id, { status: 'approved' })}
                  className="rounded border border-green-600 px-2 py-1 text-xs text-green-700 hover:bg-green-50"
                >
                  Reactivate
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => {
                  setEditing(item);
                  setEditSlug(item.slug);
                  setEditCode(item.referral_code);
                }}
                className="rounded border border-gray-400 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
              >
                Edit
              </button>
            </div>
          )}
          emptyMessage="No referral partners yet."
        />
      ) : (
        <DataTable
          data={leads}
          searchable
          searchPlaceholder="Search lead, partner, training, or referral code..."
          pageSize={25}
          columns={[
            {
              key: 'partner_company_name',
              label: 'Partner',
              sortable: true,
              render: (item) => (
                <div>
                  <p className="font-medium text-gray-900">
                    {item.partner_company_name || 'Unknown partner'}
                  </p>
                  {item.partner_slug ? (
                    <p className="text-xs text-gray-500">/{item.partner_slug}</p>
                  ) : null}
                </div>
              ),
            },
            {
              key: 'referral_code',
              label: 'Code',
              sortable: true,
              render: (item) => (
                <span className="rounded border border-indigo-200 px-2 py-1 text-xs font-medium text-indigo-700">
                  {item.referral_code || '—'}
                </span>
              ),
            },
            {
              key: 'name',
              label: 'Lead',
              sortable: true,
              render: (item) => (
                <div>
                  <p className="text-sm font-medium text-gray-900">{item.name}</p>
                  <p className="text-xs text-gray-500">{item.email}</p>
                  {item.company ? <p className="text-xs text-gray-400">{item.company}</p> : null}
                </div>
              ),
            },
            {
              key: 'training_title',
              label: 'Training',
              sortable: true,
              render: (item) => (
                <div>
                  <p className="text-sm text-gray-900">{item.training_title || 'General enquiry'}</p>
                  <p className="text-xs text-gray-500">
                    {item.submission_type === 'training_enquiry' ? 'Training enquiry' : 'General'}
                  </p>
                </div>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              sortable: true,
              render: (item) => (
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    leadStatusStyles[item.status] || 'bg-gray-100 text-gray-700'
                  }`}
                >
                  {item.status}
                </span>
              ),
            },
            {
              key: 'created_at',
              label: 'Received',
              sortable: true,
              render: (item) => (
                <div className="text-sm text-gray-500">
                  {new Date(item.created_at).toLocaleDateString('en-GB')}
                  <div className="text-xs text-gray-400">
                    {new Date(item.created_at).toLocaleTimeString('en-GB')}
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
            <button
              type="button"
              onClick={openContactsAdmin}
              className="rounded border border-indigo-600 px-2 py-1 text-xs text-indigo-700 hover:bg-indigo-50"
              title={item.message?.slice(0, 120) || 'Open contacts'}
            >
              Open contacts
            </button>
          )}
          emptyMessage="No successful referrals yet. Leads appear here when visitors submit enquiries via a partner ?ref= link."
        />
      )}
    </div>
  );
}
