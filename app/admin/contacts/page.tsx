'use client';

import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import DataTable from '@/app/components/admin/DataTable';
import {
  AdminBadge,
  AdminDeleteButton,
  AdminMobileSheet,
  AdminPageHeader,
  AdminPageShell,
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
import { cn } from '@/app/lib/utils';

type SubmissionType = 'general' | 'training_enquiry' | 'referral_application';

interface ContactSubmission {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  company?: string | null;
  message: string;
  status: 'new' | 'in_progress' | 'completed' | 'archived';
  submission_type?: SubmissionType | null;
  referral_code?: string | null;
  training_title?: string | null;
  created_at: string;
  updated_at: string;
}

const typeLabels: Record<SubmissionType, string> = {
  general: 'General',
  training_enquiry: 'Training enquiry',
  referral_application: 'Referral application',
};

const typeBadgeTone: Record<SubmissionType, 'slate' | 'sky' | 'purple'> = {
  general: 'slate',
  training_enquiry: 'sky',
  referral_application: 'purple',
};

const statusBadgeTone: Record<ContactSubmission['status'], 'emerald' | 'amber' | 'indigo' | 'slate'> = {
  new: 'emerald',
  in_progress: 'amber',
  completed: 'indigo',
  archived: 'slate',
};

export default function ContactsManagement() {
  const [submissions, setSubmissions] = useState<ContactSubmission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedSubmission, setSelectedSubmission] = useState<ContactSubmission | null>(null);

  useEffect(() => {
    fetchSubmissions();
  }, []);

  async function fetchSubmissions() {
    try {
      const response = await fetch('/api/contact-submissions');
      if (!response.ok) {
        throw new Error('Failed to fetch submissions');
      }
      const result = await response.json();
      const rows = (result.data || []).map((row: ContactSubmission) => ({
        ...row,
        submission_type:
          row.submission_type === 'training_enquiry' || row.submission_type === 'referral_application'
            ? row.submission_type
            : 'general',
      }));
      setSubmissions(rows);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to fetch submissions');
    } finally {
      setLoading(false);
    }
  }

  async function handleStatusChange(id: string, newStatus: ContactSubmission['status']) {
    try {
      const response = await fetch('/api/contact-submissions', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id,
          status: newStatus,
          updated_at: new Date().toISOString(),
        }),
      });

      if (!response.ok) {
        throw new Error('Failed to update status');
      }

      if (selectedSubmission?.id === id) {
        setSelectedSubmission((prev) => (prev ? { ...prev, status: newStatus } : null));
      }
      await fetchSubmissions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update status');
    }
  }

  async function handleDelete(id: string) {
    if (!confirm('Are you sure you want to delete this submission?')) return;

    try {
      const response = await fetch(`/api/contact-submissions?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete submission');
      }

      if (selectedSubmission?.id === id) {
        setSelectedSubmission(null);
      }
      await fetchSubmissions();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete submission');
    }
  }

  const getStatusBadge = (status: ContactSubmission['status']) => {
    const labels = {
      new: 'New',
      in_progress: 'In Progress',
      completed: 'Completed',
      archived: 'Archived',
    };
    return <AdminBadge tone={statusBadgeTone[status]}>{labels[status]}</AdminBadge>;
  };

  const resolveType = (item: ContactSubmission): SubmissionType =>
    item.submission_type === 'training_enquiry' || item.submission_type === 'referral_application'
      ? item.submission_type
      : 'general';

  const columns = [
    {
      key: 'name',
      label: 'Contact Info',
      sortable: true,
      render: (item: ContactSubmission) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{item.name}</div>
          <div className="text-sm text-gray-500">{item.email}</div>
          {item.phone && <div className="text-sm text-gray-500">{item.phone}</div>}
          {item.company ? <div className="text-xs text-gray-400">{item.company}</div> : null}
        </div>
      ),
    },
    {
      key: 'submission_type',
      label: 'Type',
      sortable: true,
      width: '1%',
      cellClassName: 'whitespace-nowrap',
      render: (item: ContactSubmission) => {
        const type = resolveType(item);
        return (
          <div className="space-y-1">
            <AdminBadge tone={typeBadgeTone[type]}>{typeLabels[type]}</AdminBadge>
            {item.training_title ? (
              <AdminWrapText lines={1} className="max-w-[10rem] text-xs text-gray-500">
                {item.training_title}
              </AdminWrapText>
            ) : null}
            {item.referral_code ? (
              <p className="text-xs text-indigo-600">ref: {item.referral_code}</p>
            ) : null}
          </div>
        );
      },
    },
    {
      key: 'message',
      label: 'Message',
      sortable: false,
      render: (item: ContactSubmission) => (
        <AdminWrapText lines={2} className="max-w-md text-sm text-gray-900">
          {item.message}
        </AdminWrapText>
      ),
    },
    {
      key: 'created_at',
      label: 'Date',
      sortable: true,
      render: (item: ContactSubmission) => (
        <div className="text-sm text-gray-500">
          {new Date(item.created_at).toLocaleDateString('en-GB')}
          <div className="text-xs text-gray-400">
            {new Date(item.created_at).toLocaleTimeString('en-GB')}
          </div>
        </div>
      ),
    },
    {
      key: 'status',
      label: 'Status',
      sortable: true,
      width: '1%',
      cellClassName: 'whitespace-nowrap',
      render: (item: ContactSubmission) => getStatusBadge(item.status),
    },
  ];

  const filters = [
    {
      key: 'submission_type',
      label: 'Type',
      type: 'select' as const,
      options: [
        { value: 'training_enquiry', label: 'Training enquiry' },
        { value: 'referral_application', label: 'Referral application' },
        { value: 'general', label: 'General' },
      ],
    },
    {
      key: 'status',
      label: 'Status',
      type: 'select' as const,
      options: [
        { value: 'new', label: 'New' },
        { value: 'in_progress', label: 'In Progress' },
        { value: 'completed', label: 'Completed' },
        { value: 'archived', label: 'Archived' },
      ],
    },
    {
      key: 'created_at',
      label: 'From Date',
      type: 'date' as const,
    },
  ];

  const contactDetailBody = selectedSubmission ? (
    <>
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Type</h3>
        <AdminBadge tone={typeBadgeTone[resolveType(selectedSubmission)]}>
          {typeLabels[resolveType(selectedSubmission)]}
        </AdminBadge>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Contact Information</h3>
        <p className="mb-1 text-sm text-gray-900">{selectedSubmission.name}</p>
        <p className="mb-1 text-sm text-gray-900">{selectedSubmission.email}</p>
        {selectedSubmission.phone ? (
          <p className="text-sm text-gray-900">{selectedSubmission.phone}</p>
        ) : null}
        {selectedSubmission.company ? (
          <p className="mt-1 text-sm text-gray-900">{selectedSubmission.company}</p>
        ) : null}
      </div>
      {selectedSubmission.training_title ? (
        <div>
          <h3 className="mb-2 text-sm font-medium text-gray-500">Training</h3>
          <p className="text-sm text-gray-900">{selectedSubmission.training_title}</p>
        </div>
      ) : null}
      {selectedSubmission.referral_code ? (
        <div>
          <h3 className="mb-2 text-sm font-medium text-gray-500">Referral code</h3>
          <p className="text-sm font-medium text-indigo-700">{selectedSubmission.referral_code}</p>
        </div>
      ) : null}
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Message</h3>
        <p className="whitespace-pre-wrap text-sm leading-relaxed text-gray-900">
          {selectedSubmission.message}
        </p>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Status</h3>
        <Select
          value={selectedSubmission.status}
          onValueChange={(value) =>
            handleStatusChange(selectedSubmission.id, value as ContactSubmission['status'])
          }
        >
          <SelectTrigger className={adminFieldClass}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="new">New</SelectItem>
            <SelectItem value="in_progress">In Progress</SelectItem>
            <SelectItem value="completed">Completed</SelectItem>
            <SelectItem value="archived">Archived</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Submission Date</h3>
        <p className="text-sm text-gray-900">
          {new Date(selectedSubmission.created_at).toLocaleString('en-GB')}
        </p>
      </div>
      <div>
        <h3 className="mb-2 text-sm font-medium text-gray-500">Last Updated</h3>
        <p className="text-sm text-gray-900">
          {new Date(selectedSubmission.updated_at).toLocaleString('en-GB')}
        </p>
      </div>
    </>
  ) : null;

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Contact Submissions"
        description="Filter by training enquiries or referral applications for faster follow-up."
        actions={
          submissions.length > 0 ? (
            <div className="text-sm text-slate-600">
              Total: <span className="font-semibold">{submissions.length}</span>
            </div>
          ) : null
        }
      />

      {error && (
        <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <strong className="font-bold">Error:</strong>
            <span className="ml-2">{error}</span>
          </motion.div>
        </div>
      )}

      <div className="flex flex-col lg:flex-row gap-6">
        <div className={`${selectedSubmission ? 'lg:w-2/3' : 'w-full'}`}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.1 }}
          >
            <DataTable
              data={submissions}
              columns={columns}
              filters={filters}
              searchable={true}
              searchPlaceholder="Search by name, email, phone, or message..."
              pageSize={25}
              loading={loading}
              emptyMessage="No contact submissions found"
              onRowClick={(item) => setSelectedSubmission(item)}
              actions={(item) => (
                <>
                  <Select
                    value={item.status}
                    onValueChange={(value) =>
                      handleStatusChange(item.id, value as ContactSubmission['status'])
                    }
                  >
                    <SelectTrigger
                      className={cn(
                        'h-8 w-[8.5rem] shrink-0 border-0 text-xs font-medium shadow-none focus:ring-1',
                        item.status === 'new'
                          ? 'bg-green-100 text-green-800'
                          : item.status === 'in_progress'
                            ? 'bg-yellow-100 text-yellow-800'
                            : item.status === 'completed'
                              ? 'bg-blue-100 text-blue-800'
                              : 'bg-gray-100 text-gray-800'
                      )}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="new">New</SelectItem>
                      <SelectItem value="in_progress">In Progress</SelectItem>
                      <SelectItem value="completed">Completed</SelectItem>
                      <SelectItem value="archived">Archived</SelectItem>
                    </SelectContent>
                  </Select>
                  <AdminDeleteButton onClick={() => handleDelete(item.id)} />
                </>
              )}
            />
          </motion.div>
        </div>

        {selectedSubmission ? (
          <div className="hidden w-full self-start space-y-6 rounded-xl border border-gray-200 bg-white p-8 shadow-sm lg:block lg:w-1/3">
            <motion.div
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ duration: 0.3 }}
            >
              <div className="space-y-6">
                <div className="flex items-start justify-between">
                  <h2 className="text-2xl font-semibold">Submission Details</h2>
                  <AdminSecondaryButton
                    type="button"
                    onClick={() => setSelectedSubmission(null)}
                    className="!px-2 !py-1"
                  >
                    Close
                  </AdminSecondaryButton>
                </div>
                {contactDetailBody}
              </div>
            </motion.div>
          </div>
        ) : null}
      </div>

      <AdminMobileSheet
        open={Boolean(selectedSubmission)}
        onClose={() => setSelectedSubmission(null)}
        title={selectedSubmission?.name || 'Submission details'}
      >
        {selectedSubmission ? <div className="space-y-5">{contactDetailBody}</div> : null}
      </AdminMobileSheet>
    </AdminPageShell>
  );
}
