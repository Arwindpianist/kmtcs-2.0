'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import DataTable from '@/app/components/admin/DataTable';
import { AdminTablePageSkeleton } from '@/app/components/skeletons/PageSkeletons';
import {
  AdminDeleteButton,
  AdminEditButton,
  AdminBadge,
  AdminFab,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminWrapText,
  adminFieldClass,
} from '@/app/components/admin/AdminUI';
import { logger } from '@/app/lib/logger';

interface ConsultingService {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: number | null;
  objectives: string[];
  service_contents: string;
  target_audience: string;
  methodology: string;
  deliverables: string;
  status: boolean;
  created_at: string;
}

function formatCurrency(price: number | null) {
  if (price === null) return 'Quote based';
  return `RM ${price.toLocaleString('en-MY', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function ConsultingServicesAdmin() {
  const [services, setServices] = useState<ConsultingService[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingService, setEditingService] = useState<ConsultingService | null>(null);
  const [saving, setSaving] = useState(false);
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    status: true,
    objectives: [''],
    service_contents: '',
    methodology: '',
    duration: '',
    target_audience: '',
    deliverables: '',
    price: null as number | null
  });

  useEffect(() => {
    loadServices();
  }, []);

  const loadServices = async () => {
    try {
      const response = await fetch('/api/consulting-services');
      if (!response.ok) {
        throw new Error('Failed to fetch services');
      }
      const result = await response.json();
      setServices(result.data || []);
    } catch (error) {
      logger.error('Error loading services:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      // Clean the data by removing empty strings from arrays
      const cleanData = {
        ...formData,
        objectives: formData.objectives.filter(obj => obj.trim() !== '')
      };

      if (editingService) {
        // Update existing service
        const response = await fetch('/api/consulting-services', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ ...cleanData, id: editingService.id }),
        });

        if (!response.ok) {
          throw new Error('Failed to update service');
        }
      } else {
        // Create new service
        const response = await fetch('/api/consulting-services', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(cleanData),
        });

        if (!response.ok) {
          throw new Error('Failed to create service');
        }
      }

      await loadServices();
      setShowForm(false);
      setEditingService(null);
      setFormData({ title: '', description: '', status: true, objectives: [''], service_contents: '', methodology: '', duration: '', target_audience: '', deliverables: '', price: null });
    } catch (error) {
      logger.error('Error saving service:', error);
      alert('Error saving service');
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (service: ConsultingService) => {
    setEditingService(service);
    setFormData({
      title: service.title,
      description: service.description,
      status: service.status,
      objectives: service.objectives,
      service_contents: service.service_contents,
      methodology: service.methodology,
      duration: service.duration,
      target_audience: service.target_audience,
      deliverables: service.deliverables,
      price: service.price
    });
    setShowForm(true);
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Are you sure you want to delete this service?')) return;

    try {
      const response = await fetch(`/api/consulting-services?id=${id}`, {
        method: 'DELETE',
      });

      if (!response.ok) {
        throw new Error('Failed to delete service');
      }
      await loadServices();
    } catch (error) {
      logger.error('Error deleting service:', error);
      alert('Error deleting service');
    }
  };

  const handleCancel = () => {
    setShowForm(false);
    setEditingService(null);
    setFormData({ title: '', description: '', status: true, objectives: [''], service_contents: '', methodology: '', duration: '', target_audience: '', deliverables: '', price: null });
  };

  const addObjective = () => {
    setFormData(prev => ({
      ...prev,
      objectives: [...prev.objectives, '']
    }));
  };

  const removeObjective = (index: number) => {
    setFormData(prev => ({
      ...prev,
      objectives: prev.objectives.filter((_, i) => i !== index)
    }));
  };

  const updateObjective = (index: number, value: string) => {
    setFormData(prev => ({
      ...prev,
      objectives: prev.objectives.map((obj, i) => i === index ? value : obj)
    }));
  };

  if (loading) {
    return <AdminTablePageSkeleton />;
  }

  return (
    <AdminPageShell>
      <div className={showForm ? undefined : 'max-lg:pb-20'}>
      <AdminPageHeader
        title="Consulting Services"
        description="Manage professional consulting and advisory services"
        actions={
          !showForm ? (
            <AdminPrimaryButton onClick={() => setShowForm(true)} className="max-lg:!hidden">
              Add New Service
            </AdminPrimaryButton>
          ) : undefined
        }
      />

      <AdminFab label="Add service" hidden={showForm} onClick={() => setShowForm(true)} />

      {showForm ? (
        <AdminPanel title={editingService ? 'Edit Service' : 'Add New Service'}>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            transition={{ duration: 0.3 }}
          >
          <form onSubmit={handleSave} className="space-y-6">
            {/* Basic Information */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Service Title *
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    className={adminFieldClass}
                    required
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Duration
                  </label>
                  <input
                    type="text"
                    value={formData.duration}
                    onChange={(e) => setFormData({ ...formData, duration: e.target.value })}
                    placeholder="e.g., 2 weeks, 3 months"
                    className={adminFieldClass}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Price (RM)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.price || ''}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value ? parseFloat(e.target.value) : null })}
                    placeholder="e.g., 5000.00"
                    className={adminFieldClass}
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    Description *
                  </label>
                  <textarea
                    value={formData.description}
                    onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                    rows={3}
                    className={adminFieldClass}
                    required
                  />
                </div>
              </div>
            </div>

            {/* Service Objectives */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Service Objectives</h3>
              <div className="space-y-3">
                {formData.objectives.map((objective, index) => (
                  <div key={index} className="flex gap-2">
                    <input
                      type="text"
                      value={objective}
                      onChange={(e) => updateObjective(index, e.target.value)}
                      placeholder={`Objective ${index + 1}`}
                      className={adminFieldClass}
                    />
                    <button
                      type="button"
                      onClick={() => removeObjective(index)}
                      className="px-3 py-2 text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  </div>
                ))}
                <AdminPrimaryButton type="button" onClick={addObjective}>
                  Add Objective
                </AdminPrimaryButton>
              </div>
            </div>

            {/* Service Contents */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Service Contents</h3>
              <textarea
                value={formData.service_contents}
                onChange={(e) => setFormData({ ...formData, service_contents: e.target.value })}
                rows={6}
                placeholder="Describe the detailed contents and scope of this service..."
                className={adminFieldClass}
              />
            </div>

            {/* Target Audience */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Target Audience</h3>
              <textarea
                value={formData.target_audience}
                onChange={(e) => setFormData({ ...formData, target_audience: e.target.value })}
                rows={3}
                placeholder="Who is this service designed for?"
                className={adminFieldClass}
              />
            </div>

            {/* Methodology */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Methodology</h3>
              <textarea
                value={formData.methodology}
                onChange={(e) => setFormData({ ...formData, methodology: e.target.value })}
                rows={3}
                placeholder="Describe the approach and methodology used..."
                className={adminFieldClass}
              />
            </div>

            {/* Deliverables */}
            <div className="bg-white p-6 rounded-lg shadow">
              <h3 className="text-lg font-semibold mb-4">Deliverables</h3>
              <textarea
                value={formData.deliverables}
                onChange={(e) => setFormData({ ...formData, deliverables: e.target.value })}
                rows={3}
                placeholder="What will be delivered to the client?"
                className={adminFieldClass}
              />
            </div>

            {/* Form Actions */}
            <div className="flex justify-end gap-2">
              <AdminSecondaryButton type="button" onClick={handleCancel}>
                Cancel
              </AdminSecondaryButton>
              <AdminPrimaryButton type="submit" disabled={saving}>
                {saving ? 'Saving...' : editingService ? 'Update Service' : 'Create Service'}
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
          <DataTable
          data={services}
          columns={[
            {
              key: 'title',
              label: 'Service',
              sortable: true,
              width: '42%',
              headerClassName: 'text-left',
              cellClassName: 'whitespace-normal break-words',
              render: (service: ConsultingService) => (
                <div className="min-w-0 space-y-1">
                  <AdminWrapText className="font-semibold text-gray-900 leading-snug">{service.title}</AdminWrapText>
                  <AdminWrapText lines={2} className="text-sm text-gray-500 leading-relaxed">
                    {service.description}
                  </AdminWrapText>
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <span className="inline-flex items-center rounded-full bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                      {service.objectives?.length || 0} objectives
                    </span>
                    {service.deliverables && (
                      <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                        Deliverables defined
                      </span>
                    )}
                  </div>
                </div>
              )
            },
            {
              key: 'duration',
              label: 'Timeline',
              sortable: true,
              width: '15%',
              headerClassName: 'text-left',
              cellClassName: 'whitespace-normal',
              render: (service: ConsultingService) => (
                <span className="text-sm text-gray-700 leading-relaxed">{service.duration || 'Not specified'}</span>
              )
            },
            {
              key: 'price',
              label: 'Price',
              sortable: true,
              width: '12%',
              headerClassName: 'text-left',
              cellClassName: 'whitespace-nowrap',
              render: (service: ConsultingService) => (
                <span className="text-sm font-medium text-gray-800">{formatCurrency(service.price)}</span>
              )
            },
            {
              key: 'status',
              label: 'Status',
              sortable: true,
              width: '1%',
              headerClassName: 'text-left',
              cellClassName: 'whitespace-nowrap',
              render: (service: ConsultingService) => (
                <AdminBadge tone={service.status ? 'emerald' : 'rose'}>
                  {service.status ? 'Active' : 'Inactive'}
                </AdminBadge>
              )
            },
            {
              key: 'created_at',
              label: 'Created',
              sortable: true,
              width: '11%',
              headerClassName: 'text-left',
              cellClassName: 'whitespace-nowrap',
              render: (service: ConsultingService) => (
                <div className="text-sm text-gray-500">
                  <div>{service.created_at ? new Date(service.created_at).toLocaleDateString('en-GB') : '-'}</div>
                  <div className="text-xs text-gray-400">
                    {service.created_at ? new Date(service.created_at).toLocaleTimeString('en-GB') : ''}
                  </div>
                </div>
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
            }
          ]}
          searchable={true}
          searchPlaceholder="Search by title or description..."
          pageSize={25}
          loading={loading}
          emptyMessage="No consulting services found. Click 'Add New Service' to get started."
          actions={(service) => (
            <>
              <AdminEditButton onClick={() => handleEdit(service)} />
              <AdminDeleteButton onClick={() => handleDelete(service.id)} />
            </>
          )}
          onRowClick={(service) => handleEdit(service)}
        />
        </motion.div>
      )}
      </div>
    </AdminPageShell>
  );
} 