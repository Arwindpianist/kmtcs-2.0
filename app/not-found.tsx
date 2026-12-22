import type { Metadata } from 'next';
import NotFoundView from '@/app/components/NotFoundView';

export const metadata: Metadata = {
  title: 'Page not found',
  description:
    'The page you requested could not be found on KM Training & Consulting Services.',
  robots: {
    index: false,
    follow: true,
  },
  alternates: {
    canonical: null,
  },
};

export default function NotFound() {
  return <NotFoundView />;
}
