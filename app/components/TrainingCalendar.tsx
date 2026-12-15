'use client';

import { FiCalendar } from 'react-icons/fi';
import Link from 'next/link';
import { Button } from '@/app/components/ui/button';

const TrainingCalendar = () => {
  return (
    <section className="bg-gradient-to-r from-blue-50 to-indigo-50 py-14 md:py-16">
      <div className="container mx-auto px-4 text-center">
        <div className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-white shadow-sm">
          <FiCalendar className="text-2xl text-primary" />
        </div>
        <h2 className="mb-2 text-2xl font-bold tracking-tight text-foreground md:text-3xl">
          Training calendar
        </h2>
        <p className="mx-auto mb-6 max-w-xl text-muted-foreground">
          See upcoming sessions, or ask us to schedule a custom programme for your organisation.
        </p>
        <Button asChild size="lg" className="rounded-xl">
          <Link href="/calendar">View calendar</Link>
        </Button>
      </div>
    </section>
  );
};

export default TrainingCalendar;
