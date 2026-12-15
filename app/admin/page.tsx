'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { logger } from '@/app/lib/logger';
import {
  AcademicCapIcon,
  ArrowPathIcon,
  BookOpenIcon,
  BriefcaseIcon,
  CalendarDaysIcon,
  ChevronDownIcon,
  CreditCardIcon,
  DocumentArrowUpIcon,
  EnvelopeIcon,
  NewspaperIcon,
  UserPlusIcon,
  UsersIcon,
} from '@heroicons/react/24/outline';
import {
  AdminBadge,
  AdminCallout,
  AdminHoverLink,
  AdminMetricCard,
  AdminPageHeader,
  AdminPageShell,
  AdminPanel,
  AdminPrimaryButton,
  AdminSecondaryButton,
  AdminStagger,
  AdminStaggerItem,
  AdminWrapText,
} from '@/app/components/admin/AdminUI';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from '@/app/components/ui/dropdown-menu';
import { AdminDashboardSkeleton } from '@/app/components/skeletons/PageSkeletons';

interface UpcomingEvent {
  id: string;
  title: string;
  start_time: string;
  end_time: string;
  location: string | null;
  status: boolean;
}

interface RecentContact {
  id: string;
  name: string;
  email: string;
  company: string | null;
  status: string;
  created_at: string;
  submission_type: string | null;
}

interface DashboardStats {
  technicalTrainings: number;
  technicalTrainingsActive: number;
  nonTechnicalTrainings: number;
  nonTechnicalTrainingsActive: number;
  consultingServices: number;
  consultingServicesActive: number;
  contacts: number;
  contactsNew: number;
  calendarEvents: number;
  calendarEventsActive: number;
  calendarEventsUpcoming: number;
  upcomingEvents: UpcomingEvent[];
  recentContacts: RecentContact[];
  referralPartners: number;
  referralPartnersPending: number;
  paymentLinks: number;
  paymentLinksActive: number;
  consultants: number;
  consultantsActive: number;
  newsPosts: number;
  newsPublished: number;
  missingBrochures: number;
  missingBrochuresTechnical: number;
  missingBrochuresNonTechnical: number;
}

const emptyStats: DashboardStats = {
  technicalTrainings: 0,
  technicalTrainingsActive: 0,
  nonTechnicalTrainings: 0,
  nonTechnicalTrainingsActive: 0,
  consultingServices: 0,
  consultingServicesActive: 0,
  contacts: 0,
  contactsNew: 0,
  calendarEvents: 0,
  calendarEventsActive: 0,
  calendarEventsUpcoming: 0,
  upcomingEvents: [],
  recentContacts: [],
  referralPartners: 0,
  referralPartnersPending: 0,
  paymentLinks: 0,
  paymentLinksActive: 0,
  consultants: 0,
  consultantsActive: 0,
  newsPosts: 0,
  newsPublished: 0,
  missingBrochures: 0,
  missingBrochuresTechnical: 0,
  missingBrochuresNonTechnical: 0,
};

