'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { getSession } from 'next-auth/react';
import { toast } from 'sonner';
import { AdminAuthService } from '@/app/lib/adminAuth';
import { logger } from '@/app/lib/logger';
import {
  HomeIcon,
  AcademicCapIcon,
  UserGroupIcon,
  BriefcaseIcon,
  EnvelopeIcon,
  UsersIcon,
  CalendarDaysIcon,
  CreditCardIcon,
  DocumentTextIcon,
  NewspaperIcon,
  ArrowRightOnRectangleIcon,
  Bars3Icon,
  XMarkIcon,
} from '@heroicons/react/24/outline';
import type { ComponentType, ReactNode, SVGProps } from 'react';
import { AdminAuthSkeleton } from '@/app/components/skeletons/PageSkeletons';

const BROCHURE_ALERT_TOAST_KEY = 'kmtcs-admin-brochure-alert-toast';

type HeroIcon = ComponentType<SVGProps<SVGSVGElement>>;

type NavItem = {
  href: string;
  label: string;
  icon: HeroIcon;
  match?: 'exact' | 'prefix';
};

type NavGroup = {
  label: string;
  items: NavItem[];
};

const ADMIN_NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ href: '/admin', label: 'Dashboard', icon: HomeIcon, match: 'exact' }],
  },
  {
    label: 'Training',
    items: [
      { href: '/admin/technical-trainings', label: 'Technical', icon: AcademicCapIcon },
      { href: '/admin/non-technical-trainings', label: 'Non-technical', icon: AcademicCapIcon },
    ],
  },
  {
    label: 'Content',
    items: [
      { href: '/admin/calendar', label: 'Calendar', icon: CalendarDaysIcon },
      { href: '/admin/brochure-reconciliation', label: 'Brochures', icon: DocumentTextIcon },
      { href: '/admin/news', label: 'News', icon: NewspaperIcon },
    ],
  },
  {
    label: 'Payments',
    items: [{ href: '/admin/payment-links', label: 'Payment links', icon: CreditCardIcon }],
  },
  {
    label: 'Consulting',
    items: [
      { href: '/admin/services', label: 'Services', icon: BriefcaseIcon },
      { href: '/admin/consultants', label: 'Consultants', icon: UserGroupIcon },
    ],
  },
  {
    label: 'Leads',
    items: [
      { href: '/admin/referrals', label: 'Referrals', icon: UserGroupIcon },
      { href: '/admin/contacts', label: 'Contacts', icon: EnvelopeIcon },
    ],
  },
  {
    label: 'System',
    items: [{ href: '/admin/users', label: 'Users', icon: UsersIcon }],
  },
];

