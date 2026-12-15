'use client';

import { useState } from 'react';
import TrainingCourseForm from './TrainingCourseForm';
import { FileUpload } from '@/app/components/ui/file-upload';
import { Button } from '@/app/components/ui/button';

interface ExtractedData {
  title: string;
  description: string;
  duration: string;
  price: number | null;
  objectives: string[];
  course_contents: string;
  target_audience: string;
  methodology: string;
  certification: string;
  hrdcorp_approval_no: string;
}

interface DocumentUploadProps {
  onDataExtracted: (data: ExtractedData) => void;
  onError: (error: string) => void;
}

export default function DocumentUpload({ onDataExtracted, onError }: DocumentUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedFiles, setUploadedFiles] = useState<
    Array<{
      id: string;
      fileName: string;
      status: string;
      extractedData?: ExtractedData;
      errorMessage?: string;
    }>
  >([]);

  const [showForm, setShowForm] = useState(false);
  const [currentExtractedData, setCurrentExtractedData] = useState<ExtractedData | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const handleFileUpload = async (filesInput: File[]) => {
    const files = Array.from(filesInput || []);
    if (!files.length) return;

    setIsUploading(true);
    setUploadProgress(0);

    for (let i = 0; i < files.length; i++) {
      const file = files[i];

      try {
        setUploadProgress((i / files.length) * 100);

        const formData = new FormData();
        formData.append('file', file);

        const response = await fetch('/api/upload-document', {
          method: 'POST',
          body: formData,
        });

        const result = await response.json();

        if (result.success) {
          setUploadedFiles((prev) => [
            ...prev,
            {
              id: result.id,
              fileName: file.name,
              status: result.extractedData ? 'completed' : 'failed',
              extractedData: result.extractedData,
              errorMessage: result.errorMessage,
            },
          ]);

          if (result.extractedData) {
            setCurrentExtractedData(result.extractedData);
            setShowForm(true);
            onDataExtracted(result.extractedData);
          }
        } else {
          setUploadedFiles((prev) => [
            ...prev,
            {
              id: Date.now().toString(),
              fileName: file.name,
              status: 'failed',
              errorMessage: result.error,
            },
          ]);
          onError(result.error);
        }
      } catch (error) {
        console.error('Upload error:', error);
        setUploadedFiles((prev) => [
          ...prev,
          {
            id: Date.now().toString(),
            fileName: file.name,
            status: 'failed',
            errorMessage: 'Upload failed',
          },
        ]);
        onError('Upload failed');
      }
    }

    setUploadProgress(100);
    setIsUploading(false);
  };

  const clearUploads = () => {
    setUploadedFiles([]);
    setShowForm(false);
    setCurrentExtractedData(null);
  };

  const handleFormSubmit = async (formData: any) => {
    setIsSaving(true);
    try {
      const { error } = await fetch('/api/training-courses', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formData),
      }).then((res) => res.json());

      if (error) {
        throw new Error(error);
      }

      setUploadedFiles((prev) =>
        prev.map((file) =>
          file.extractedData?.title === formData.title ? { ...file, status: 'saved' } : file
        )
      );

      setShowForm(false);
      setCurrentExtractedData(null);
    } catch (error) {
      console.error('Save error:', error);
      onError('Failed to save course');
    } finally {
      setIsSaving(false);
    }
  };

  const handleFormCancel = () => {
    setShowForm(false);
    setCurrentExtractedData(null);
  };

  if (showForm && currentExtractedData) {
    return (
      <div className="space-y-6">
        <div className="rounded-xl border border-blue-200 bg-blue-50 p-4">
          <h3 className="mb-2 text-lg font-semibold text-blue-900">
            Review and Edit Extracted Data
          </h3>
          <p className="text-blue-700">
            Please review and edit the extracted information from &quot;{currentExtractedData.title}&quot;
            before saving.
          </p>
        </div>

        <TrainingCourseForm
          initialData={{
            title: currentExtractedData.title,
            description: currentExtractedData.description,
            duration: currentExtractedData.duration,
            price: currentExtractedData.price,
            objectives: currentExtractedData.objectives,
            course_contents: currentExtractedData.course_contents,
            target_audience: currentExtractedData.target_audience,
            methodology: currentExtractedData.methodology,
            certification: currentExtractedData.certification,
            hrdcorp_approval_no: currentExtractedData.hrdcorp_approval_no,
            service_type: 'technical_training',
            status: true,
          }}
          onSubmit={handleFormSubmit}
          onCancel={handleFormCancel}
          loading={isSaving}
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <FileUpload
        multiple
        accept=".docx,.doc,.txt"
        loading={isUploading}
        disabled={isUploading}
        label="Upload training documents"
        description="DOCX, DOC, or TXT files up to 10MB — drag and drop or browse"
        buttonLabel="Choose documents"
        onFiles={handleFileUpload}
      />

      {isUploading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="h-2 w-full rounded-full bg-gray-200">
            <div
              className="h-2 rounded-full bg-blue-600 transition-all duration-300"
              style={{ width: `${uploadProgress}%` }}
            />
          </div>
          <p className="mt-2 text-sm text-gray-600">
            Processing... {Math.round(uploadProgress)}%
          </p>
        </div>
      ) : null}

      {uploadedFiles.length > 0 ? (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-medium text-gray-900">Upload Results</h3>
            <Button type="button" variant="ghost" size="sm" onClick={clearUploads}>
              Clear all
            </Button>
          </div>

          <div className="space-y-2">
            {uploadedFiles.map((file) => (
              <div
                key={file.id}
                className={`rounded-xl border p-3 shadow-sm ${
                  file.status === 'completed' || file.status === 'saved'
                    ? 'border-green-200 bg-green-50'
                    : 'border-red-200 bg-red-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span className="text-sm font-medium text-gray-900">{file.fileName}</span>
                    <span
                      className={`rounded-full px-2 py-1 text-xs font-semibold ${
                        file.status === 'completed' || file.status === 'saved'
                          ? 'bg-green-100 text-green-800'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {file.status === 'saved' ? 'saved' : file.status}
                    </span>
                  </div>
                </div>

                {file.status === 'completed' && file.extractedData ? (
                  <div className="mt-2 text-sm text-gray-600">
                    <p>
                      <strong>Title:</strong> {file.extractedData.title || 'Not found'}
                    </p>
                    <p>
                      <strong>Duration:</strong> {file.extractedData.duration || 'Not found'}
                    </p>
                    <p>
                      <strong>Price:</strong>{' '}
                      {file.extractedData.price ? `RM ${file.extractedData.price}` : 'Not found'}
                    </p>
                    <p>
                      <strong>HRDCorp:</strong>{' '}
                      {file.extractedData.hrdcorp_approval_no || 'Not found'}
                    </p>
                  </div>
                ) : null}

                {file.status === 'failed' && file.errorMessage ? (
                  <div className="mt-2 text-sm text-red-600">
                    <p>
                      <strong>Error:</strong> {file.errorMessage}
                    </p>
                  </div>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