const quickActionTones = {
  indigo: {
    card: 'border-indigo-200/80 bg-indigo-50/70 text-indigo-900 hover:border-indigo-300 hover:bg-indigo-100/80',
    icon: 'bg-indigo-600 text-white',
  },
  sky: {
    card: 'border-sky-200/80 bg-sky-50/70 text-sky-900 hover:border-sky-300 hover:bg-sky-100/80',
    icon: 'bg-sky-600 text-white',
  },
  emerald: {
    card: 'border-emerald-200/80 bg-emerald-50/70 text-emerald-900 hover:border-emerald-300 hover:bg-emerald-100/80',
    icon: 'bg-emerald-600 text-white',
  },
  amber: {
    card: 'border-amber-200/80 bg-amber-50/70 text-amber-900 hover:border-amber-300 hover:bg-amber-100/80',
    icon: 'bg-amber-600 text-white',
  },
  rose: {
    card: 'border-rose-200/80 bg-rose-50/70 text-rose-900 hover:border-rose-300 hover:bg-rose-100/80',
    icon: 'bg-rose-600 text-white',
  },
  violet: {
    card: 'border-violet-200/80 bg-violet-50/70 text-violet-900 hover:border-violet-300 hover:bg-violet-100/80',
    icon: 'bg-violet-600 text-white',
  },
  orange: {
    card: 'border-orange-200/80 bg-orange-50/70 text-orange-900 hover:border-orange-300 hover:bg-orange-100/80',
    icon: 'bg-orange-600 text-white',
  },
  teal: {
    card: 'border-teal-200/80 bg-teal-50/70 text-teal-900 hover:border-teal-300 hover:bg-teal-100/80',
    icon: 'bg-teal-600 text-white',
  },
  fuchsia: {
    card: 'border-fuchsia-200/80 bg-fuchsia-50/70 text-fuchsia-900 hover:border-fuchsia-300 hover:bg-fuchsia-100/80',
    icon: 'bg-fuchsia-600 text-white',
  },
  slate: {
    card: 'border-slate-200/80 bg-slate-50/70 text-slate-800 hover:border-slate-300 hover:bg-slate-100/80',
    icon: 'bg-slate-700 text-white',
  },
} as const;

type QuickActionTone = keyof typeof quickActionTones;

const quickActions: Array<{
  href: string;
  label: string;
  shortLabel: string;
  icon: typeof AcademicCapIcon;
  tone: QuickActionTone;
}> = [
  {
    href: '/admin/technical-trainings',
    label: 'Add technical training',
    shortLabel: 'Technical',
    icon: AcademicCapIcon,
    tone: 'indigo',
  },
  {
    href: '/admin/non-technical-trainings',
    label: 'Add non-technical training',
    shortLabel: 'Non-tech',
    icon: BookOpenIcon,
    tone: 'sky',
  },
  {
    href: '/admin/calendar',
    label: 'Schedule event',
    shortLabel: 'Calendar',
    icon: CalendarDaysIcon,
    tone: 'emerald',
  },
  {
    href: '/admin/brochure-reconciliation?tab=tools',
    label: 'Upload brochures',
    shortLabel: 'Brochures',
    icon: DocumentArrowUpIcon,
    tone: 'amber',
  },
  {
    href: '/admin/payment-links',
    label: 'Create payment link',
    shortLabel: 'Payment',
    icon: CreditCardIcon,
    tone: 'teal',
  },
  {
    href: '/admin/contacts',
    label: 'Review contacts',
    shortLabel: 'Contacts',
    icon: EnvelopeIcon,
    tone: 'rose',
  },
  {
    href: '/admin/referrals',
    label: 'Review referrals',
    shortLabel: 'Referrals',
    icon: UsersIcon,
    tone: 'violet',
  },
  {
    href: '/admin/news',
    label: 'Publish news',
    shortLabel: 'News',
    icon: NewspaperIcon,
    tone: 'orange',
  },
  {
    href: '/admin/services',
    label: 'Add service',
    shortLabel: 'Services',
    icon: BriefcaseIcon,
    tone: 'fuchsia',
  },
  {
    href: '/admin/consultants',
    label: 'Add consultant',
    shortLabel: 'Consultants',
    icon: UserPlusIcon,
    tone: 'slate',
  },
];

