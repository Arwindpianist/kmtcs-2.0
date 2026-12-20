'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';
import ContactCTA from '@/app/components/ContactCTA';
import AnimatedSearchInput from '@/app/components/services/AnimatedSearchInput';
import { useReferralVisitor } from '@/app/hooks/useReferralVisitor';

interface TrainingCourse {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: number | null;
}

interface ConsultingService {
  id: string;
  title: string;
  description: string;
  duration: string;
  price: number | null;
}

function ServiceSection({
  title,
  subtitle,
  categoryLabel,
  hrefBase,
  browseHref,
  items,
  showDuration,
}: {
  title: string;
  subtitle: string;
  categoryLabel: string;
  hrefBase: string;
  browseHref: string;
  items: Array<TrainingCourse | ConsultingService>;
  showDuration: boolean;
}) {
  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{title}</h2>
          <p className="text-sm text-muted-foreground md:text-base">{subtitle}</p>
        </div>
        <Button asChild variant="outline" size="sm">
          <Link href={browseHref}>Browse all</Link>
        </Button>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {items.map((item, index) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: index * 0.04 }}
          >
            <Card className="h-full border-border/70 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardContent className="flex h-full flex-col p-5">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Badge variant="secondary">{categoryLabel}</Badge>
                  {item.price ? (
                    <p className="text-sm font-semibold text-primary">RM {item.price.toFixed(2)}</p>
                  ) : null}
                </div>
                <h3 className="text-lg font-semibold leading-snug text-foreground">{item.title}</h3>
                <p className="mt-2 flex-1 text-sm text-muted-foreground line-clamp-3">
                  {item.description}
                </p>
                <div className="mt-5 flex items-center justify-between">
                  {showDuration ? (
                    <span className="text-xs text-muted-foreground">
                      {item.duration || 'Duration upon request'}
                    </span>
                  ) : (
                    <span />
                  )}
                  <Button asChild size="sm">
                    <Link href={`${hrefBase}/${item.id}`}>View details</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-muted-foreground">
            No items found for this section.
          </CardContent>
        </Card>
      ) : null}
    </section>
  );
}

type ServicesPageClientProps = {
  technicalTrainings: TrainingCourse[];
  nonTechnicalTrainings: TrainingCourse[];
  consultingServices: ConsultingService[];
};

export default function ServicesPageClient({
  technicalTrainings,
  nonTechnicalTrainings,
  consultingServices,
}: ServicesPageClientProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const showDuration = useReferralVisitor();

  const filterData = (data: Array<TrainingCourse | ConsultingService>, term: string) => {
    if (!term) return data;
    return data.filter(
      (item) =>
        item.title.toLowerCase().includes(term.toLowerCase()) ||
        item.description.toLowerCase().includes(term.toLowerCase())
    );
  };

  const filteredTechnical = useMemo(
    () => filterData(technicalTrainings, searchTerm),
    [technicalTrainings, searchTerm]
  );
  const filteredNonTechnical = useMemo(
    () => filterData(nonTechnicalTrainings, searchTerm),
    [nonTechnicalTrainings, searchTerm]
  );
  const filteredConsulting = useMemo(
    () => filterData(consultingServices, searchTerm),
    [consultingServices, searchTerm]
  );
  const total =
    filteredTechnical.length + filteredNonTechnical.length + filteredConsulting.length;

  const suggestions = useMemo(
    () => [
      ...technicalTrainings.map((item) => ({
        id: `tech-${item.id}`,
        title: item.title,
        description: item.description,
        category: 'Technical',
        duration: showDuration ? item.duration : null,
        href: `/services/technical-trainings/${item.id}`,
      })),
      ...nonTechnicalTrainings.map((item) => ({
        id: `nontech-${item.id}`,
        title: item.title,
        description: item.description,
        category: 'Non-Technical',
        duration: showDuration ? item.duration : null,
        href: `/services/non-technical-trainings/${item.id}`,
      })),
      ...consultingServices.map((item) => ({
        id: `consulting-${item.id}`,
        title: item.title,
        description: item.description,
        category: 'Consulting',
        duration: showDuration ? item.duration : null,
        href: `/services/consulting/${item.id}`,
      })),
    ],
    [technicalTrainings, nonTechnicalTrainings, consultingServices, showDuration]
  );

  const typingExamples = [
    'Search technical trainings',
    'Search consulting services',
    'ISO',
    'HAZOP',
    'Root cause',
  ];

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/60 bg-gradient-to-b from-slate-50 to-muted/40">
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <Badge variant="outline" className="mb-4 border-slate-200 bg-white/80 text-slate-700">
                KMTCS programmes
              </Badge>
              <h1 className="mb-3 text-3xl font-bold tracking-tight text-foreground md:text-5xl">
                Services
              </h1>
              <p className="mb-6 text-base text-muted-foreground md:text-lg">
                Active training and consulting programmes for your team.
              </p>
              <div className="mx-auto max-w-xl">
                <AnimatedSearchInput
                  value={searchTerm}
                  onChange={setSearchTerm}
                  suggestions={suggestions}
                  placeholder="Search services…"
                  typingExamples={typingExamples}
                  showCategory
                  resultCountLabel={`${total} result${total === 1 ? '' : 's'}`}
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container mx-auto space-y-14 px-4 py-10 md:py-14">
        <ServiceSection
          title="Technical Trainings"
          subtitle="Specialised technical programmes for engineering, systems, and operational capability building."
          categoryLabel="Technical Training"
          hrefBase="/services/technical-trainings"
          browseHref="/services/technical-trainings"
          items={filteredTechnical}
          showDuration={showDuration}
        />
        <ServiceSection
          title="Non-Technical Trainings"
          subtitle="Leadership, communication, and professional development programmes for high-performing teams."
          categoryLabel="Non-Technical Training"
          hrefBase="/services/non-technical-trainings"
          browseHref="/services/non-technical-trainings"
          items={filteredNonTechnical}
          showDuration={showDuration}
        />
        <ServiceSection
          title="Consulting Services"
          subtitle="Expert advisory engagements to improve process quality, productivity, and business outcomes."
          categoryLabel="Consulting"
          hrefBase="/services/consulting"
          browseHref="/services/consulting"
          items={filteredConsulting}
          showDuration={showDuration}
        />
      </section>

      <ContactCTA />
    </main>
  );
}
