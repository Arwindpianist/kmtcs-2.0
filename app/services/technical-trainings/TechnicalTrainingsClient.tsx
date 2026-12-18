'use client';

import ServiceCatalogPage from '@/app/components/services/ServiceCatalogPage';

interface TechnicalTraining {
  id: string;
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
  status: boolean;
  created_at: string;
}

export default function TechnicalTrainingsClient({ trainings }: { trainings: TechnicalTraining[] }) {
  return (
    <ServiceCatalogPage
      tone="blue"
      badgeLabel="Technical programmes"
      title="Technical Training"
      subtitle="Specialised technical programmes for engineering, systems, and operational capability building."
      categoryLabel="Technical Training"
      hrefBase="/services/technical-trainings"
      items={trainings}
      searchPlaceholder="Search technical trainings…"
      emptyTitle="No technical trainings available"
      emptyDescription="Check back soon for new technical training programmes."
    />
  );
}