function formatDateTime(value: string) {
  return new Date(value).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function contactStatusTone(status: string): 'emerald' | 'amber' | 'sky' | 'slate' {
  if (status === 'new') return 'emerald';
  if (status === 'in_progress') return 'amber';
  if (status === 'completed') return 'sky';
  return 'slate';
}

export default function AdminDashboard() {
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadDashboard = async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);

      const response = await fetch('/api/admin/dashboard-stats');
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || 'Failed to load dashboard stats');

      setStats({
        ...emptyStats,
        ...(payload.data as Partial<DashboardStats>),
        upcomingEvents: payload.data?.upcomingEvents || [],
        recentContacts: payload.data?.recentContacts || [],
      });
    } catch (error) {
      logger.error('Error loading dashboard stats:', error);
      setStats(emptyStats);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) return <AdminDashboardSkeleton />;

  const totalTrainings = stats.technicalTrainings + stats.nonTechnicalTrainings;
  const activeTrainings = stats.technicalTrainingsActive + stats.nonTechnicalTrainingsActive;
  const attentionItems = [
    stats.contactsNew > 0
      ? { label: `${stats.contactsNew} new contacts`, href: '/admin/contacts' }
      : null,
    stats.missingBrochures > 0
      ? {
          label: `${stats.missingBrochures} missing brochures`,
          href: '/admin/brochure-reconciliation?tab=alerts',
        }
      : null,
    stats.referralPartnersPending > 0
      ? {
          label: `${stats.referralPartnersPending} pending referrals`,
          href: '/admin/referrals',
        }
      : null,
  ].filter(Boolean) as Array<{ label: string; href: string }>;

  const primaryMetrics = [
    {
      href: '/admin/brochure-reconciliation?tab=alerts',
      label: 'No brochure',
      value: stats.missingBrochures,
      hint: `${stats.missingBrochuresTechnical} tech · ${stats.missingBrochuresNonTechnical} non-tech`,
      tone: (stats.missingBrochures > 0 ? 'rose' : 'slate') as 'rose' | 'slate',
    },
    {
      href: '/admin/contacts',
      label: 'Contacts',
      value: stats.contacts,
      hint: stats.contactsNew > 0 ? `${stats.contactsNew} new` : 'all reviewed',
      tone: (stats.contactsNew > 0 ? 'rose' : 'slate') as 'rose' | 'slate',
    },
    {
      href: '/admin/calendar',
      label: 'Upcoming',
      value: stats.calendarEventsUpcoming,
      hint: `${stats.calendarEvents} events`,
      tone: 'emerald' as const,
    },
    {
      href: '/admin/technical-trainings',
      label: 'Trainings',
      value: totalTrainings,
      hint: `${activeTrainings} active`,
      tone: 'indigo' as const,
    },
  ];

  const moreMetrics = [
    {
      href: '/admin/technical-trainings',
      label: 'Technical',
      value: stats.technicalTrainings,
      hint: `${stats.technicalTrainingsActive} active`,
    },
    {
      href: '/admin/non-technical-trainings',
      label: 'Non-technical',
      value: stats.nonTechnicalTrainings,
      hint: `${stats.nonTechnicalTrainingsActive} active`,
    },
    {
      href: '/admin/payment-links',
      label: 'Payments',
      value: stats.paymentLinks,
      hint: `${stats.paymentLinksActive} active`,
    },
    {
      href: '/admin/referrals',
      label: 'Partners',
      value: stats.referralPartners,
      hint:
        stats.referralPartnersPending > 0
          ? `${stats.referralPartnersPending} pending`
          : 'none pending',
    },
    {
      href: '/admin/services',
      label: 'Services',
      value: stats.consultingServices,
      hint: `${stats.consultingServicesActive} active`,
    },
    {
      href: '/admin/consultants',
      label: 'Consultants',
      value: stats.consultants,
      hint: `${stats.consultantsActive} active`,
    },
    {
      href: '/admin/news',
      label: 'News',
      value: stats.newsPosts,
      hint: `${stats.newsPublished} published`,
    },
  ];

  const catalogRows = [
    {
      label: 'Technical trainings',
      total: stats.technicalTrainings,
      active: stats.technicalTrainingsActive,
      href: '/admin/technical-trainings',
    },
    {
      label: 'Non-technical trainings',
      total: stats.nonTechnicalTrainings,
      active: stats.nonTechnicalTrainingsActive,
      href: '/admin/non-technical-trainings',
    },
    {
      label: 'Consulting services',
      total: stats.consultingServices,
      active: stats.consultingServicesActive,
      href: '/admin/services',
    },
    {
      label: 'Consultants',
      total: stats.consultants,
      active: stats.consultantsActive,
      href: '/admin/consultants',
    },
    {
      label: 'News',
      total: stats.newsPosts,
      active: stats.newsPublished,
      href: '/admin/news',
    },
    {
      label: 'Calendar events',
      total: stats.calendarEvents,
      active: stats.calendarEventsActive,
      href: '/admin/calendar',
    },
  ];

  return (
    <AdminPageShell>
      <AdminPageHeader
        title="Dashboard"
        actions={
          <span className="hidden lg:contents">
            <AdminSecondaryButton onClick={() => loadDashboard(true)} disabled={refreshing}>
              <ArrowPathIcon className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </AdminSecondaryButton>
          </span>
        }
      />

      {/* Mobile: quick actions first, icon-forward */}
      <div className="mb-4 lg:hidden">
        <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {quickActions.map((action) => {
            const Icon = action.icon;
            const tone = quickActionTones[action.tone];
            return (
              <Link
                key={`mobile-${action.href}`}
                href={action.href}
                title={action.label}
                className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5 rounded-2xl px-1 py-1.5 active:scale-[0.97]"
              >
                <span
                  className={`flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm ${tone.icon}`}
                >
                  <Icon className="h-6 w-6" />
                </span>
                <span className="w-full truncate text-center text-[11px] font-medium leading-tight text-slate-600">
                  {action.shortLabel}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {attentionItems.length > 0 ? (
        <AdminCallout tone="amber">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <span className="font-medium">Needs attention</span>
            {attentionItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md text-sm font-medium text-amber-900 underline decoration-amber-300/80 underline-offset-2 transition-colors hover:text-amber-700 hover:decoration-amber-500"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </AdminCallout>
      ) : null}

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-stretch">
        <AdminStagger className="grid flex-1 grid-cols-2 gap-3 md:grid-cols-4" delay={0.05}>
          {primaryMetrics.map((card) => (
            <AdminStaggerItem key={card.href + card.label}>
              <AdminHoverLink href={card.href}>
                <AdminMetricCard
                  label={card.label}
                  value={card.value}
                  hint={card.hint}
                  tone={card.tone}
                />
              </AdminHoverLink>
            </AdminStaggerItem>
          ))}
        </AdminStagger>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="inline-flex min-h-[5.5rem] shrink-0 items-center justify-center gap-2 rounded-2xl border border-slate-200/80 bg-white/90 px-4 py-3 text-sm font-medium text-slate-700 shadow-sm shadow-slate-900/[0.03] backdrop-blur-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50 hover:shadow-md active:scale-[0.98] lg:w-36"
            >
              More
              <ChevronDownIcon className="size-4 text-slate-500" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-80">
            <DropdownMenuLabel>More metrics</DropdownMenuLabel>
            {moreMetrics.map((item) => (
              <DropdownMenuItem key={item.href + item.label} asChild>
                <Link
                  href={item.href}
                  className="flex cursor-pointer items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{item.label}</p>
                    <p className="text-xs text-slate-500">{item.hint}</p>
                  </div>
                  <span className="shrink-0 text-lg font-semibold tabular-nums text-slate-900">
                    {item.value}
                  </span>
                </Link>
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mb-6 grid grid-cols-1 items-stretch gap-6 xl:grid-cols-3">
        <AdminPanel
          className="mb-0 h-full min-h-[22rem]"
          title="Catalog snapshot"
          footer={
            <span className="w-full text-left text-xs text-slate-500">
              {activeTrainings}/{totalTrainings} trainings active · {stats.consultantsActive}/
              {stats.consultants} consultants · {stats.newsPublished}/{stats.newsPosts} news live
            </span>
          }
        >
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="pb-2 pr-3 font-medium">Area</th>
                  <th className="pb-2 pr-3 font-medium">Total</th>
                  <th className="pb-2 pr-3 font-medium">Active</th>
                  <th className="pb-2 font-medium">Inactive</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {catalogRows.map((row) => (
                  <tr
                    key={row.label}
                    className="transition-colors duration-200 hover:bg-indigo-50/50"
                  >
                    <td className="py-2.5 pr-3">
                      <Link
                        href={row.href}
                        className="font-medium text-slate-900 transition-colors hover:text-indigo-700"
                      >
                        {row.label}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-700">{row.total}</td>
                    <td className="py-2.5 pr-3 text-emerald-700">{row.active}</td>
                    <td className="py-2.5 text-slate-500">{Math.max(0, row.total - row.active)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminPanel>

        <AdminPanel
          className="mb-0 h-full min-h-[22rem]"
          title="Upcoming events"
          footer={
            <Link
              href="/admin/calendar"
              className="text-sm font-medium text-indigo-600 transition-colors hover:text-indigo-700"
            >
              Open calendar
            </Link>
          }
        >
          {stats.upcomingEvents.length === 0 ? (
            <p className="text-sm text-slate-500">No upcoming events.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.upcomingEvents.map((event) => (
                <motion.li
                  key={event.id}
                  whileHover={{ x: 3 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className="-mx-2 rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-slate-50"
                >
                  <AdminWrapText className="font-medium text-slate-900">{event.title}</AdminWrapText>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {formatDateTime(event.start_time)}
                    {event.location ? ` · ${event.location}` : ''}
                  </p>
                </motion.li>
              ))}
            </ul>
          )}
        </AdminPanel>

        <AdminPanel
          className="mb-0 h-full min-h-[22rem]"
          title="Recent contacts"
          footer={
            <Link
              href="/admin/contacts"
              className="text-sm font-medium text-indigo-600 transition-colors hover:text-indigo-700"
            >
              View all contacts
            </Link>
          }
        >
          {stats.recentContacts.length === 0 ? (
            <p className="text-sm text-slate-500">No contact submissions yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {stats.recentContacts.map((contact) => (
                <motion.li
                  key={contact.id}
                  whileHover={{ x: 3 }}
                  transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                  className="-mx-2 flex items-start justify-between gap-3 rounded-xl px-2 py-2.5 transition-colors duration-200 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate font-medium text-slate-900">{contact.name}</p>
                    <p className="truncate text-xs text-slate-500">
                      {contact.email}
                      {contact.company ? ` · ${contact.company}` : ''}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-400">{formatDate(contact.created_at)}</p>
                  </div>
                  <AdminBadge tone={contactStatusTone(contact.status)}>{contact.status}</AdminBadge>
                </motion.li>
              ))}
            </ul>
          )}
        </AdminPanel>
      </div>

      <div className="hidden lg:block">
        <AdminPanel title="Quick actions">
          <AdminStagger className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
            {quickActions.map((action) => {
              const Icon = action.icon;
              const tone = quickActionTones[action.tone];
              return (
                <AdminStaggerItem key={action.href + action.label}>
                  <motion.div whileHover={{ y: -2, scale: 1.01 }} whileTap={{ scale: 0.98 }}>
                    <Link
                      href={action.href}
                      className={`inline-flex w-full items-center gap-2.5 rounded-xl border px-3 py-2.5 text-sm font-medium shadow-sm backdrop-blur-sm transition-all duration-200 hover:shadow-md ${tone.card}`}
                    >
                      <span
                        className={`flex size-7 items-center justify-center rounded-lg shadow-sm ${tone.icon}`}
                      >
                        <Icon className="size-4" />
                      </span>
                      {action.label}
                    </Link>
                  </motion.div>
                </AdminStaggerItem>
              );
            })}
          </AdminStagger>

          {stats.missingBrochures > 0 ? (
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200/80 bg-amber-50/90 px-3 py-2.5 shadow-sm backdrop-blur-sm"
            >
              <p className="text-sm text-amber-900">
                {stats.missingBrochures} trainings still need brochure PDFs.
              </p>
              <AdminPrimaryButton href="/admin/brochure-reconciliation?tab=alerts">
                Resolve alerts
              </AdminPrimaryButton>
            </motion.div>
          ) : null}
        </AdminPanel>
      </div>
    </AdminPageShell>
  );
}
