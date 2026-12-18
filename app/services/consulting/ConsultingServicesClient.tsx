'use client';

import { motion } from 'framer-motion';
import { Card, CardContent } from '@/app/components/ui/card';
import ServiceCatalogPage from '@/app/components/services/ServiceCatalogPage';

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

const highlights = [
  {
    title: 'Expert guidance',
    body: 'Benefit from extensive industry experience to make informed decisions.',
  },
  {
    title: 'Proven results',
    body: 'Consulting engagements focused on measurable operational improvements.',
  },
  {
    title: 'Tailored solutions',
    body: 'Approaches customised to your organisation’s challenges and goals.',
  },
];

export default function ConsultingServicesClient({ services }: { services: ConsultingService[] }) {
  return (
    <ServiceCatalogPage
      tone="slate"
      badgeLabel="Consulting engagements"
      title="Consulting Services"
      subtitle="Advisory engagements to improve process quality, productivity, and business outcomes."
      categoryLabel="Consulting"
      hrefBase="/services/consulting"
      items={services}
      searchPlaceholder="Search consulting services…"
      emptyTitle="No consulting services available"
      emptyDescription="Check back soon for new consulting offerings."
      footer={
        <div>
          <div className="mb-8 max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-foreground">
              Why choose our consulting services?
            </h2>
            <p className="mt-2 text-muted-foreground">
              Practical advisory support backed by years of industry delivery.
            </p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {highlights.map((item, index) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 10 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.3 }}
                transition={{ duration: 0.3, delay: index * 0.05 }}
              >
                <Card className="h-full border-border/70 shadow-sm">
                  <CardContent className="p-5">
                    <h3 className="font-semibold text-foreground">{item.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{item.body}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      }
    />
  );
}
