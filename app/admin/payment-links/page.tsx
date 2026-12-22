'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import DataTable from '@/app/components/admin/DataTable';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import { logger } from '@/app/lib/logger';
import {
  ArrowPathIcon,
  ArrowTopRightOnSquareIcon,
  ClipboardDocumentIcon,
  NoSymbolIcon,
  PencilSquareIcon,
} from '@heroicons/react/24/outline';
import {
  AdminBadge,
  AdminFab,
  AdminIconButton,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminWrapText,
  adminFieldClass,
} from '@/app/components/admin/AdminUI';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';

type TrainingTable = 'technical_trainings' | 'non_technical_trainings';
type AmountMode = 'total' | 'per_head';
type Currency = 'myr' | 'usd';
type LocalityMode = 'local' | 'international';

interface TrainingOption {
  id: string;
  title: string;
  training_table: TrainingTable;
  training_label: string;
  price: number | null;
  duration: string | null;
  duration_days: number | null;
  enable_local?: boolean;
  enable_international?: boolean;
}

interface PaymentLinkRow {
  id: string;
  training_table: TrainingTable;
  training_id: string;
  training_title: string;
  amount_mode: AmountMode;
  amount_myr: number;
  currency?: Currency;
  duration_days?: number | null;
  payment_link_url: string;
  customer_name: string | null;
  company_name: string | null;
  customer_email: string | null;
  notes?: string | null;
  status: boolean;
  locality_mode?: LocalityMode;
  created_at: string;
}

interface PaymentLinkForm {
  training_id: string;
  training_table: TrainingTable;
  amount_mode: AmountMode;
  amount_myr: string;
  locality_mode: LocalityMode;
  customer_name: string;
  company_name: string;
  customer_email: string;
  notes: string;
}

const initialForm: PaymentLinkForm = {
  training_id: '',
  training_table: 'technical_trainings',
  amount_mode: 'total',
  amount_myr: '',
  locality_mode: 'local',
  customer_name: '',
  company_name: '',
  customer_email: '',
  notes: '',
};

function formatMoney(amount: number, currency?: string | null) {
  const prefix = currency === 'usd' ? 'USD' : 'RM';
  return `${prefix} ${Number(amount || 0).toFixed(2)}`;
}

