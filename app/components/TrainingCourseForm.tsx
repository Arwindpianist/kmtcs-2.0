'use client';

import { useState, useEffect } from 'react';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/app/components/ui/select';
import { FileUpload } from '@/app/components/ui/file-upload';
import { Checkbox } from '@/app/components/ui/checkbox';
import { Switch } from '@/app/components/ui/switch';
import { Label } from '@/app/components/ui/label';
import CourseContentsEditor, {
  sectionsFromStoredContents,
  storedContentsFromSections,
} from '@/app/components/CourseContentsEditor';
import type { CourseContentSection } from '@/app/lib/courseContents';

interface TrainingCourse {
  id?: string;
  title: string;
  description: string;
  duration: string;
  duration_days: number | null;
  price: number | null;
  objectives: string[];
  course_contents: string;
  target_audience: string;
  methodology: string;
  certification: string;
  hrdcorp_approval_no: string;
  service_type?: 'technical_training' | 'non_technical_training';
  status: boolean;
  enable_local: boolean;
  enable_international: boolean;
  brochure_url?: string;
  brochure_path?: string;
  brochure_file_name?: string;
  brochure_file_size?: number;
  brochure_mime_type?: string;
  brochure_updated_at?: string;
  linked_event_ids?: string[];
}

interface TrainingCourseFormProps {
  initialData?: Partial<TrainingCourse>;
  onSubmit: (data: TrainingCourse) => void;
  onCancel: () => void;
  loading?: boolean;
  hideServiceType?: boolean;
  trainingTable?: 'technical_trainings' | 'non_technical_trainings';
}

