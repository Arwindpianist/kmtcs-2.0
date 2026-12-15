'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import BackgroundLines from './BackgroundLines'
import Image from 'next/image'
import { Button } from '@/app/components/ui/button'

const certifications = [
  { name: 'HRD Corp Registered', logo: '/kmtcs-certs/hrd-registered.svg' },
  { name: 'HRD Corp Claimable', logo: '/kmtcs-certs/hrd-claimable.svg' },
  { name: 'MOF', logo: '/kmtcs-certs/mof.svg' },
  { name: 'SME', logo: '/kmtcs-certs/sme.svg' },
  { name: 'SSM', logo: '/kmtcs-certs/ssm.svg' },
]

const spring = { type: 'spring' as const, stiffness: 380, damping: 28 }

const Hero = () => {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-blue-50 to-blue-100 py-28 text-center md:py-32">
      <BackgroundLines />
      <div className="container relative z-10 mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.05 }}
        >
          <h1 className="mb-6 text-5xl font-extrabold leading-tight tracking-tight text-gray-900 md:text-7xl">
            Welcome to <span className="text-blue-600">KM Training &amp; Consulting Services</span>
          </h1>
          <p className="mx-auto mt-8 max-w-3xl text-xl font-light leading-relaxed text-gray-700 md:text-2xl">
            Your trusted partner for Engineering, Management, and IT training. We are an accredited provider registered with SSM, MOF, and HRDCorp.
          </p>
        </motion.div>

        <motion.div
          className="mt-14"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.15 }}
        >
          <Button
            asChild
            size="lg"
            className="rounded-xl px-10 py-6 text-lg shadow-xl transition-all duration-300 hover:shadow-2xl md:text-xl"
          >
            <Link href="/services">Explore Our Services</Link>
          </Button>
        </motion.div>

        <motion.div
          className="mt-14"
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ ...spring, delay: 0.28 }}
        >
          <h3 className="mb-4 text-sm font-bold uppercase tracking-wider text-gray-500">
            Our Certifications
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-6 md:gap-8">
            {certifications.map((cert) => (
              <div
                key={cert.name}
                className="relative h-14 w-28 grayscale transition-all duration-300 hover:grayscale-0 md:h-16 md:w-32"
                title={cert.name}
              >
                <Image
                  src={cert.logo}
                  alt={cert.name}
                  fill
                  className="object-contain"
                />
              </div>
            ))}
          </div>
        </motion.div>
      </div>
    </section>
  )
}

export default Hero
