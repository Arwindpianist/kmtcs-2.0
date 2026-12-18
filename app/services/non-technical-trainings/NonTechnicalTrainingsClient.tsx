'use client';

import ServiceCatalogPage from '@/app/components/services/ServiceCatalogPage';

interface NonTechnicalTraining {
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

export default function NonTechnicalTrainingsClient({
  trainings,
}: {
  trainings: NonTechnicalTraining[];
}) {
  return (
    <ServiceCatalogPage
      tone="emerald"
      badgeLabel="Non-technical programmes"
      title="Non-Technical Training"
      subtitle="Leadership, communication, quality systems, and professional development for high-performing teams."
      categoryLabel="Non-Technical Training"
      hrefBase="/services/non-technical-trainings"
      items={trainings}
      searchPlaceholder="Search non-technical trainings…"
      emptyTitle="No non-technical trainings available"
      emptyDescription="Check back soon for new non-technical training programmes."
    />
  );
}
