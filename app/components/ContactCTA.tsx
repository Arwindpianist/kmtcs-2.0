'use client';

import Link from 'next/link'
import { motion } from 'framer-motion'
import { FiArrowRight } from 'react-icons/fi'
import { Button } from '@/app/components/ui/button'

const ContactCTA = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-br from-blue-700 via-blue-600 to-indigo-700 py-16 md:py-20">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,rgba(255,255,255,0.14),transparent_45%)]" />
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.4 }}
        transition={{ duration: 0.5 }}
        className="container relative z-10 mx-auto px-4 text-center"
      >
        <h2 className="mb-4 text-3xl font-bold tracking-tight text-white md:text-4xl">
          Ready to get started?
        </h2>
        <p className="mx-auto mb-8 max-w-xl text-base text-blue-50/90 md:text-lg">
          Tell us what your team needs — we&apos;ll recommend the right training or consulting path.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Button
            asChild
            size="lg"
            className="rounded-xl bg-white px-8 text-base text-blue-700 shadow-xl hover:bg-blue-50"
          >
            <Link href="/contact">
              Contact us <FiArrowRight className="ml-2 size-4" />
            </Link>
          </Button>
          <Button
            asChild
            size="lg"
            variant="outline"
            className="rounded-xl border-white/40 bg-transparent px-8 text-base text-white hover:bg-white/10 hover:text-white"
          >
            <Link href="/services">Browse services</Link>
          </Button>
        </div>
      </motion.div>
    </section>
  )
}

export default ContactCTA
