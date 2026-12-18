'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { toast } from 'sonner';
import { ExclamationTriangleIcon, WrenchScrewdriverIcon } from '@heroicons/react/24/outline';
import { logger } from '@/app/lib/logger';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import { SwapPanel } from '@/app/components/motion/transitions';
import DataTable from '@/app/components/admin/DataTable';
import {
  AdminActionButton,
  AdminBadge,
  AdminCallout,
  AdminMetricCard,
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
import { FileUpload } from '@/app/components/ui/file-upload';

type TrainingTable = 'technical_trainings' | 'non_technical_trainings';
type BrochureTab = 'alerts' | 'tools';

interface TrainingRow {
  id: string;
  title: string;
  table_name: TrainingTable;
  status?: boolean | null;
  created_at?: string | null;
  updated_at?: string | null;
}

interface BlobRow {
  url: string;
  pathname: string;
  size: number;
  uploadedAt: string;
  etag: string;
}

interface DuplicateGroup {
  etag: string;
  blobs: BlobRow[];
}

function confirmWithToast(message: string) {
  return new Promise<boolean>((resolve) => {
    let settled = false;
    toast(message, {
      duration: 12000,
      action: {
        label: 'Confirm',
        onClick: () => {
          settled = true;
          resolve(true);
        },
      },
      cancel: {
        label: 'Cancel',
        onClick: () => {
          settled = true;
          resolve(false);
        },
      },
      onAutoClose: () => {
        if (!settled) resolve(false);
      },
      onDismiss: () => {
        if (!settled) resolve(false);
      },
    });
  });
}

function BrochureReconciliationContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') === 'tools' ? 'tools' : 'alerts';

  const [activeTab, setActiveTab] = useState<BrochureTab>(initialTab);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [uploadingBatch, setUploadingBatch] = useState(false);
  const [batchProgress, setBatchProgress] = useState('');
  const [missingTrainings, setMissingTrainings] = useState<TrainingRow[]>([]);
  const [unlinkedBlobs, setUnlinkedBlobs] = useState<BlobRow[]>([]);
  const [duplicateGroups, setDuplicateGroups] = useState<DuplicateGroup[]>([]);
  const [selectedBlobByTraining, setSelectedBlobByTraining] = useState<Record<string, string>>({});

  const loadState = useCallback(async () => {
    try {
      const [alertsResponse, reconciliationResponse] = await Promise.all([
        fetch('/api/admin/brochure-alerts'),
        fetch('/api/admin/brochure-reconciliation'),
      ]);
      const alertsPayload = await alertsResponse.json();
      const reconciliationPayload = await reconciliationResponse.json();

      if (!alertsResponse.ok) {
        throw new Error(alertsPayload.error || 'Failed to load brochure alerts');
      }
      if (!reconciliationResponse.ok) {
        throw new Error(reconciliationPayload.error || 'Failed to load reconciliation data');
      }

      setMissingTrainings(alertsPayload.data?.missingTrainings || []);
      setUnlinkedBlobs(reconciliationPayload.data?.unlinkedBlobs || []);
      setDuplicateGroups(reconciliationPayload.data?.duplicateGroups || []);
    } catch (error) {
      logger.error('Load brochure reconciliation error:', error);
      toast.error('Unable to load brochure reconciliation data.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    const tab = searchParams.get('tab') === 'tools' ? 'tools' : 'alerts';
    setActiveTab(tab);
  }, [searchParams]);

  const setTab = (tab: BrochureTab) => {
    setActiveTab(tab);
    router.replace(`/admin/brochure-reconciliation?tab=${tab}`);
  };

  const duplicateDeletionCandidates = useMemo(() => {
    let count = 0;
    for (const group of duplicateGroups) {
      if (group.blobs.length > 1) count += group.blobs.length - 1;
    }
    return count;
  }, [duplicateGroups]);

  const alertCounts = useMemo(() => {
    const technical = missingTrainings.filter((row) => row.table_name === 'technical_trainings').length;
    const nonTechnical = missingTrainings.filter(
      (row) => row.table_name === 'non_technical_trainings'
    ).length;
    const active = missingTrainings.filter((row) => row.status).length;
    return {
      total: missingTrainings.length,
      technical,
      nonTechnical,
      active,
    };
  }, [missingTrainings]);

  const linkBrochure = async (training: TrainingRow) => {
    const blobUrl = selectedBlobByTraining[training.id];
    if (!blobUrl) {
      toast.error('Please select a brochure blob first.');
      return;
    }

    setBusy(true);
    try {
      const response = await fetch('/api/admin/brochure-reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'linkBrochure',
          training_table: training.table_name,
          training_id: training.id,
          blob_url: blobUrl,
        }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to link brochure');
      toast.success('Brochure linked to training.');
      await loadState();
    } catch (error) {
      logger.error('Link brochure error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to link brochure');
    } finally {
      setBusy(false);
    }
  };

  const cleanupDuplicates = async () => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/brochure-reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'cleanupDuplicateBlobs' }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed duplicate cleanup');
      toast.success(`Deleted ${payload.deleted || 0} duplicate unlinked blob files.`);
      await loadState();
    } catch (error) {
      logger.error('Cleanup duplicates error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed duplicate cleanup');
    } finally {
      setBusy(false);
    }
  };

  const deleteUnlinkedBlob = async (blobUrl: string) => {
    setBusy(true);
    try {
      const response = await fetch('/api/admin/brochure-reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'deleteUnlinkedBlob', blob_url: blobUrl }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to delete blob');
      toast.success('Unlinked blob deleted.');
      await loadState();
    } catch (error) {
      logger.error('Delete unlinked blob error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to delete blob');
    } finally {
      setBusy(false);
    }
  };

  const handleBatchUpload = async (filesInput: File[]) => {
    const files = Array.from(filesInput || []);
    if (files.length === 0) return;

    const pdfFiles = files.filter((file) => file.type === 'application/pdf');
    if (pdfFiles.length === 0) {
      toast.error('Only PDF files are allowed.');
      return;
    }
    if (pdfFiles.length !== files.length) {
      toast.message(`Skipped ${files.length - pdfFiles.length} non-PDF file(s).`);
    }

    setUploadingBatch(true);
    let uploaded = 0;
    let failed = 0;

    try {
      for (let index = 0; index < pdfFiles.length; index += 1) {
        const file = pdfFiles[index];
        setBatchProgress(`Uploading ${index + 1} of ${pdfFiles.length}: ${file.name}`);
        try {
          const formData = new FormData();
          formData.append('file', file);
          const response = await fetch('/api/admin/upload-training-brochure', {
            method: 'POST',
            body: formData,
          });
          const payload = await response.json();
          if (!response.ok) throw new Error(payload.error || 'Upload failed');
          uploaded += 1;
        } catch (error) {
          failed += 1;
          logger.error('Batch brochure upload error:', error);
        }
      }

      toast.success(`Uploaded ${uploaded} PDF(s)${failed ? `, ${failed} failed` : ''}.`);
      await loadState();
    } finally {
      setUploadingBatch(false);
      setBatchProgress('');
    }
  };

  const purgeAllBrochures = async () => {
    const confirmed = await confirmWithToast(
      'Delete ALL brochure files and clear all training/event brochure links? This cannot be undone.'
    );
    if (!confirmed) return;

    setBusy(true);
    try {
      const response = await fetch('/api/admin/brochure-reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'purgeAllBrochures' }),
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to purge brochures');
      toast.success(`Purged all brochures. Deleted ${payload.deleted_blobs || 0} blob file(s).`);
      await loadState();
    } catch (error) {
      logger.error('Purge all brochures error:', error);
      toast.error(error instanceof Error ? error.message : 'Failed to purge brochures');
    } finally {
      setBusy(false);
    }
  };

  if (loading) return <AdminTablePageSkeleton />;

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Brochure Reconciliation"
        description="Alerts for trainings missing brochures, plus upload/link/cleanup tools."
        actions={
          activeTab === 'alerts' ? (
            <AdminPrimaryButton onClick={() => setTab('tools')}>Open tools</AdminPrimaryButton>
          ) : (
            <AdminSecondaryButton onClick={() => setTab('alerts')}>
              View alerts ({alertCounts.total})
            </AdminSecondaryButton>
          )
        }
      />

      <div className="mb-5 inline-flex rounded-xl border border-slate-200 bg-slate-100/80 p-1">
        <button
          type="button"
          onClick={() => setTab('alerts')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
            activeTab === 'alerts'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <ExclamationTriangleIcon className="h-4 w-4" />
          Alerts
          <span
            className={`rounded-full px-2 py-0.5 text-xs ${
              activeTab === 'alerts' ? 'bg-amber-50 text-amber-800' : 'bg-slate-200 text-slate-600'
            }`}
          >
            {alertCounts.total}
          </span>
        </button>
        <button
          type="button"
          onClick={() => setTab('tools')}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-all ${
            activeTab === 'tools'
              ? 'bg-white text-slate-900 shadow-sm'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          <WrenchScrewdriverIcon className="h-4 w-4" />
          Tools
        </button>
      </div>

      <SwapPanel id={activeTab}>
      {activeTab === 'alerts' ? (
        <>
          <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <AdminMetricCard label="Missing total" value={alertCounts.total} tone="amber" />
            <AdminMetricCard label="Technical" value={alertCounts.technical} tone="indigo" />
            <AdminMetricCard label="Non-technical" value={alertCounts.nonTechnical} tone="sky" />
            <AdminMetricCard label="Active missing" value={alertCounts.active} tone="rose" />
          </div>

          {alertCounts.total > 0 ? (
            <AdminCallout
              tone="amber"
              icon={<ExclamationTriangleIcon className="h-5 w-5 text-amber-600" />}
            >
              <p className="font-medium">
                {alertCounts.total} training{alertCounts.total === 1 ? '' : 's'} still need brochure PDFs.
              </p>
              <p className="mt-0.5 text-amber-800/80">
                Use the Tools tab to batch-upload PDFs and link them to these trainings.
              </p>
            </AdminCallout>
          ) : (
            <AdminCallout tone="emerald">
              All trainings have brochure links. No brochure alerts right now.
            </AdminCallout>
          )}

          <DataTable
            data={missingTrainings}
            searchable
            searchPlaceholder="Search missing brochure trainings..."
            pageSize={25}
            emptyMessage="No trainings are missing brochures."
            columns={[
              {
                key: 'title',
                label: 'Training',
                sortable: true,
                width: '46%',
                render: (item) => (
                  <AdminWrapText className="font-medium text-slate-900">{item.title}</AdminWrapText>
                ),
              },
              {
                key: 'table_name',
                label: 'Type',
                sortable: true,
                width: '1%',
                cellClassName: 'whitespace-nowrap',
                render: (item) => (
                  <AdminBadge tone={item.table_name === 'technical_trainings' ? 'indigo' : 'sky'}>
                    {item.table_name === 'technical_trainings' ? 'Tech' : 'Non-tech'}
                  </AdminBadge>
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
                key: 'updated_at',
                label: 'Updated',
                sortable: true,
                width: '1%',
                cellClassName: 'whitespace-nowrap',
                render: (item) => (
                  <span className="text-xs text-slate-600">
                    {item.updated_at || item.created_at
                      ? new Date(item.updated_at || item.created_at || '').toLocaleDateString('en-GB')
                      : '—'}
                  </span>
                ),
              },
            ]}
            filters={[
              {
                key: 'table_name',
                label: 'Type',
                type: 'select',
                options: [
                  { value: 'technical_trainings', label: 'Technical' },
                  { value: 'non_technical_trainings', label: 'Non-technical' },
                ],
              },
            ]}
            actions={(item) => (
              <>
                <AdminActionButton
                  tone="primary"
                  title="Resolve in tools"
                  onClick={() => {
                    setSelectedBlobByTraining((prev) => ({ ...prev, [item.id]: prev[item.id] || '' }));
                    setTab('tools');
                  }}
                >
                  Resolve
                </AdminActionButton>
                <AdminActionButton
                  tone="neutral"
                  title="Open training list"
                  onClick={() =>
                    router.push(
                      item.table_name === 'technical_trainings'
                        ? '/admin/technical-trainings'
                        : '/admin/non-technical-trainings'
                    )
                  }
                >
                  Open
                </AdminActionButton>
              </>
            )}
          />
        </>
      ) : (
        <div className="grid grid-cols-1 gap-6">
          <AdminPanel
            title="Batch PDF Upload"
            description="Upload multiple brochure PDFs at once. They appear under unlinked blobs so you can link each to a training."
          >
            <FileUpload
              accept="application/pdf"
              multiple
              loading={uploadingBatch}
              disabled={uploadingBatch || busy}
              label="Drop brochure PDFs here"
              description="Select one or many PDF files to upload"
              buttonLabel={uploadingBatch ? 'Uploading...' : 'Select PDFs'}
              onFiles={handleBatchUpload}
            />
            {batchProgress ? <p className="mt-3 text-sm text-indigo-700">{batchProgress}</p> : null}
          </AdminPanel>

          <AdminPanel title={`Trainings Missing Brochure Links (${missingTrainings.length})`}>
            {missingTrainings.length === 0 ? (
              <p className="text-sm text-slate-500">All trainings already have linked brochures.</p>
            ) : (
              <div className="space-y-3">
                {missingTrainings.map((training) => (
                  <div key={training.id} className="rounded-lg border border-slate-200 p-3">
                    <AdminWrapText className="text-sm font-medium text-slate-900">
                      {training.title}
                    </AdminWrapText>
                    <p className="mb-2 text-xs text-slate-500">
                      {training.table_name === 'technical_trainings'
                        ? 'Technical Training'
                        : 'Non-Technical Training'}
                    </p>
                    <div className="flex flex-col gap-2 md:flex-row">
                      <Select
                        value={selectedBlobByTraining[training.id] || undefined}
                        onValueChange={(value) =>
                          setSelectedBlobByTraining((prev) => ({
                            ...prev,
                            [training.id]: value,
                          }))
                        }
                      >
                        <SelectTrigger className={adminFieldClass}>
                          <SelectValue placeholder="Select unlinked brochure blob..." />
                        </SelectTrigger>
                        <SelectContent>
                          {unlinkedBlobs.map((blob) => (
                            <SelectItem key={blob.url} value={blob.url}>
                              {blob.pathname}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <AdminActionButton
                        tone="primary"
                        onClick={() => linkBrochure(training)}
                        disabled={busy}
                      >
                        Link Brochure
                      </AdminActionButton>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </AdminPanel>

          <AdminPanel
            title="Duplicate Blob Cleanup"
            footer={
              <AdminPrimaryButton type="button" onClick={cleanupDuplicates} disabled={busy}>
                Remove Duplicate Unlinked Blobs
              </AdminPrimaryButton>
            }
          >
            <p className="text-sm text-slate-600">
              Duplicate groups: <span className="font-medium">{duplicateGroups.length}</span> | Estimated
              deletion candidates: <span className="font-medium">{duplicateDeletionCandidates}</span>
            </p>
          </AdminPanel>

          <AdminPanel title={`Unlinked Brochure Blobs (${unlinkedBlobs.length})`}>
            {unlinkedBlobs.length === 0 ? (
              <p className="text-sm text-slate-500">No unlinked brochure blobs found.</p>
            ) : (
              <div className="space-y-2">
                {unlinkedBlobs.map((blob) => (
                  <div
                    key={blob.url}
                    className="flex flex-col gap-2 rounded-lg border border-slate-200 p-3 md:flex-row md:items-center md:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900">{blob.pathname}</p>
                      <p className="text-xs text-slate-500">{(blob.size / 1024).toFixed(1)} KB</p>
                    </div>
                    <AdminActionButton
                      tone="danger"
                      onClick={() => deleteUnlinkedBlob(blob.url)}
                      disabled={busy}
                    >
                      Delete Unlinked Blob
                    </AdminActionButton>
                  </div>
                ))}
              </div>
            )}
          </AdminPanel>

          <AdminPanel
            title="Global Purge"
            description="Use this once to fully reset brochure data: remove all linked brochure metadata from trainings/events and delete all brochure blobs."
            footer={
              <AdminSecondaryButton
                type="button"
                onClick={purgeAllBrochures}
                disabled={busy}
                className="!border-rose-300 !text-rose-700 hover:!bg-rose-50"
              >
                Purge All Brochures (Supabase Links + Blob Files)
              </AdminSecondaryButton>
            }
          >
            <p className="text-sm text-slate-600">This action cannot be undone.</p>
          </AdminPanel>
        </div>
      )}
      </SwapPanel>
    </AdminPageShell>
  );
}

export default function BrochureReconciliationPage() {
  return (
    <Suspense fallback={<AdminTablePageSkeleton />}>
      <BrochureReconciliationContent />
    </Suspense>
  );
}
