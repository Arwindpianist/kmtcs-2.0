'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { FiArrowLeft } from 'react-icons/fi';
import { Badge } from '@/app/components/ui/badge';
import { Card, CardContent } from '@/app/components/ui/card';
import ContactCTA from '@/app/components/ContactCTA';

type Tone = 'blue' | 'emerald' | 'slate';

const toneMap: Record<
  Tone,
  {
    hero: string;
    badge: string;
  }
> = {
  blue: {
    hero: 'from-blue-50 to-blue-100/70',
    badge: 'border-blue-200 bg-white/80 text-blue-700',
  },
  emerald: {
    hero: 'from-emerald-50 to-emerald-100/70',
    badge: 'border-emerald-200 bg-white/80 text-emerald-800',
  },
  slate: {
    hero: 'from-slate-50 to-slate-100/80',
    badge: 'border-slate-200 bg-white/80 text-slate-700',
  },
};

export function ServiceInfoCard({
  title,
  children,
  tone = 'muted',
}: {
  title: string;
  children: ReactNode;
  tone?: 'muted' | 'blue' | 'emerald' | 'amber' | 'rose';
}) {
  const toneClass =
    tone === 'blue'
      ? 'bg-blue-50/70 border-blue-100'
      : tone === 'emerald'
        ? 'bg-emerald-50/70 border-emerald-100'
        : tone === 'amber'
          ? 'bg-amber-50/70 border-amber-100'
          : tone === 'rose'
            ? 'bg-rose-50/60 border-rose-100'
            : 'bg-slate-50/80 border-slate-200/80';

  return (
    <section className={`rounded-2xl border p-5 md:p-6 ${toneClass}`}>
      <h3 className="mb-3 text-lg font-semibold text-foreground">{title}</h3>
      <div className="text-sm leading-relaxed text-slate-700 md:text-[0.95rem]">{children}</div>
    </section>
  );
}

export default function ServiceDetailShell({
  backHref,
  backLabel,
  badgeLabel,
  title,
  description,
  meta,
  priceLabel,
  tone = 'blue',
  children,
  aside,
}: {
  backHref: string;
  backLabel: string;
  badgeLabel: string;
  title: string;
  description?: string | null;
  meta?: ReactNode;
  priceLabel?: ReactNode;
  tone?: Tone;
  children: ReactNode;
  aside: ReactNode;
}) {
  const styles = toneMap[tone];

  return (
    <main className="min-h-screen bg-background">
      <section className={`border-b border-border/60 bg-gradient-to-b ${styles.hero}`}>
        <div className="container mx-auto px-4 py-8 md:py-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="max-w-5xl"
          >
            <Link
              href={backHref}
              className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground"
            >
              <FiArrowLeft className="h-4 w-4" />
              {backLabel}
            </Link>
            <div className="mb-4 flex flex-wrap items-center gap-3">
              <Badge variant="outline" className={styles.badge}>
                {badgeLabel}
              </Badge>
              {priceLabel}
            </div>
            <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-4xl lg:text-[2.6rem] lg:leading-tight">
              {title}
            </h1>
            {description ? (
              <p className="mt-4 max-w-3xl text-base leading-relaxed text-muted-foreground md:text-lg">
                {description}
              </p>
            ) : null}
            {meta ? <div className="mt-5 flex flex-wrap gap-2">{meta}</div> : null}
          </motion.div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8 md:py-12">
        <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
          <div className="min-w-0 space-y-5 lg:col-span-8">{children}</div>
          <aside className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <Card className="border-border/70 shadow-sm">
                <CardContent className="p-5 md:p-6">{aside}</CardContent>
              </Card>
            </div>
          </aside>
        </div>
      </section>

      <ContactCTA />
    </main>
  );
}
