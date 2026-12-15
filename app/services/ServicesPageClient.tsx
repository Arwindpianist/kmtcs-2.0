'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';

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
  items,
}: {
  title: string;
  subtitle: string;
  categoryLabel: string;
  hrefBase: string;
  items: Array<TrainingCourse | ConsultingService>;
}) {
  return (
    <section className="space-y-6">
      <div className="space-y-1.5">
        <h2 className="text-2xl font-bold tracking-tight text-foreground md:text-3xl">{title}</h2>
        <p className="max-w-2xl text-sm text-muted-foreground md:text-base">{subtitle}</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {items.map((item, index) => (
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: index * 0.04 }}
          >
            <Card className="h-full border-border/70 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
              <CardContent className="p-5 h-full flex flex-col">
                <div className="mb-3 flex items-center justify-between gap-2">
                  <Badge variant="secondary">{categoryLabel}</Badge>
                  {item.price ? <p className="text-sm font-semibold text-primary">RM {item.price.toFixed(2)}</p> : null}
                </div>
                <h3 className="text-lg font-semibold text-foreground leading-snug">{item.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground line-clamp-3">{item.description}</p>
                <div className="mt-5 flex items-center justify-between">
                  <span className="text-xs text-muted-foreground">{item.duration || 'Duration upon request'}</span>
                  <Button asChild size="sm">
                    <Link href={`${hrefBase}/${item.id}`}>View Details</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </div>

      {items.length === 0 ? (
        <Card className="border-dashed">
          <CardContent className="py-10 text-center text-muted-foreground">No items found for this section.</CardContent>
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

  const filterData = (data: Array<TrainingCourse | ConsultingService>, term: string) => {
    if (!term) return data;
    return data.filter((item) => item.title.toLowerCase().includes(term.toLowerCase()) || item.description.toLowerCase().includes(term.toLowerCase()));
  };

  const filteredTechnical = useMemo(() => filterData(technicalTrainings, searchTerm), [technicalTrainings, searchTerm]);
  const filteredNonTechnical = useMemo(() => filterData(nonTechnicalTrainings, searchTerm), [nonTechnicalTrainings, searchTerm]);
  const filteredConsulting = useMemo(() => filterData(consultingServices, searchTerm), [consultingServices, searchTerm]);
  const total = filteredTechnical.length + filteredNonTechnical.length + filteredConsulting.length;

  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/60 bg-gradient-to-b from-slate-50 to-muted/40">
        <div className="container mx-auto px-4 py-12 md:py-14">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
            >
              <h1 className="mb-3 text-3xl font-bold tracking-tight text-foreground md:text-5xl">
                Services
              </h1>
              <p className="mb-6 text-base text-muted-foreground md:text-lg">
                Active training and consulting programmes for your team.
              </p>
              <div className="mx-auto max-w-md">
                <input
                  type="text"
                  placeholder="Search services..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full rounded-xl border border-input bg-background px-4 py-3 text-sm text-foreground shadow-sm outline-none transition-shadow placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:shadow-md"
                />
              </div>
              <p className="mt-3 text-sm text-muted-foreground">
                {total} result{total === 1 ? '' : 's'}
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-12 space-y-12">
        <ServiceSection
          title="Technical Trainings"
          subtitle="Specialized technical programs for engineering, systems, and operational capability building."
          categoryLabel="Technical Training"
          hrefBase="/services/technical-trainings"
          items={filteredTechnical}
        />
        <ServiceSection
          title="Non-Technical Trainings"
          subtitle="Leadership, communication, and professional development programmes for high-performing teams."
          categoryLabel="Non-Technical Training"
          hrefBase="/services/non-technical-trainings"
          items={filteredNonTechnical}
        />
        <ServiceSection
          title="Consulting Services"
          subtitle="Expert advisory engagements to improve process quality, productivity, and business outcomes."
          categoryLabel="Consulting"
          hrefBase="/services/consulting"
          items={filteredConsulting}
        />
      </section>
    </main>
  );
}