export default function AdminPaymentLinksPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [rows, setRows] = useState<PaymentLinkRow[]>([]);
  const [trainings, setTrainings] = useState<TrainingOption[]>([]);
  const [trainingSearch, setTrainingSearch] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<PaymentLinkRow | null>(null);
  const [form, setForm] = useState<PaymentLinkForm>(initialForm);

  const loadPageData = useCallback(async () => {
    try {
      const [paymentResponse, technicalResponse, nonTechnicalResponse] = await Promise.all([
        fetch('/api/admin/payment-links'),
        fetch('/api/technical-trainings?status=true'),
        fetch('/api/non-technical-trainings?status=true'),
      ]);

      if (!paymentResponse.ok || !technicalResponse.ok || !nonTechnicalResponse.ok) {
        throw new Error('Failed to load payment link data');
      }

      const paymentPayload = await paymentResponse.json();
      const technicalPayload = await technicalResponse.json();
      const nonTechnicalPayload = await nonTechnicalResponse.json();

      setRows(paymentPayload.data || []);

      const technicalTrainings: TrainingOption[] = (technicalPayload.data || []).map(
        (item: TrainingOption & { id: string; title: string }) => ({
          id: item.id,
          title: item.title,
          training_table: 'technical_trainings' as const,
          training_label: 'Technical Training',
          price: item.price ?? null,
          duration: item.duration ?? null,
          duration_days: item.duration_days ?? null,
          enable_local: item.enable_local,
          enable_international: item.enable_international,
        })
      );
      const nonTechnicalTrainings: TrainingOption[] = (nonTechnicalPayload.data || []).map(
        (item: TrainingOption & { id: string; title: string }) => ({
          id: item.id,
          title: item.title,
          training_table: 'non_technical_trainings' as const,
          training_label: 'Non-Technical Training',
          price: item.price ?? null,
          duration: item.duration ?? null,
          duration_days: item.duration_days ?? null,
          enable_local: item.enable_local,
          enable_international: item.enable_international,
        })
      );
      setTrainings([...technicalTrainings, ...nonTechnicalTrainings]);
    } catch (error) {
      logger.error('Payment links page load error:', error);
      toast.error('Unable to load payment links.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadPageData();
  }, [loadPageData]);

  const localityTrainings = useMemo(() => {
    return trainings.filter((training) =>
      form.locality_mode === 'international'
        ? training.enable_international !== false
        : training.enable_local !== false
    );
  }, [form.locality_mode, trainings]);

  const filteredTrainingOptions = useMemo(() => {
    const search = trainingSearch.trim().toLowerCase();
    if (!search) return localityTrainings.slice(0, 8);
    return localityTrainings
      .filter(
        (training) =>
          training.title.toLowerCase().includes(search) ||
          training.training_label.toLowerCase().includes(search)
      )
      .slice(0, 8);
  }, [trainingSearch, localityTrainings]);

  const selectedTraining = useMemo(
    () =>
      trainings.find(
        (item) => item.id === form.training_id && item.training_table === form.training_table
      ) || null,
    [form.training_id, form.training_table, trainings]
  );

  const openCreate = () => {
    setEditing(null);
    setForm(initialForm);
    setTrainingSearch('');
    setShowForm(true);
  };

  const openEdit = (row: PaymentLinkRow) => {
    setEditing(row);
    setForm({
      training_id: row.training_id,
      training_table: row.training_table,
      amount_mode: row.amount_mode,
      amount_myr: String(row.amount_myr),
      locality_mode: row.locality_mode || (row.currency === 'usd' ? 'international' : 'local'),
      customer_name: row.customer_name || '',
      company_name: row.company_name || '',
      customer_email: row.customer_email || '',
      notes: row.notes || '',
    });
    setTrainingSearch(`${row.training_title}`);
    setShowForm(true);
  };

  const handleChooseTraining = (training: TrainingOption) => {
    setForm((prev) => ({
      ...prev,
      training_id: training.id,
      training_table: training.training_table,
      amount_myr:
        prev.locality_mode === 'local' &&
        training.price != null &&
        Number.isFinite(Number(training.price))
          ? String(Number(training.price))
          : prev.amount_myr,
    }));
    setTrainingSearch(`${training.title} (${training.training_label})`);
  };

  const handleSaveLink = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);

    try {
      if (!form.training_id) {
        toast.error('Select a training first.');
        return;
      }
      if (!form.amount_myr || Number.parseFloat(form.amount_myr) <= 0) {
        toast.error('Enter a valid payment amount.');
        return;
      }
      if (!form.customer_name.trim() && !form.company_name.trim()) {
        toast.error('Enter customer name or company name.');
        return;
      }

      const payload = {
        ...form,
        amount_myr: Number.parseFloat(form.amount_myr),
        duration_days: selectedTraining?.duration_days ?? null,
      };

      const response = await fetch('/api/admin/payment-links', {
        method: editing ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing ? { ...payload, id: editing.id, status: editing.status } : payload),
      });

      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || 'Failed to save payment link');
      }

      setRows((prev) =>
        editing ? prev.map((item) => (item.id === editing.id ? result.data : item)) : [result.data, ...prev]
      );
      setForm(initialForm);
      setTrainingSearch('');
      setShowForm(false);
      setEditing(null);
      toast.success(editing ? 'Payment link updated.' : 'Payment link created successfully.');
    } catch (error) {
      logger.error('Save payment link error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to save payment link.');
    } finally {
      setSaving(false);
    }
  };

  const toggleStatus = async (row: PaymentLinkRow) => {
    try {
      const response = await fetch('/api/admin/payment-links', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, status: !row.status }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Status update failed');

      setRows((prev) => prev.map((item) => (item.id === row.id ? payload.data : item)));
      toast.success(`Payment link marked as ${payload.data.status ? 'active' : 'inactive'}.`);
    } catch (error) {
      logger.error('Toggle payment link status error:', error);
      toast.error('Failed to update payment link status.');
    }
  };

  const copyLink = async (url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      toast.success('Payment link copied.');
    } catch {
      toast.error('Unable to copy link.');
    }
  };

  if (loading) return <AdminTablePageSkeleton />;

  const amountCurrency = form.locality_mode === 'international' ? 'usd' : 'myr';

  return (
    <AdminPageShell>
      <div className={showForm ? undefined : 'max-lg:pb-20'}>
      <AdminPageHeader
        title="Payment Link Management"
        description="Create reusable local or international payment links. Customers choose Curlec or Stripe on checkout."
        actions={
          <AdminPrimaryButton
            type="button"
            className="max-lg:!hidden"
            onClick={() => (showForm ? setShowForm(false) : openCreate())}
          >
            {showForm ? 'Close Form' : 'Create Payment Link'}
          </AdminPrimaryButton>
        }
      />

      <AdminFab label="Add link" hidden={showForm} onClick={openCreate} />

      {showForm ? (
        <AdminPanel title={editing ? 'Edit Payment Link' : 'New Payment Link'}>
          <form onSubmit={handleSaveLink} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Locality *</label>
                <Select
                  value={form.locality_mode}
                  onValueChange={(value) =>
                    setForm((prev) => ({
                      ...prev,
                      locality_mode: value as LocalityMode,
                      training_id: '',
                    }))
                  }
                >
                  <SelectTrigger className={adminFieldClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="local">Local (MYR)</SelectItem>
                    <SelectItem value="international">International (USD display)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Amount Mode *</label>
                <Select
                  value={form.amount_mode}
                  onValueChange={(value) =>
                    setForm((prev) => ({ ...prev, amount_mode: value as AmountMode }))
                  }
                >
                  <SelectTrigger className={adminFieldClass}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="total">Total Amount</SelectItem>
                    <SelectItem value="per_head">Amount Per Head</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <label className="block text-sm font-medium text-gray-700">Training Lookup *</label>
              <input
                value={trainingSearch}
                onChange={(e) => setTrainingSearch(e.target.value)}
                placeholder="Search training title..."
                className={adminFieldClass}
              />
              {trainingSearch.trim() ? (
                <div className="max-h-56 overflow-auto rounded-lg border border-gray-200">
                  {filteredTrainingOptions.length === 0 ? (
                    <p className="p-3 text-sm text-gray-500">No matching trainings found.</p>
                  ) : (
                    filteredTrainingOptions.map((training) => (
                      <button
                        key={`${training.training_table}-${training.id}`}
                        type="button"
                        onClick={() => handleChooseTraining(training)}
                        className="block w-full border-b border-gray-100 px-3 py-2 text-left hover:bg-indigo-50 last:border-b-0"
                      >
                        <p className="text-sm font-medium text-gray-900">{training.title}</p>
                        <p className="text-xs text-gray-500">
                          {training.training_label}
                          {training.duration_days != null
                            ? ` · ${training.duration_days} day(s)`
                            : training.duration
                              ? ` · ${training.duration}`
                              : ''}
                        </p>
                      </button>
                    ))
                  )}
                </div>
              ) : null}
              {selectedTraining ? (
                <div className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-800">
                  <p className="font-medium">
                    Selected: {selectedTraining.title} ({selectedTraining.training_label})
                  </p>
                </div>
              ) : null}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Amount ({amountCurrency === 'usd' ? 'USD' : 'MYR'}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  value={form.amount_myr}
                  onChange={(e) => setForm((prev) => ({ ...prev, amount_myr: e.target.value }))}
                  className={adminFieldClass}
                  placeholder="e.g. 1200.00"
                />
                <p className="mt-1 text-xs text-gray-500">
                  {form.locality_mode === 'international'
                    ? 'Enter the USD display amount. Checkout charges the locked MYR equivalent.'
                    : 'Local links charge this MYR amount.'}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Customer Name</label>
                <input
                  value={form.customer_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, customer_name: e.target.value }))}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Company Name</label>
                <input
                  value={form.company_name}
                  onChange={(e) => setForm((prev) => ({ ...prev, company_name: e.target.value }))}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Customer Email</label>
                <input
                  type="email"
                  value={form.customer_email}
                  onChange={(e) => setForm((prev) => ({ ...prev, customer_email: e.target.value }))}
                  className={adminFieldClass}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">Internal Notes</label>
                <input
                  value={form.notes}
                  onChange={(e) => setForm((prev) => ({ ...prev, notes: e.target.value }))}
                  className={adminFieldClass}
                />
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <AdminSecondaryButton
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setEditing(null);
                }}
              >
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit" disabled={saving}>
                {saving ? 'Saving...' : editing ? 'Save Payment Link' : 'Create Payment Link'}
              </AdminPrimaryButton>
            </div>
          </form>
        </AdminPanel>
      ) : null}

      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
        <DataTable
          data={rows}
          searchable
          searchPlaceholder="Search by training, customer, or company..."
          pageSize={20}
          columns={[
            {
              key: 'training_title',
              label: 'Training',
              sortable: true,
              width: '22%',
              render: (item) => (
                <div className="min-w-0">
                  <AdminWrapText className="font-medium text-gray-900">{item.training_title}</AdminWrapText>
                  <p className="text-xs text-gray-500">
                    {item.training_table === 'technical_trainings' ? 'Technical' : 'Non-Technical'}
                    {item.duration_days != null ? ` · ${item.duration_days} day(s)` : ''}
                  </p>
                </div>
              ),
            },
            {
              key: 'locality_mode',
              label: 'Locality',
              sortable: true,
              width: '10%',
              render: (item) => (
                <AdminBadge tone="slate">
                  {item.locality_mode === 'international' || item.currency === 'usd'
                    ? 'International'
                    : 'Local'}
                </AdminBadge>
              ),
            },
            {
              key: 'amount_myr',
              label: 'Amount',
              sortable: true,
              width: '16%',
              render: (item) => {
                const international = item.locality_mode === 'international' || item.currency === 'usd';
                return (
                  <div>
                    <p className="font-medium text-gray-900">
                      {formatMoney(Number(item.amount_myr || 0), international ? 'usd' : 'myr')}
                    </p>
                    <p className="text-xs text-gray-500">
                      {item.amount_mode === 'per_head' ? 'Per Head' : 'Total'}
                      {international ? ' · charged in MYR at checkout' : ' · MYR'}
                    </p>
                  </div>
                );
              },
            },
            {
              key: 'company_name',
              label: 'Customer / Company',
              sortable: true,
              width: '16%',
              render: (item) => (
                <div>
                  <p className="text-sm text-gray-900">{item.customer_name || '-'}</p>
                  <p className="text-xs text-gray-500">{item.company_name || '-'}</p>
                </div>
              ),
            },
            {
              key: 'payment_link_url',
              label: 'Payment Link',
              sortable: false,
              width: '12%',
              render: (item) => (
                <AdminIconButton
                  title="Copy payment link"
                  tone="primary"
                  onClick={() => copyLink(item.payment_link_url)}
                >
                  <ClipboardDocumentIcon className="h-4 w-4" />
                </AdminIconButton>
              ),
            },
            {
              key: 'status',
              label: 'Status',
              sortable: true,
              width: '1%',
              cellClassName: 'whitespace-nowrap',
              render: (item) => (
                <AdminBadge tone={item.status ? 'emerald' : 'slate'}>
                  {item.status ? 'Active' : 'Inactive'}
                </AdminBadge>
              ),
            },
            {
              key: 'created_at',
              label: 'Created',
              sortable: true,
              width: '12%',
              render: (item) => new Date(item.created_at).toLocaleDateString('en-GB'),
            },
          ]}
          filters={[
            {
              key: 'status',
              label: 'Status',
              type: 'select',
              options: [
                { value: 'true', label: 'Active' },
                { value: 'false', label: 'Inactive' },
              ],
            },
            {
              key: 'locality_mode',
              label: 'Locality',
              type: 'select',
              options: [
                { value: 'local', label: 'Local' },
                { value: 'international', label: 'International' },
              ],
            },
          ]}
          actions={(item) => (
            <>
              <AdminIconButton title="Edit payment link" tone="primary" onClick={() => openEdit(item)}>
                <PencilSquareIcon className="h-4 w-4" />
              </AdminIconButton>
              <AdminIconButton
                title="Open payment link"
                tone="primary"
                onClick={() => window.open(item.payment_link_url, '_blank', 'noopener,noreferrer')}
              >
                <ArrowTopRightOnSquareIcon className="h-4 w-4" />
              </AdminIconButton>
              <AdminIconButton
                title={item.status ? 'Deactivate' : 'Activate'}
                tone={item.status ? 'neutral' : 'success'}
                onClick={() => toggleStatus(item)}
              >
                {item.status ? (
                  <NoSymbolIcon className="h-4 w-4" />
                ) : (
                  <ArrowPathIcon className="h-4 w-4" />
                )}
              </AdminIconButton>
            </>
          )}
          emptyMessage="No payment links found yet. Create your first payment link."
        />
      </motion.div>
      </div>
    </AdminPageShell>
  );
}
