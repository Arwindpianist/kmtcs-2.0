'use client';

import { useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';
import ContactCTA from '@/app/components/ContactCTA';
import AnimatedSearchInput from '@/app/components/services/AnimatedSearchInput';
import { useReferralVisitor } from '@/app/hooks/useReferralVisitor';

export type ServiceCatalogItem = {
  id: string;
  title: string;
  description: string;
  duration?: string | null;
  price?: number | null;
};

type Tone = 'blue' | 'emerald' | 'slate';

const toneStyles: Record<
  Tone,
  {
    hero: string;
    badge: string;
    price: string;
    hoverTitle: string;
  }
> = {
  blue: {
    hero: 'from-blue-50 to-blue-100/80',
    badge: 'border-blue-200 bg-white/80 text-blue-700',
    price: 'text-blue-700',
    hoverTitle: 'group-hover:text-blue-700',
  },
  emerald: {
    hero: 'from-emerald-50 to-emerald-100/70',
    badge: 'border-emerald-200 bg-white/80 text-emerald-800',
    price: 'text-emerald-700',
    hoverTitle: 'group-hover:text-emerald-700',
  },
  slate: {
    hero: 'from-slate-50 to-slate-100/80',
    badge: 'border-slate-200 bg-white/80 text-slate-700',
    price: 'text-slate-800',
    hoverTitle: 'group-hover:text-slate-900',
  },
};

export default function ServiceCatalogPage({
  title,
  subtitle,
  badgeLabel,
  categoryLabel,
  hrefBase,
  items,
  searchPlaceholder,
  emptyTitle,
  emptyDescription,
  tone = 'blue',
  footer,
}: {
  title: string;
  subtitle: string;
  badgeLabel: string;
  categoryLabel: string;
  hrefBase: string;
  items: ServiceCatalogItem[];
  searchPlaceholder: string;
  emptyTitle: string;
  emptyDescription: string;
  tone?: Tone;
  footer?: ReactNode;
}) {
  const [searchTerm, setSearchTerm] = useState('');
  const showDuration = useReferralVisitor();
  const styles = toneStyles[tone];

  const filtered = useMemo(() => {
    const term = searchTerm.trim().toLowerCase();
    if (!term) return items;
    return items.filter(
      (item) =>
        item.title.toLowerCase().includes(term) ||
        item.description.toLowerCase().includes(term)
    );
  }, [items, searchTerm]);

  const suggestions = useMemo(
    () =>
      items.map((item) => ({
        id: item.id,
        title: item.title,
        description: item.description,
        category: categoryLabel,
        duration: showDuration ? item.duration : null,
        href: `${hrefBase}/${item.id}`,
      })),
    [items, categoryLabel, hrefBase, showDuration]
  );

  const typingExamples = useMemo(() => {
    const short = items
      .slice(0, 3)
      .map((item) => item.title.split(/[:–—-]/)[0]?.trim() || item.title)
      .filter((title) => title.length > 0 && title.length <= 42);
    return [searchPlaceholder.replace(/[.…]+$/, ''), ...short].filter(Boolean);
  }, [items, searchPlaceholder]);

  return (
    <main className="min-h-screen bg-background">
      <section className={`border-b border-border/60 bg-gradient-to-b ${styles.hero}`}>
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <Badge variant="outline" className={`mb-4 ${styles.badge}`}>
                {badgeLabel}
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl">
                {title}
              </h1>
              <p className="mt-4 text-base text-muted-foreground md:text-lg">{subtitle}</p>
              <div className="mx-auto mt-8 max-w-xl">
                <AnimatedSearchInput
                  value={searchTerm}
                  onChange={setSearchTerm}
                  suggestions={suggestions}
                  placeholder={searchPlaceholder}
                  typingExamples={typingExamples}
                  resultCountLabel={`${filtered.length} programme${filtered.length === 1 ? '' : 's'}${
                    searchTerm.trim() ? ' matching your search' : ' available'
                  }`}
                />
              </div>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-10 md:py-14">
        {filtered.length > 0 ? (
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
            {filtered.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.3, delay: Math.min(index * 0.04, 0.28) }}
              >
                <Card className="group h-full border-border/70 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <CardContent className="flex h-full flex-col p-5 md:p-6">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Badge variant="secondary">{categoryLabel}</Badge>
                      {item.price != null && Number.isFinite(Number(item.price)) ? (
                        <span className={`text-sm font-semibold ${styles.price}`}>
                          RM {Number(item.price).toFixed(2)}
                        </span>
                      ) : null}
                    </div>
                    <h2
                      className={`text-lg font-semibold leading-snug text-foreground transition-colors md:text-xl ${styles.hoverTitle}`}
                    >
                      {item.title}
                    </h2>
                    <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground line-clamp-3">
                      {item.description}
                    </p>
                    <div className="mt-5 flex items-center justify-between gap-3">
                      {showDuration ? (
                        <span className="text-xs text-muted-foreground">
                          {item.duration?.trim() || 'Duration upon request'}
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
        ) : (
          <Card className="mx-auto max-w-xl border-dashed">
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-semibold text-foreground">
                {searchTerm.trim() ? 'No matching programmes found' : emptyTitle}
              </h2>
              <p className="mt-2 text-sm text-muted-foreground">
                {searchTerm.trim()
                  ? 'Try a different search term, or browse all services.'
                  : emptyDescription}
              </p>
              <Button asChild className="mt-6" variant="outline">
                <Link href="/services">View all services</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        {footer ? <div className="mt-14">{footer}</div> : null}
      </section>

      <ContactCTA />
    </main>
  );
}
