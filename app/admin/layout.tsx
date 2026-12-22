'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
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
  CpuChipIcon,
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
    items: [
      { href: '/admin/users', label: 'Users', icon: UsersIcon },
      { href: '/admin/bots', label: 'Bots', icon: CpuChipIcon },
    ],
  },
];

function isNavItemActive(pathname: string | null, item: NavItem) {
  if (!pathname) return false;
  if (item.match === 'exact') return pathname === item.href;
  return pathname === item.href || pathname.startsWith(`${item.href}/`);
}

function getActiveNavLabel(pathname: string | null) {
  if (!pathname) return 'Admin';
  for (const group of ADMIN_NAV_GROUPS) {
    for (const item of group.items) {
      if (isNavItemActive(pathname, item)) return item.label;
    }
  }
  return 'Admin';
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
  const [canManageSystem, setCanManageSystem] = useState(false);
  const brochureToastShownRef = useRef(false);
  const mobileTitle = useMemo(() => getActiveNavLabel(pathname), [pathname]);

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
        setCanManageSystem(!session.user.isBot && session.user.role === 'admin');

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

          if (
            (pathname === '/admin/users' || pathname?.startsWith('/admin/users/') || pathname === '/admin/bots' || pathname?.startsWith('/admin/bots/')) &&
            (session.user.isBot || session.user.role !== 'admin')
          ) {
            router.replace('/admin');
            return;
          }

          setIsAuthorized(true);
        } catch (adminCheckError) {
          logger.error('AdminLayout: Admin check failed:', adminCheckError);
          if (session.user.isBot) {
            await AdminAuthService.signOut();
            if (!cancelled) {
              setIsAuthorized(false);
              setCurrentAdmin(null);
              router.push('/login');
            }
            return;
          }
          // Allow access with an existing human session so the shell does not flicker away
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
  }, [pathname, router]);

  useEffect(() => {
    if (!isAuthorized) return;
    const restricted =
      pathname === '/admin/users' ||
      pathname?.startsWith('/admin/users/') ||
      pathname === '/admin/bots' ||
      pathname?.startsWith('/admin/bots/');
    if (restricted && !canManageSystem) {
      router.replace('/admin');
    }
  }, [canManageSystem, isAuthorized, pathname, router]);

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

  // Close drawer on route change
  useEffect(() => {
    setSidebarOpen(false);
  }, [pathname]);

  // Body scroll lock + Escape while mobile drawer is open
  useEffect(() => {
    if (!sidebarOpen) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setSidebarOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [sidebarOpen]);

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
    <div className="min-h-screen bg-[#F2F2F7] lg:bg-gray-50">
      {sidebarOpen ? (
        <div
          className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[2px] transition-opacity lg:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden
        />
      ) : null}

      <aside
        className={`fixed inset-y-0 right-0 z-50 flex w-[min(18rem,86vw)] flex-col border-l border-black/[0.06] bg-white/95 shadow-xl shadow-slate-900/10 backdrop-blur-xl transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] lg:left-0 lg:right-auto lg:w-56 lg:border-l-0 lg:border-r lg:bg-white lg:shadow-sm lg:backdrop-blur-none ${
          sidebarOpen ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-black/[0.06] px-4 pb-3 pt-[max(0.75rem,env(safe-area-inset-top))] lg:px-3 lg:pt-3">
          <Link href="/admin" className="flex min-w-0 items-center" onClick={() => setSidebarOpen(false)}>
            <Image
              src="/KMTCS-NEW-LOGO.svg"
              alt="KMTCS Admin"
              width={120}
              height={40}
              className="h-7 w-auto"
            />
            <span className="ml-2 hidden truncate text-sm font-semibold text-gray-900 lg:inline">
              Admin
            </span>
          </Link>
          <button
            type="button"
            className="flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-900 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <span className="sr-only">Close sidebar</span>
            <XMarkIcon className="h-5 w-5" />
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-3 lg:p-3">
          <div className="space-y-6 max-lg:space-y-1 lg:space-y-5">
            {ADMIN_NAV_GROUPS.map((group) => {
              const items = group.items.filter((item) => {
                if (item.href === '/admin/users' || item.href === '/admin/bots') {
                  return canManageSystem;
                }
                return true;
              });
              if (items.length === 0) return null;
              return (
              <div key={group.label}>
                <p className="mb-1.5 hidden px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 lg:mb-1 lg:block">
                  {group.label}
                </p>
                <ul className="space-y-0.5">
                  {items.map((item) => {
                    const active = isNavItemActive(pathname, item);
                    const Icon = item.icon;
                    return (
                      <li key={item.href}>
                        <Link
                          href={item.href}
                          onClick={() => setSidebarOpen(false)}
                          className={`flex min-h-[48px] items-center rounded-xl px-3 py-2.5 text-[16px] transition-colors lg:min-h-0 lg:rounded-lg lg:px-2.5 lg:py-2 lg:text-sm ${
                            active
                              ? 'bg-indigo-50 font-semibold text-indigo-700 lg:bg-indigo-50 lg:font-medium'
                              : 'text-gray-800 hover:bg-black/[0.04] lg:text-gray-700 lg:hover:bg-gray-100 lg:hover:text-gray-900'
                          }`}
                        >
                          <Icon
                            className={`mr-3 h-5 w-5 shrink-0 lg:mr-2.5 lg:h-4 lg:w-4 ${
                              active ? 'text-indigo-600' : 'text-gray-400 lg:text-gray-500'
                            }`}
                          />
                          {item.label}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
              );
            })}
          </div>
        </nav>

        <div className="shrink-0 border-t border-black/[0.06] bg-white/80 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm lg:bg-white lg:pb-3 lg:backdrop-blur-none">
          {currentAdmin ? (
            <div className="mb-2 min-w-0 px-1">
              <p className="truncate text-sm font-medium text-gray-900">
                {currentAdmin.name || currentAdmin.email}
              </p>
              <p className="mt-0.5 hidden truncate text-xs text-gray-500 lg:block">
                {currentAdmin.email}
              </p>
            </div>
          ) : null}
          <button
            type="button"
            onClick={handleSignOut}
            className="flex min-h-[44px] w-full items-center justify-center rounded-xl border border-slate-200/80 bg-white px-2.5 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900 lg:min-h-0 lg:rounded-lg lg:text-gray-700"
          >
            <ArrowRightOnRectangleIcon className="mr-2 h-4 w-4" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-h-screen min-w-0 flex-col lg:pl-56">
        <header className="sticky top-0 z-30 flex items-center gap-2 border-b border-black/[0.04] bg-[#F2F2F7]/80 px-3 pb-2.5 pt-[max(0.5rem,env(safe-area-inset-top))] backdrop-blur-xl lg:hidden">
          <span className="min-w-0 flex-1 truncate text-[17px] font-semibold tracking-tight text-gray-900">
            {mobileTitle}
          </span>
          <button
            type="button"
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-indigo-600 hover:bg-white/70"
            onClick={() => setSidebarOpen(true)}
          >
            <span className="sr-only">Open sidebar</span>
            <Bars3Icon className="h-6 w-6" />
          </button>
        </header>

        <main className="min-w-0 flex-1">
          <div className="px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] lg:p-5">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
