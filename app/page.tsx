// app/page.tsx (Server Component)
import type { Metadata } from 'next'
import Hero from './components/Hero'
import ServicesOverview from './components/ServicesOverview'
import AboutPreview from './components/AboutPreview'
import ClientCarousel from './components/ClientCarousel'
import Testimonials from './components/Testimonials'
import TrainingCalendar from './components/TrainingCalendar'
import ContactCTA from './components/ContactCTA'
import { listCatalogRecords } from './lib/db/catalogRepository'
import { serverLogger } from './lib/logger'

export const metadata: Metadata = {
  title: 'KMTCS - Leading Training & Consulting Services in Malaysia',
  description: 'KMTCS is Malaysia\'s premier training and consulting services provider with over 30 years of experience. Accredited by SSM, HRDCorp, SMECorp, and Ministry of Finance (MoF). Expert training in engineering, management, and IT for corporate and government sectors.',
  keywords: [
    'training services Malaysia',
    'consulting services Malaysia',
    'corporate training',
    'engineering training',
    'management training',
    'IT training',
    'HRDCorp training provider',
    'SMECorp registered',
    'Ministry of Finance accredited',
    'professional development Malaysia',
    'business consulting Malaysia',
    'SA0571127-K',
    '30 years experience'
  ],
  openGraph: {
    title: 'KMTCS - Leading Training & Consulting Services in Malaysia',
    description: 'Premier training and consulting services provider in Malaysia with over 30 years of experience. Accredited by SSM, HRDCorp, SMECorp, and Ministry of Finance (MoF).',
    url: 'https://www.kmtcs.com.my',
    siteName: 'KMTCS',
    images: [
      {
        url: '/KMTCS-NEW-LOGO.svg',
        width: 1200,
        height: 630,
        alt: 'KMTCS - Training & Consulting Services',
      },
    ],
    locale: 'en_MY',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'KMTCS - Leading Training & Consulting Services in Malaysia',
    description: 'Premier training and consulting services provider in Malaysia with over 30 years of experience. Accredited by SSM, HRDCorp, SMECorp, and Ministry of Finance (MoF).',
    images: ['/KMTCS-NEW-LOGO.svg'],
  },
  alternates: {
    canonical: 'https://www.kmtcs.com.my',
  },
  other: {
    'geo.region': 'MY',
    'geo.placename': 'Malaysia',
    'geo.position': '3.1390;101.6869',
    'ICBM': '3.1390, 101.6869',
  },
}

// Keep the homepage dynamic so proxy can attach Vary: Accept for Markdown negotiation.
export const dynamic = 'force-dynamic'

// Re-export the ServiceItem type for clarity, or define it in a shared types file
export interface ServiceItem {
  id: string
  title: string
  description: string
  price: number | null
  duration?: string
  category: string
  serviceType: 'technical-training' | 'non-technical-training' | 'consulting'
}

async function fetchServices() {
  try {
    serverLogger.log('Fetching services for home page...');

    // Read catalog directly during SSG/SSR — avoid HTTP self-fetch (hangs at build when no server listens).
    const [technical, nonTechnical, consulting] = await Promise.all([
      listCatalogRecords('technical_trainings', 'true', '3', { locality: 'local' }),
      listCatalogRecords('non_technical_trainings', 'true', '3', { locality: 'local' }),
      listCatalogRecords('consulting_services', 'true', '3'),
    ]);

    if (technical.error) serverLogger.error('Technical trainings error:', technical.error);
    if (nonTechnical.error) serverLogger.error('Non-technical trainings error:', nonTechnical.error);
    if (consulting.error) serverLogger.error('Consulting services error:', consulting.error);

    const allServices: ServiceItem[] = [
      ...((technical.data || []) as Record<string, unknown>[]).map((item) => ({
        id: String(item.id),
        title: String(item.title || ''),
        description: String(item.description || ''),
        price: item.price == null ? null : Number(item.price),
        duration: item.duration ? String(item.duration) : '',
        category: 'Technical Training',
        serviceType: 'technical-training' as const,
      })),
      ...((nonTechnical.data || []) as Record<string, unknown>[]).map((item) => ({
        id: String(item.id),
        title: String(item.title || ''),
        description: String(item.description || ''),
        price: item.price == null ? null : Number(item.price),
        duration: item.duration ? String(item.duration) : '',
        category: 'Non-Technical Training',
        serviceType: 'non-technical-training' as const,
      })),
      ...((consulting.data || []) as Record<string, unknown>[]).map((item) => ({
        id: String(item.id),
        title: String(item.title || ''),
        description: String(item.description || ''),
        price: item.price == null ? null : Number(item.price),
        duration: item.duration ? String(item.duration) : '',
        category: 'Consulting',
        serviceType: 'consulting' as const,
      })),
    ];

    serverLogger.log('Total services found:', allServices.length);
    return allServices;
  } catch (error) {
    serverLogger.error('Error fetching services:', error);
    return [];
  }
}

export default async function Home() {
  // Fetch services using API routes
  const allServices = await fetchServices();

  // Shuffle and select a subset to display
  const shuffledServices = allServices.sort(() => 0.5 - Math.random()).slice(0, 6)

  return (
    <main>
      <Hero />
      <ServicesOverview services={shuffledServices} />
      <AboutPreview />
      <ClientCarousel />
      <Testimonials />
      <TrainingCalendar />
      <ContactCTA />
    </main>
  )
}

