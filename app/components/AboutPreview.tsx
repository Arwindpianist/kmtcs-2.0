'use client';

import { motion } from 'framer-motion';
import Link from 'next/link';
import { FiArrowRight } from 'react-icons/fi';
import { Card, CardContent, CardHeader, CardTitle } from '@/app/components/ui/card';
import { Button } from '@/app/components/ui/button';

const AboutPreview = () => {
  return (
    <section className="bg-background-primary py-16 md:py-20">
      <div className="container mx-auto px-4">
        <div className="grid items-center gap-10 md:grid-cols-2 md:gap-12">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45 }}
          >
            <h2 className="mb-4 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
              About KMTCS
            </h2>
            <p className="leading-relaxed text-muted-foreground">
              We provide engineering, management, and IT training and consulting for private and
              public organisations across Malaysia.
            </p>
            <p className="mt-4 leading-relaxed text-muted-foreground">
              Our work is practical and data-driven — focused on skills your teams can apply
              immediately.
            </p>
            <Button asChild variant="link" className="mt-5 px-0 text-base" size="lg">
              <Link href="/about">
                Learn more
                <FiArrowRight className="ml-2 size-4" />
              </Link>
            </Button>
          </motion.div>

          <motion.div
            className="space-y-4"
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.35 }}
            transition={{ duration: 0.45, delay: 0.08 }}
          >
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Mission</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Empower organisations with expert training and consulting that improve day-to-day
                  performance.
                </p>
              </CardContent>
            </Card>
            <Card className="border-border/70">
              <CardHeader className="pb-2">
                <CardTitle className="text-lg">Vision</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm leading-relaxed text-muted-foreground">
                  Be the trusted partner for practical, high-quality capability building in the
                  region.
                </p>
              </CardContent>
            </Card>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default AboutPreview;
