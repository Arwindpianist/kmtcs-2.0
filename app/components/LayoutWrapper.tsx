'use client';

import { usePathname } from 'next/navigation';
import Header from './Header';
import Footer from './Footer';

interface LayoutWrapperProps {
  children: React.ReactNode;
}

export default function LayoutWrapper({ children }: LayoutWrapperProps) {
  const pathname = usePathname();
  const isAdminPage = pathname.startsWith('/admin');
  const isLoginPage = pathname === '/login' || pathname.startsWith('/login/');
  const hidePublicChrome = isAdminPage || isLoginPage;

  return (
    <>
      {!hidePublicChrome && <Header />}
      <main className={!hidePublicChrome ? 'flex-grow pt-28 md:pt-32' : 'flex-grow'}>
        {children}
      </main>
      {!hidePublicChrome && <Footer />}
    </>
  );
} 