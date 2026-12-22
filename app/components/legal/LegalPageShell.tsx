'use client';

import type { ReactNode } from 'react';
import { motion } from 'framer-motion';
import { Badge } from '@/app/components/ui/badge';
import { Card, CardContent } from '@/app/components/ui/card';
import ContactCTA from '@/app/components/ContactCTA';

export type LegalSection = {
  id: string;
  title: string;
  content: ReactNode;
};

export default function LegalPageShell({
  badgeLabel,
  title,
  effectiveDate,
  intro,
  sections,
  footerNote,
}: {
  badgeLabel: string;
  title: string;
  effectiveDate: string;
  intro: ReactNode;
  sections: LegalSection[];
  footerNote?: ReactNode;
}) {
  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/60 bg-gradient-to-b from-blue-50 to-blue-100/80">
        <div className="container mx-auto px-4 py-12 md:py-16">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="max-w-4xl"
          >
            <Badge variant="outline" className="mb-4 border-blue-200 bg-white/80 text-blue-700">
              {badgeLabel}
            </Badge>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl">{title}</h1>
            <p className="mt-4 text-base text-muted-foreground md:text-lg">
              Effective Date: {effectiveDate}
            </p>
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8 md:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <aside className="lg:col-span-3">
            <div className="lg:sticky lg:top-28">
              <Card className="border-border/70 shadow-sm">
                <CardContent className="p-5">
                  <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    On this page
                  </p>
                  <nav aria-label="Page sections" className="flex flex-col gap-1">
                    {sections.map((section) => (
                      <a
                        key={section.id}
                        href={`#${section.id}`}
                        className="rounded-lg px-2 py-1.5 text-sm text-muted-foreground transition-colors hover:bg-blue-50 hover:text-blue-700"
                      >
                        {section.title}
                      </a>
                    ))}
                  </nav>
                </CardContent>
              </Card>
            </div>
          </aside>

          <div className="min-w-0 space-y-5 lg:col-span-9">
            <Card className="border-blue-100 bg-blue-50/50 shadow-sm">
              <CardContent className="p-5 md:p-6">
                <div className="text-base leading-relaxed text-foreground md:text-lg">{intro}</div>
              </CardContent>
            </Card>

            {sections.map((section) => (
              <Card key={section.id} id={section.id} className="scroll-mt-32 border-border/70 shadow-sm">
                <CardContent className="p-5 md:p-6">
                  <h2 className="mb-3 text-lg font-semibold text-foreground md:text-xl">{section.title}</h2>
                  <div className="space-y-4 text-sm leading-relaxed text-slate-700 md:text-[0.95rem]">
                    {section.content}
                  </div>
                </CardContent>
              </Card>
            ))}

            {footerNote ? (
              <Card className="border-emerald-100 bg-emerald-50/60 shadow-sm">
                <CardContent className="p-5 md:p-6">
                  <div className="text-sm font-semibold leading-relaxed text-foreground md:text-base">
                    {footerNote}
                  </div>
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>
      </section>

      <ContactCTA />
    </main>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return <ul className="list-disc space-y-2 pl-5">{children}</ul>;
}

export function LegalContactBlock({
  showCompanyName = false,
}: {
  showCompanyName?: boolean;
}) {
  return (
    <div className="space-y-1">
      {showCompanyName ? (
        <p className="font-semibold text-foreground">KM Training & Consulting Services</p>
      ) : null}
      <p>D5-10-3A EVERGREEN PARK SCOT PINE,</p>
      <p>PERSIARAN SL 1, BANDAR SUNGAI LONG,</p>
      <p>43000 KAJANG, SELANGOR MALAYSIA.</p>
      <p className="pt-3">
        Email:{' '}
        <a href="mailto:info@kmtcs.com.my" className="font-semibold text-primary hover:underline">
          info@kmtcs.com.my
        </a>
      </p>
      <p>
        Tel:{' '}
        <a href="tel:+6010-2175360" className="font-semibold text-primary hover:underline">
          +6010-2175360
        </a>
      </p>
    </div>
  );
}
