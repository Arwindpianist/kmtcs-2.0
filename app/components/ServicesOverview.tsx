'use client'

import { motion } from 'framer-motion'
import Link from 'next/link'
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from '@/app/components/ui/card'
import { Badge } from '@/app/components/ui/badge'
import { Button } from '@/app/components/ui/button'
import { useReferralVisitor } from '@/app/hooks/useReferralVisitor'

interface ServiceItem {
  id: string
  title: string
  description: string
  price: number | null
  duration?: string
  category: string
  serviceType: 'technical-training' | 'non-technical-training' | 'consulting'
}

export default function ServicesOverview({ services }: { services: ServiceItem[] }) {
  const showDuration = useReferralVisitor()

  const getServiceUrl = (service: ServiceItem) => {
    switch (service.serviceType) {
      case 'technical-training':
        return `/services/technical-trainings/${service.id}`
      case 'non-technical-training':
        return `/services/non-technical-trainings/${service.id}`
      case 'consulting':
        return `/services/consulting/${service.id}`
      default:
        return '#'
    }
  }

  const getCategoryColor = (category: string) => {
    switch (category.toLowerCase()) {
      case 'technical training':
        return 'bg-blue-100 text-blue-800'
      case 'non-technical training':
        return 'bg-emerald-100 text-emerald-800'
      case 'consulting':
        return 'bg-amber-100 text-amber-800'
      default:
        return 'bg-slate-100 text-slate-800'
    }
  }

  return (
    <section className="bg-background-secondary py-16 md:py-20">
      <div className="container mx-auto px-4">
        <motion.div
          className="mb-12 text-center md:mb-14"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.4 }}
          transition={{ duration: 0.45 }}
        >
          <h2 className="mb-3 text-3xl font-bold tracking-tight text-foreground md:text-4xl">
            Featured services
          </h2>
          <p className="mx-auto max-w-2xl text-base text-muted-foreground md:text-lg">
            A selection of active training and consulting programmes for your team.
          </p>
        </motion.div>

        <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {services.map((service, index) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: Math.min(index * 0.06, 0.3) }}
            >
              <Link href={getServiceUrl(service)} className="block h-full">
                <Card className="group flex h-full flex-col border-border/70">
                  <CardHeader className="pb-3">
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Badge variant="secondary" className={getCategoryColor(service.category)}>
                        {service.category}
                      </Badge>
                      {service.price ? (
                        <span className="text-sm font-semibold text-primary">
                          RM {service.price.toFixed(2)}
                        </span>
                      ) : null}
                    </div>
                    <CardTitle className="mb-2 text-lg leading-snug transition-colors group-hover:text-primary md:text-xl">
                      {service.title}
                    </CardTitle>
                    <CardDescription className="line-clamp-3">
                      {service.description}
                    </CardDescription>
                  </CardHeader>
                  <CardFooter className="mt-auto flex items-center justify-between pt-0">
                    {showDuration && service.duration ? (
                      <span className="text-sm text-muted-foreground">{service.duration}</span>
                    ) : (
                      <span />
                    )}
                    <span className="text-sm font-semibold text-primary transition-colors group-hover:text-primary/80">
                      Learn more →
                    </span>
                  </CardFooter>
                </Card>
              </Link>
            </motion.div>
          ))}
        </div>

        <motion.div
          className="mt-10 text-center"
          initial={{ opacity: 0, y: 12 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Button asChild size="lg" className="rounded-xl">
            <Link href="/services">View all services</Link>
          </Button>
        </motion.div>
      </div>
    </section>
  )
}
