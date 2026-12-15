'use client';

import { useEffect, useState } from 'react';
import { ExclamationTriangleIcon } from '@heroicons/react/24/outline';
import { AdminCallout, AdminPrimaryButton } from '@/app/components/admin/AdminUI';
import { logger } from '@/app/lib/logger';

type TrainingTable = 'technical_trainings' | 'non_technical_trainings';

interface BrochureMissingAlertProps {
  trainingTable?: TrainingTable;
  className?: string;
}

export default function BrochureMissingAlert({
  trainingTable,
  className = '',
}: BrochureMissingAlertProps) {
  const [totalCount, setTotalCount] = useState(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const response = await fetch('/api/admin/brochure-alerts');
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'Failed to load brochure alerts');

        const rows = payload.data?.missingTrainings || [];
        const count = trainingTable
          ? rows.filter(
              (row: { table_name: TrainingTable }) => row.table_name === trainingTable
            ).length
          : Number(payload.data?.counts?.total || rows.length);

        if (!cancelled) {
          setTotalCount(count);
          setLoaded(true);
        }
      } catch (error) {
        logger.error('Brochure missing alert load error:', error);
        if (!cancelled) setLoaded(true);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [trainingTable]);

  if (!loaded || totalCount === 0) return null;

  const label = trainingTable
    ? `${totalCount} ${trainingTable === 'technical_trainings' ? 'technical' : 'non-technical'} training${totalCount === 1 ? '' : 's'} missing brochures`
    : `${totalCount} training${totalCount === 1 ? '' : 's'} missing brochures`;

  const shortLabel = `${totalCount} missing brochure${totalCount === 1 ? '' : 's'}`;

  return (
    <div className={className}>
      <AdminCallout
        tone="amber"
        icon={<ExclamationTriangleIcon className="h-5 w-5 text-amber-600" />}
      >
        <div className="flex items-center justify-between gap-3">
          <p className="min-w-0 text-sm font-medium leading-snug">
            <span className="lg:hidden">{shortLabel}</span>
            <span className="hidden lg:inline">{label}</span>
          </p>
          <AdminPrimaryButton
            href="/admin/brochure-reconciliation?tab=alerts"
            className="!shrink-0 !px-3 !py-2 text-xs lg:!px-4 lg:!py-2.5 lg:text-sm"
          >
            <span className="lg:hidden">Fix</span>
            <span className="hidden lg:inline">Brochure page</span>
          </AdminPrimaryButton>
        </div>
      </AdminCallout>
    </div>
  );
}