export default function TrainingCourseForm({ 
  initialData, 
  onSubmit, 
  onCancel, 
  loading = false,
  hideServiceType = false,
  trainingTable = 'technical_trainings'
}: TrainingCourseFormProps) {
  const [formData, setFormData] = useState<TrainingCourse>({
    title: '',
    description: '',
    duration: '',
    duration_days: null,
    price: null,
    objectives: [''],
    course_contents: '',
    target_audience: '',
    methodology: '',
    certification: '',
    hrdcorp_approval_no: '',
    ...(hideServiceType ? {} : { service_type: 'technical_training' }),
    status: true,
    linked_event_ids: [],
    ...initialData,
    enable_local: initialData ? initialData.enable_local !== false : true,
    enable_international: initialData ? initialData.enable_international !== false : true,
  });

  const [newObjective, setNewObjective] = useState('');
  const [contentSections, setContentSections] = useState<CourseContentSection[]>(() =>
    sectionsFromStoredContents(initialData?.course_contents || '')
  );
  const [availableEvents, setAvailableEvents] = useState<Array<{ id: string; title: string; start_time: string }>>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [uploadingBrochure, setUploadingBrochure] = useState(false);

  useEffect(() => {
    if (initialData) {
      setFormData(prev => ({
        ...prev,
        ...initialData,
        objectives: initialData.objectives || [''],
        linked_event_ids: initialData.linked_event_ids || [],
        enable_local: initialData.enable_local !== false,
        enable_international: initialData.enable_international !== false
      }));
      setContentSections(sectionsFromStoredContents(initialData.course_contents || ''));
    }
  }, [initialData]);

  useEffect(() => {
    const loadEvents = async () => {
      try {
        const response = await fetch('/api/admin/calendar-events?status=true');
        if (!response.ok) throw new Error('Failed to load calendar events');
        const result = await response.json();
        setAvailableEvents(result.data || []);
      } catch {
        setAvailableEvents([]);
      } finally {
        setEventsLoading(false);
      }
    };
    loadEvents();
  }, []);

  const handleInputChange = (field: keyof TrainingCourse, value: unknown) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const addObjective = () => {
    if (newObjective.trim()) {
      setFormData(prev => ({
        ...prev,
        objectives: [...prev.objectives, newObjective.trim()]
      }));
      setNewObjective('');
    }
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

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.enable_local && !formData.enable_international) {
      return;
    }
    const cleanData = {
      ...formData,
      objectives: formData.objectives.filter(obj => obj.trim() !== ''),
      course_contents: storedContentsFromSections(contentSections),
    };
    
    // Remove service_type if it's hidden (for non-technical trainings table)
    if (hideServiceType) {
      const dataWithoutServiceType = { ...cleanData };
      delete (dataWithoutServiceType as Partial<TrainingCourse>).service_type;
      onSubmit(dataWithoutServiceType as TrainingCourse);
    } else {
      onSubmit(cleanData);
    }
  };

  const toggleLinkedEvent = (eventId: string) => {
    setFormData((prev) => {
      const current = prev.linked_event_ids || [];
      const exists = current.includes(eventId);
      return {
        ...prev,
        linked_event_ids: exists ? current.filter((id) => id !== eventId) : [...current, eventId],
      };
    });
  };

  const handleBrochureUpload = async (file: File | null) => {
    if (!file) return;
    setUploadingBrochure(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const response = await fetch('/api/admin/upload-training-brochure', {
        method: 'POST',
        body,
      });
      if (!response.ok) {
        throw new Error('Brochure upload failed');
      }
      const payload = await response.json();
      setFormData((prev) => ({
        ...prev,
        brochure_url: payload.url,
        brochure_path: payload.path,
        brochure_file_name: payload.file_name,
        brochure_file_size: payload.file_size,
        brochure_mime_type: payload.mime_type,
        brochure_updated_at: new Date().toISOString(),
      }));
    } catch {
      alert('Failed to upload brochure PDF');
    } finally {
      setUploadingBrochure(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto w-full max-w-5xl space-y-6">
      {/* Basic Information */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Basic Information</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Course Title *
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) => handleInputChange('title', e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>
          
          {!hideServiceType && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Service Type *
              </label>
              <Select
                value={formData.service_type || 'technical_training'}
                onValueChange={(value) => handleInputChange('service_type', value)}
              >
                <SelectTrigger className="w-full rounded-xl border-gray-300">
                  <SelectValue placeholder="Select service type" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="technical_training">Technical Training</SelectItem>
                  <SelectItem value="non_technical_training">Non-Technical Training</SelectItem>
                </SelectContent>
              </Select>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Duration
            </label>
            <input
              type="text"
              value={formData.duration}
              onChange={(e) => handleInputChange('duration', e.target.value)}
              placeholder="e.g., 3 days"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Duration (days)
            </label>
            <input
              type="number"
              min={1}
              step={1}
              value={formData.duration_days ?? ''}
              onChange={(e) =>
                handleInputChange(
                  'duration_days',
                  e.target.value ? Number.parseInt(e.target.value, 10) : null
                )
              }
              placeholder="e.g., 2, 3, or 5"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
              onChange={(e) => handleInputChange('price', e.target.value ? parseFloat(e.target.value) : null)}
              placeholder="e.g., 1500.00"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              HRDCorp Approval Number
            </label>
            <input
              type="text"
              value={formData.hrdcorp_approval_no}
              onChange={(e) => handleInputChange('hrdcorp_approval_no', e.target.value)}
              placeholder="e.g., 10001234"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description
            </label>
            <textarea
              value={formData.description}
              onChange={(e) => handleInputChange('description', e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>
      </div>

      {/* Learning Objectives */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Learning Objectives</h3>
        <div className="space-y-3">
          {formData.objectives.map((objective, index) => (
            <div key={index} className="flex gap-2">
              <input
                type="text"
                value={objective}
                onChange={(e) => updateObjective(index, e.target.value)}
                placeholder={`Objective ${index + 1}`}
                className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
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
          <div className="flex gap-2">
            <input
              type="text"
              value={newObjective}
              onChange={(e) => setNewObjective(e.target.value)}
              placeholder="Add new objective"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="button"
              onClick={addObjective}
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
            >
              Add
            </button>
          </div>
        </div>
      </div>

      {/* Course Contents */}
      <div className="bg-white p-6 rounded-lg shadow">
        <CourseContentsEditor sections={contentSections} onChange={setContentSections} />
      </div>

      {/* Target Audience */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Target Audience</h3>
        <textarea
          value={formData.target_audience}
          onChange={(e) => handleInputChange('target_audience', e.target.value)}
          rows={3}
          placeholder="Who should attend this training?"
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Methodology */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Training Methodology</h3>
        <textarea
          value={formData.methodology}
          onChange={(e) => handleInputChange('methodology', e.target.value)}
          rows={3}
          placeholder="Describe the training methodology..."
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      {/* Certification */}
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-semibold mb-4">Certification</h3>
        <textarea
          value={formData.certification}
          onChange={(e) => handleInputChange('certification', e.target.value)}
          rows={3}
          placeholder="Describe certification details..."
          className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
      </div>

      <div className="space-y-4 rounded-lg bg-white p-6 shadow">
        <h3 className="text-lg font-semibold">Brochure PDF</h3>
        <FileUpload
          accept="application/pdf"
          loading={uploadingBrochure}
          label="Upload brochure PDF"
          description="PDF up to typical brochure size"
          buttonLabel="Choose PDF"
          valueLabel={formData.brochure_file_name || (formData.brochure_url ? 'Uploaded brochure' : null)}
          onFiles={(files) => handleBrochureUpload(files[0] || null)}
          onClear={
            formData.brochure_url
              ? () =>
                  setFormData((prev) => ({
                    ...prev,
                    brochure_url: '',
                    brochure_path: '',
                    brochure_file_name: '',
                    brochure_file_size: undefined,
                    brochure_mime_type: '',
                    brochure_updated_at: new Date().toISOString(),
                  }))
              : undefined
          }
        />
        {formData.brochure_url ? (
          <a
            href={formData.brochure_url}
            target="_blank"
            rel="noopener noreferrer"
            className="text-sm text-blue-700 underline"
          >
            Preview brochure
          </a>
        ) : null}
      </div>

      <div className="bg-white p-6 rounded-lg shadow space-y-4">
        <h3 className="text-lg font-semibold">Linked Calendar Events</h3>
        {eventsLoading ? (
          <p className="text-sm text-gray-500">Loading events...</p>
        ) : availableEvents.length === 0 ? (
          <p className="text-sm text-gray-500">No active calendar events available yet.</p>
        ) : (
          <div className="max-h-64 space-y-2 overflow-y-auto rounded-xl border border-gray-200 p-3">
            {availableEvents.map((event) => (
              <label
                key={event.id}
                className="flex cursor-pointer items-start gap-3 rounded-lg p-2 text-sm transition-colors hover:bg-slate-50"
              >
                <Checkbox
                  checked={(formData.linked_event_ids || []).includes(event.id)}
                  onCheckedChange={() => toggleLinkedEvent(event.id)}
                  className="mt-1"
                />
                <span>
                  <span className="font-medium text-gray-900">{event.title}</span>
                  <span className="block text-gray-500">
                    {new Date(event.start_time).toLocaleString('en-GB')}
                  </span>
                </span>
              </label>
            ))}
          </div>
        )}
        <p className="text-xs text-gray-500">
          Selected events: {(formData.linked_event_ids || []).length}. These links are saved with the training record in {trainingTable}.
        </p>
      </div>

      <div className="rounded-lg bg-white p-6 shadow space-y-5">
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="status" className="text-sm font-medium text-gray-900">
              Active
            </Label>
            <p className="text-xs text-gray-500">Visible to users on the website</p>
          </div>
          <Switch
            id="status"
            checked={formData.status}
            onCheckedChange={(checked) => handleInputChange('status', checked)}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="enable_local" className="text-sm font-medium text-gray-900">
              Local
            </Label>
            <p className="text-xs text-gray-500">Show on the local public catalogue and local referral links</p>
          </div>
          <Switch
            id="enable_local"
            checked={formData.enable_local}
            onCheckedChange={(checked) => handleInputChange('enable_local', checked)}
          />
        </div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <Label htmlFor="enable_international" className="text-sm font-medium text-gray-900">
              International
            </Label>
            <p className="text-xs text-gray-500">Available through international referral and payment links</p>
          </div>
          <Switch
            id="enable_international"
            checked={formData.enable_international}
            onCheckedChange={(checked) => handleInputChange('enable_international', checked)}
          />
        </div>
        {!formData.enable_local && !formData.enable_international ? (
          <p className="text-xs text-rose-600">Enable at least one locality: local or international.</p>
        ) : null}
      </div>

      {/* Form Actions */}
      <div className="flex justify-end space-x-4">
        <button
          type="button"
          onClick={onCancel}
          className="px-6 py-2 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={loading || (!formData.enable_local && !formData.enable_international)}
          className="px-6 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50"
        >
          {loading ? 'Saving...' : 'Save Course'}
        </button>
      </div>
    </form>
  );
} 