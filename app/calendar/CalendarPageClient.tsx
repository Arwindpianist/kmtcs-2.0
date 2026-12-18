'use client';

import Link from 'next/link';
import { motion } from 'framer-motion';
import { FiCalendar, FiDownload, FiMessageSquare } from 'react-icons/fi';
import CustomCalendar from '@/app/components/CustomCalendar';
import ContactCTA from '@/app/components/ContactCTA';
import { Badge } from '@/app/components/ui/badge';
import { Button } from '@/app/components/ui/button';
import { Card, CardContent } from '@/app/components/ui/card';

export default function CalendarPageClient() {
  return (
    <main className="min-h-screen bg-background">
      <section className="border-b border-border/60 bg-gradient-to-b from-blue-50 to-blue-100/80">
        <div className="container mx-auto px-4 py-12 md:py-16">
          <div className="mx-auto max-w-3xl text-center">
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
            >
              <Badge variant="outline" className="mb-4 border-blue-200 bg-white/80 text-blue-700">
                Public training schedule
              </Badge>
              <h1 className="text-3xl font-bold tracking-tight text-foreground md:text-5xl">
                Training Calendar
              </h1>
              <p className="mt-4 text-base text-muted-foreground md:text-lg">
                Browse upcoming KMTCS programmes by date, venue, and brochure — or ask us to
                schedule a private run for your team.
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      <section className="container mx-auto px-4 py-8 md:py-12">
        <CustomCalendar />

        <div className="mt-8 grid gap-5 md:grid-cols-2">
          <Card className="border-border/70 shadow-sm">
            <CardContent className="flex h-full flex-col p-5 md:p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                <FiDownload className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Subscribe to calendar</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                Download the iCal feed and keep KMTCS public sessions in your own calendar app.
              </p>
              <Button asChild className="mt-5 w-full" size="lg">
                <a href="/api/calendar-feed" target="_blank" rel="noopener noreferrer">
                  <FiCalendar className="mr-2 h-4 w-4" />
                  Download iCal feed
                </a>
              </Button>
            </CardContent>
          </Card>

          <Card className="border-border/70 shadow-sm">
            <CardContent className="flex h-full flex-col p-5 md:p-6">
              <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
                <FiMessageSquare className="h-5 w-5" />
              </div>
              <h2 className="text-lg font-semibold text-foreground">Custom / in-house training</h2>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                Need a private programme, different dates, or on-site delivery? Tell us what your
                team needs.
              </p>
              <Button asChild className="mt-5 w-full" size="lg" variant="outline">
                <Link href="/contact">Contact us</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </section>

      <ContactCTA />
    </main>
  );
}