function isNavItemActive(pathname: string | null, item: NavItem) {
  if (!pathname) return false;
  if (item.match === 'exact') return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

interface AdminLayoutProps {
  children: ReactNode;
}

export default function AdminLayout({ children }: AdminLayoutProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [currentAdmin, setCurrentAdmin] = useState<{ email: string; name: string } | null>(null);
  const brochureToastShownRef = useRef(false);

  useEffect(() => {
    let cancelled = false;

    const checkAuth = async () => {
      try {
        const session = await getSession();
        if (cancelled) return;

        if (!session?.user) {
          setIsAuthorized(false);
          setCurrentAdmin(null);
          router.push('/login');
          return;
        }

        setCurrentAdmin({
          email: session.user.email || '',
          name: session.user.name || session.user.email || '',
        });

        try {
          const isAdmin = await Promise.race([
            AdminAuthService.isAdmin(),
            new Promise<boolean>((_, reject) =>
              setTimeout(() => reject(new Error('Admin check timeout')), 5000)
            ),
          ]);

          if (cancelled) return;

          if (!isAdmin) {
            await AdminAuthService.signOut();
            setIsAuthorized(false);
            setCurrentAdmin(null);
            router.push('/login');
            return;
          }

          try {
            const adminUser = await Promise.race([
              AdminAuthService.getCurrentAdmin(),
              new Promise<null>((_, reject) =>
                setTimeout(() => reject(new Error('Admin data timeout')), 3000)
              ),
            ]);

            if (
              !cancelled &&
              adminUser &&
              typeof adminUser === 'object' &&
              'full_name' in adminUser &&
              adminUser.full_name
            ) {
              setCurrentAdmin((prev) => ({
                email: prev?.email || session.user?.email || '',
                name: adminUser.full_name as string,
              }));
            }
          } catch {
            // Keep session name if profile lookup fails
          }

          setIsAuthorized(true);
        } catch (adminCheckError) {
          logger.error('AdminLayout: Admin check failed:', adminCheckError);
          // Allow access with an existing session so the shell does not flicker away
          if (!cancelled) setIsAuthorized(true);
        }
      } catch (error) {
        logger.error('AdminLayout: Auth check error:', error);
        if (!cancelled) {
          setIsAuthorized(false);
          setCurrentAdmin(null);
          router.push('/login');
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    };

    checkAuth();

    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!isAuthorized || isLoading || brochureToastShownRef.current) return;

    try {
      if (sessionStorage.getItem(BROCHURE_ALERT_TOAST_KEY) === '1') {
        brochureToastShownRef.current = true;
        return;
      }
    } catch {
      // continue
    }

    let cancelled = false;

    const showBrochureAlertToast = async () => {
      try {
        const response = await fetch('/api/admin/brochure-alerts');
        const payload = await response.json();
        if (!response.ok || cancelled) return;

        brochureToastShownRef.current = true;
        try {
          sessionStorage.setItem(BROCHURE_ALERT_TOAST_KEY, '1');
        } catch {
          // ignore
        }

        const total = Number(payload.data?.counts?.total || 0);
        if (total <= 0) return;

        toast.warning(
          `${total} training${total === 1 ? '' : 's'} ${total === 1 ? 'is' : 'are'} missing brochures`,
          {
            description: 'Head to brochure page',
            duration: 8000,
            action: {
              label: 'Open',
              onClick: () => router.push('/admin/brochure-reconciliation?tab=alerts'),
            },
          }
        );
      } catch (error) {
        logger.error('Admin brochure alert toast error:', error);
      }
    };

    showBrochureAlertToast();

    return () => {
      cancelled = true;
    };
  }, [isAuthorized, isLoading, router]);

  const handleSignOut = async () => {
    try {
      await AdminAuthService.signOut();
      try {
        sessionStorage.removeItem(BROCHURE_ALERT_TOAST_KEY);
      } catch {
        // ignore
      }
      setIsAuthorized(false);
      setCurrentAdmin(null);
      router.push('/login');
    } catch (error) {
      logger.error('Sign out error:', error);
    }
  };

  if (isLoading) {
    return <AdminAuthSkeleton />;
  }

  if (!isAuthorized) {
    return null; // Will redirect to login
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-gray-600/75 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-56 flex-col border-r border-gray-200 bg-white shadow-sm transition-transform duration-300 ease-in-out ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gray-200 px-3 py-3">
          <Link href="/admin" className="flex min-w-0 items-center" onClick={() => setSidebarOpen(false)}>
            <Image
              src="/KMTCS-NEW-LOGO.svg"
              alt="KMTCS Admin"
              width={120}
              height={40}
              className="h-7 w-auto"
            />
            <span className="ml-2 truncate text-sm font-semibold text-gray-900">Admin</span>
          </Link>
          <button
            type="button"
            className="rounded-md p-1.5 text-gray-600 hover:bg-gray-100 hover:text-gray-900 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sr-only">Close sidebar</span>
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto p-2.5 lg:p-3">
          <div className="space-y-4">
            {ADMIN_NAV_GROUPS.map((group) => (
              <div key={group.label}>
                <p className="mb-1 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {group.items.map((item) => {
                    const active = isNavItemActive(pathname, item);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex items-center rounded-lg px-2.5 py-2 text-sm transition-colors ${
                            active
                              ? 'bg-indigo-50 font-medium text-indigo-700'
                              : 'text-gray-700 hover:bg-gray-100 hover:text-gray-900'
                          }`}
                        >
                          <Icon
                            className={`mr-2.5 h-4 w-4 shrink-0 ${
                              active ? 'text-indigo-600' : 'text-gray-500'
                            }`}
                          />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        </nav>

        <div className="shrink-0 border-t border-gray-200 bg-white p-3">
          {currentAdmin ? (
            <div className="mb-2 min-w-0 px-1">
              <p className="truncate text-sm font-medium text-gray-900">
                {currentAdmin.name || currentAdmin.email}
              </p>
              <p className="truncate text-xs text-gray-500">{currentAdmin.email}</p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center justify-center rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-50 hover:text-gray-900"
          >
            <ArrowRightOnRectangleIcon className="mr-2 h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-56">
        <header className="flex items-center gap-2 border-b border-gray-200 bg-white px-3 py-2.5 lg:hidden">
          <button
            type="button"
            className="rounded-md p-2 text-gray-600 hover:bg-gray-100 hover:text-gray-900"
            onClick={() => setSidebarOpen(true)}
          >
            <span className="sr-only">Open sidebar</span>
            <Bars3Icon className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold text-gray-900">Admin Panel</span>
        </header>

        <main className="min-w-0 flex-1">
          <div className="p-3 lg:p-5">{children}</div>
        </main>
      </div>
    </div>
  );
} 