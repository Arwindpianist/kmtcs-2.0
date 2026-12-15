'use client';

import { useEffect, useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import DataTable from '@/app/components/admin/DataTable';
import { logger } from '@/app/lib/logger';
import {
  AdminActionButton,
  AdminBadge,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminWrapText,
  adminFieldClass,
} from '@/app/components/admin/AdminUI';

interface Consultant {
  id: string;
  name: string;
  role: string;
  image_url: string | null;
  short_bio: string;
  full_bio: string;
  academic_qualifications?: string;
  professional_certifications?: string;
  career_experiences?: string;
  status: boolean;
  created_at: string;
  updated_at: string;
}

export default function ConsultantsManagement() {
  const [consultants, setConsultants] = useState<Consultant[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingConsultant, setEditingConsultant] = useState<Consultant | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [formData, setFormData] = useState<Partial<Consultant>>({
    name: '',
    role: 'Associate Consultant',
    image_url: null,
    short_bio: '',
    full_bio: '',
    academic_qualifications: '',
    professional_certifications: '',
    career_experiences: '',
    status: true
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadConsultants();
  }, []);

  async function loadConsultants() {
    try {
      setLoading(true);
      const response = await fetch('/api/consultants');
      if (!response.ok) {
        throw new Error('Failed to fetch consultants');
      }
      const result = await response.json();
      setConsultants(result.data || []);
      setError(null);
    } catch (err) {
      logger.error('Error loading consultants:', err);
      setError('Failed to load consultants. Please try again later.');
    } finally {
      setLoading(false);
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      let imageUrl = formData.image_url;

      // Upload image if a new file is selected
      if (imageFile) {
        const uploadFormData = new FormData();
        uploadFormData.append('file', imageFile);

        const uploadResponse = await fetch('/api/upload-consultant-image', {
          method: 'POST',
          body: uploadFormData,
        });

        if (!uploadResponse.ok) {
          const uploadError = await uploadResponse.json();
          throw new Error(uploadError.error || 'Failed to upload image');
        }

        const uploadResult = await uploadResponse.json();
        imageUrl = uploadResult.url;
      }

      const consultantData = {
        ...formData,
        image_url: imageUrl
      };

      if (editingConsultant) {
        const response = await fetch('/api/consultants', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ...consultantData, id: editingConsultant.id }),
        });

        if (!response.ok) {
          throw new Error('Failed to update consultant');
        }
      } else {
        const response = await fetch('/api/consultants', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(consultantData),
        });

        if (!response.ok) {
          throw new Error('Failed to create consultant');
        }
      }

      await loadConsultants();
      handleCancel();
    } catch (err) {
      console.error('Error saving consultant:', err);
      setError('Failed to save consultant. Please try again later.');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (consultant: Consultant) => {
    setEditingConsultant(consultant);
    setFormData({
      name: consultant.name,
      role: consultant.role,
      image_url: consultant.image_url,
      short_bio: consultant.short_bio,
      full_bio: consultant.full_bio,
      academic_qualifications: consultant.academic_qualifications,
      professional_certifications: consultant.professional_certifications,
      career_experiences: consultant.career_experiences,
      status: consultant.status
    });
    setImagePreview(consultant.image_url);
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this consultant?')) return;
    
    try {
      const response = await fetch(`/api/consultants?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete consultant');
      }

      await loadConsultants();
    } catch (err) {
      logger.error('Error deleting consultant:', err);
      setError('Failed to delete consultant. Please try again later.');
    }
  };

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageFile(file);
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleCancel = () => {
    setEditingConsultant(null);
    setFormData({
      name: '',
      role: 'Associate Consultant',
      image_url: null,
      short_bio: '',
      full_bio: '',
      academic_qualifications: '',
      professional_certifications: '',
      career_experiences: '',
      status: true
    });
    setImageFile(null);
    setImagePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
    setShowForm(false);
  };

  if (loading) {
    return <AdminTablePageSkeleton />;
  }

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Manage Consultants"
        description="Manage expert consultants and trainers for your services"
        actions={
          !showForm ? (
            <AdminPrimaryButton onClick={() => setShowForm(true)}>Add New Consultant</AdminPrimaryButton>
          ) : null
        }
      />

      {error && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-6 py-4 rounded-lg relative mb-8" role="alert">
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.3 }}
          >
            <strong className="font-bold">Error:</strong>
            <span className="block sm:inline ml-2"> {error}</span>
          </motion.div>
        </div>
      )}

      {showForm ? (
        <AdminPanel title={editingConsultant ? 'Edit Consultant' : 'Add New Consultant'}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
            <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Name *
              </label>
              <input
                type="text"
                required
                value={formData.name}
                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Role *
              </label>
              <div className="space-y-3">
                <input
                  type="text"
                  required
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  placeholder="Enter consultant role"
                  className={adminFieldClass}
                />
                <div className="flex flex-wrap gap-2">
                  <span className="text-sm text-gray-500">Common roles:</span>
                  {['Associate Consultant', 'Senior Consultant', 'Lead Consultant', 'Principal Consultant', 'Managing Consultant', 'Technical Consultant', 'Business Consultant'].map((suggestedRole) => (
                    <button
                      key={suggestedRole}
                      type="button"
                      onClick={() => setFormData({ ...formData, role: suggestedRole })}
                      className="px-3 py-1 text-xs bg-gray-100 text-gray-700 rounded-full hover:bg-yellow-100 hover:text-yellow-800 transition-colors"
                    >
                      {suggestedRole}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Profile Image
              </label>
              <div className="mt-2 flex items-center space-x-4">
                {imagePreview && (
                  <img
                    src={imagePreview}
                    alt="Preview"
                    className="h-24 w-24 rounded-full object-cover border-2 border-gray-200"
                    onError={(e) => {
                      e.currentTarget.src = '/default-avatar.svg';
                    }}
                  />
                )}
                <input
                  type="file"
                  ref={fileInputRef}
                  accept="image/*"
                  onChange={handleImageChange}
                  className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-yellow-50 file:text-yellow-700 hover:file:bg-yellow-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Short Bio *
              </label>
              <textarea
                required
                rows={3}
                value={formData.short_bio}
                onChange={(e) => setFormData({ ...formData, short_bio: e.target.value })}
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Full Bio *
              </label>
              <textarea
                required
                rows={6}
                value={formData.full_bio}
                onChange={(e) => setFormData({ ...formData, full_bio: e.target.value })}
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Academic Qualifications
              </label>
              <textarea
                rows={4}
                value={formData.academic_qualifications || ''}
                onChange={(e) => setFormData({ ...formData, academic_qualifications: e.target.value })}
                placeholder="e.g., E&E Engineering Degree with Honours awarded by Engineering Council, UK (EC Part 2)"
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Professional Certifications
              </label>
              <textarea
                rows={6}
                value={formData.professional_certifications || ''}
                onChange={(e) => setFormData({ ...formData, professional_certifications: e.target.value })}
                placeholder="e.g., Professional Engineer (P.Eng), Board of Engineers, Malaysia (BEM)&#10;Chartered Engineer (CEng) by the Engineering Council (EC) of UK&#10;Member of the Institution of Engineering and Technology, UK (MIET)"
                className={adminFieldClass}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Career Experiences
              </label>
              <textarea
                rows={6}
                value={formData.career_experiences || ''}
                onChange={(e) => setFormData({ ...formData, career_experiences: e.target.value })}
                placeholder="e.g., Six Sigma Trainer and Consultant&#10;Senior Staff Engineer at Infineon Technologies Sdn Bhd, Malacca&#10;Staff Process Engineer at Freescale Semiconductor"
                className={adminFieldClass}
              />
            </div>

            <div className="flex items-center">
              <input
                type="checkbox"
                id="status"
                checked={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.checked })}
                className="h-4 w-4 text-yellow-600 focus:ring-yellow-500 border-gray-300 rounded"
              />
              <label htmlFor="status" className="ml-3 block text-sm text-gray-700">
                Active
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-6">
              <AdminSecondaryButton type="button" onClick={handleCancel}>
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingConsultant ? 'Update Consultant' : 'Add Consultant'}
              </AdminPrimaryButton>
            </div>
            </form>
          </motion.div>
        </AdminPanel>
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
        >
          <div className="grid gap-8">
          {consultants.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-xl shadow-sm border border-gray-200">
              <div className="max-w-md mx-auto">
                <div className="w-16 h-16 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <svg className="w-8 h-8 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
                  </svg>
                </div>
                <h3 className="text-xl font-semibold text-gray-900 mb-3">No Consultants</h3>
                <p className="text-gray-600 mb-8 leading-relaxed">
                  Get started by adding your first consultant. This will help showcase your expert team members.
                </p>
                <AdminPrimaryButton onClick={() => setShowForm(true)}>
                  Add Your First Consultant
                </AdminPrimaryButton>
              </div>
            </div>
          ) : (
            <DataTable
              data={consultants}
              columns={[
                {
                  key: 'name',
                  label: 'Consultant',
                  sortable: true,
                  render: (consultant: Consultant) => (
                    <div className="flex items-center gap-3">
                      <img
                        src={consultant.image_url || '/default-avatar.svg'}
                        alt={consultant.name}
                        className="h-10 w-10 rounded-full object-cover border-2 border-gray-200 flex-shrink-0"
                        onError={(e) => {
                          e.currentTarget.src = '/default-avatar.svg';
                        }}
                      />
                      <div className="min-w-0">
                        <AdminWrapText className="font-medium text-gray-900">{consultant.name}</AdminWrapText>
                        <AdminWrapText className="text-sm text-gray-500">{consultant.role}</AdminWrapText>
                        <AdminWrapText lines={1} className="mt-1 text-xs text-gray-400">
                          {consultant.short_bio}
                        </AdminWrapText>
                      </div>
                    </div>
                  )
                },
                {
                  key: 'role',
                  label: 'Role',
                  sortable: true,
                  render: (consultant: Consultant) => (
                    <span className="text-sm text-gray-700">{consultant.role}</span>
                  )
                },
                {
                  key: 'status',
                  label: 'Status',
                  sortable: true,
                  width: '1%',
                  cellClassName: 'whitespace-nowrap',
                  render: (consultant: Consultant) => (
                    <AdminBadge tone={consultant.status ? 'emerald' : 'rose'}>
                      {consultant.status ? 'Active' : 'Inactive'}
                    </AdminBadge>
                  )
                },
                {
                  key: 'created_at',
                  label: 'Created',
                  sortable: true,
                  render: (consultant: Consultant) => (
                    <span className="text-sm text-gray-500">
                      {consultant.created_at ? new Date(consultant.created_at).toLocaleDateString('en-GB') : '-'}
                    </span>
                  )
                }
              ]}
              filters={[
                {
                  key: 'status',
                  label: 'Status',
                  type: 'select',
                  options: [
                    { value: 'true', label: 'Active' },
                    { value: 'false', label: 'Inactive' }
                  ]
                },
                {
                  key: 'role',
                  label: 'Role',
                  type: 'text'
                }
              ]}
              searchable={true}
              searchPlaceholder="Search by name, role, or bio..."
              pageSize={25}
              loading={loading}
              emptyMessage="No consultants found. Click 'Add New Consultant' to get started."
              actions={(consultant) => (
                <>
                  <AdminActionButton tone="primary" onClick={() => handleEdit(consultant)}>
                    Edit
                  </AdminActionButton>
                  <AdminActionButton tone="danger" onClick={() => handleDelete(consultant.id)}>
                    Delete
                  </AdminActionButton>
                </>
              )}
              onRowClick={(consultant) => handleEdit(consultant)}
            />
          )}
        </div>
        </motion.div>
      )}
    </AdminPageShell>
  );
} 