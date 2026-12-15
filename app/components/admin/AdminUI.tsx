'use client';

import { useEffect, type ReactNode } from 'react';
import { AnimatePresence, motion, type HTMLMotionProps } from 'framer-motion';
import { PencilSquareIcon, PlusIcon, TrashIcon, XMarkIcon } from '@heroicons/react/24/outline';

export const adminFieldClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition-shadow duration-200 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:shadow-md';

const springSoft = { type: 'spring' as const, stiffness: 420, damping: 28, mass: 0.7 };
const springSheet = { type: 'spring' as const, stiffness: 380, damping: 34, mass: 0.85 };
const fadeUp = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
};

export function AdminPageShell({ children }: { children: ReactNode }) {
  return <div className="w-full min-w-0">{children}</div>;
}

export function AdminPageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: ReactNode;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ ...springSoft, delay: 0.02 }}
    >
      <div
        className={`flex flex-col gap-3 lg:mb-6 lg:flex-row lg:items-start lg:justify-between lg:gap-4 ${
          description || eyebrow || actions ? 'mb-0 lg:mb-6' : 'mb-0'
        }`}
      >
        {/* Title/description live in the sticky header on mobile; desktop keeps full header */}
        <div className="hidden min-w-0 flex-1 lg:block">
          {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}
          <h1 className="break-words text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          {description ? (
            <p className="mt-1.5 max-w-4xl break-words text-base text-slate-600">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-nowrap items-center justify-end gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] max-lg:mb-3 sm:w-auto lg:mb-0 lg:w-auto">
            {actions}
          </div>
        ) : null}
      </div>
    </motion.div>
  );
}

export function AdminEyebrow({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex max-w-full items-center gap-2 rounded-full border border-indigo-200/80 bg-indigo-50/90 px-3 py-1 text-xs font-medium text-indigo-700 shadow-sm backdrop-blur-sm transition-all duration-200 hover:-translate-y-px hover:shadow-md">
      <span className="min-w-0 break-words">{children}</span>
    </div>
  );
}

const primaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white shadow-sm shadow-indigo-600/20 transition-all duration-200 ease-out hover:-translate-y-0.5 hover:bg-indigo-700 hover:shadow-md hover:shadow-indigo-600/25 active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60';

const secondaryBtnClass =
  'inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-white/90 px-4 py-2.5 text-sm font-medium text-slate-700 shadow-sm backdrop-blur-sm transition-all duration-200 ease-out hover:-translate-y-0.5 hover:border-slate-300 hover:bg-white hover:shadow-md active:translate-y-0 active:scale-[0.98] disabled:pointer-events-none disabled:opacity-60';

export function AdminPrimaryButton({
  children,
  onClick,
  type = 'button',
  disabled,
  href,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  href?: string;
  className?: string;
}) {
  const classes = `${primaryBtnClass} ${className}`;

  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes}>
      {children}
    </button>
  );
}

export function AdminSecondaryButton({
  children,
  onClick,
  type = 'button',
  disabled,
  href,
  className = '',
}: {
  children: ReactNode;
  onClick?: () => void;
  type?: 'button' | 'submit';
  disabled?: boolean;
  href?: string;
  className?: string;
}) {
  const classes = `${secondaryBtnClass} ${className}`;

  if (href) {
    return (
      <a href={href} className={classes}>
        {children}
      </a>
    );
  }

  return (
    <button type={type} onClick={onClick} disabled={disabled} className={classes}>
      {children}
    </button>
  );
}

export function AdminActionButton({
  children,
  onClick,
  tone = 'neutral',
  disabled,
  title,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: 'neutral' | 'primary' | 'success' | 'danger';
  disabled?: boolean;
  title?: string;
}) {
  const tones = {
    neutral:
      'border-slate-200 bg-white text-slate-800 shadow-sm hover:border-slate-300 hover:bg-slate-50 hover:shadow-md',
    primary:
      'border-indigo-600 bg-indigo-600 text-white shadow-sm shadow-indigo-600/20 hover:border-indigo-700 hover:bg-indigo-700 hover:shadow-md',
    success:
      'border-emerald-600 bg-emerald-600 text-white shadow-sm shadow-emerald-600/20 hover:border-emerald-700 hover:bg-emerald-700 hover:shadow-md',
    danger:
      'border-rose-600 bg-rose-600 text-white shadow-sm shadow-rose-600/20 hover:border-rose-700 hover:bg-rose-700 hover:shadow-md',
  };

  return (
    <button
      type="button"
      title={title}
      disabled={disabled}
      onClick={onClick}
      className={`inline-flex shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-semibold transition-all duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:active:scale-100 ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

const iconBtnBase =
  'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border transition-all duration-200 ease-out hover:-translate-y-px active:translate-y-0 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:translate-y-0 disabled:active:scale-100';

const iconBtnTones = {
  neutral:
    'border-slate-200 bg-white text-slate-700 shadow-sm hover:border-slate-300 hover:bg-slate-50',
  primary:
    'border-indigo-200 bg-white text-indigo-700 shadow-sm hover:border-indigo-300 hover:bg-indigo-50',
  success:
    'border-emerald-200 bg-white text-emerald-700 shadow-sm hover:border-emerald-300 hover:bg-emerald-50',
  danger:
    'border-rose-200 bg-white text-rose-600 shadow-sm hover:border-rose-300 hover:bg-rose-50',
} as const;

export function AdminIconButton({
  onClick,
  title,
  disabled,
  tone = 'neutral',
  children,
}: {
  onClick: () => void;
  title: string;
  disabled?: boolean;
  tone?: keyof typeof iconBtnTones;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      disabled={disabled}
      onClick={onClick}
      className={`${iconBtnBase} ${iconBtnTones[tone]}`}
    >
      {children}
    </button>
  );
}

export function AdminEditButton({
  onClick,
  disabled,
  title = 'Edit',
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <AdminIconButton onClick={onClick} disabled={disabled} title={title} tone="neutral">
      <PencilSquareIcon className="h-4 w-4" />
    </AdminIconButton>
  );
}

export function AdminDeleteButton({
  onClick,
  disabled,
  title = 'Delete',
}: {
  onClick: () => void;
  disabled?: boolean;
  title?: string;
}) {
  return (
    <AdminIconButton onClick={onClick} disabled={disabled} title={title} tone="danger">
      <TrashIcon className="h-4 w-4" />
    </AdminIconButton>
  );
}

/** Mobile-only floating CTA near the thumb zone */
export function AdminFab({
  onClick,
  label = 'Add',
  hidden = false,
}: {
  onClick: () => void;
  label?: string;
  hidden?: boolean;
}) {
  if (hidden) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="fixed bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-4 z-40 flex h-14 items-center gap-2 rounded-full bg-indigo-600 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/30 transition-transform active:scale-[0.97] lg:hidden"
    >
      <PlusIcon className="h-5 w-5" />
      {label}
    </button>
  );
}

/** Compact horizontal action cluster for DataTable rows */
export function AdminTableActions({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex flex-wrap items-center justify-end gap-2 max-lg:w-full lg:flex-nowrap">
      {children}
    </div>
  );
}

export function AdminMetricCard({
  label,
  value,
  hint,
  tone = 'slate',
  className = '',
}: {
  label: string;
  value: ReactNode;
  hint?: string;
  tone?: 'slate' | 'amber' | 'emerald' | 'indigo' | 'sky' | 'rose';
  className?: string;
}) {
  const tones = {
    slate: 'from-slate-50/90 to-white border-slate-200/80',
    amber: 'from-amber-50/90 to-white border-amber-200/80',
    emerald: 'from-emerald-50/90 to-white border-emerald-200/80',
    indigo: 'from-indigo-50/90 to-white border-indigo-200/80',
    sky: 'from-sky-50/90 to-white border-sky-200/80',
    rose: 'from-rose-50/90 to-white border-rose-200/80',
  };

  return (
    <motion.div
      whileHover={{ y: -3, scale: 1.015 }}
      whileTap={{ scale: 0.985 }}
      transition={springSoft}
      className={`h-full rounded-2xl border bg-gradient-to-br p-4 shadow-sm shadow-slate-900/[0.03] backdrop-blur-sm will-change-transform ${tones[tone]} ${className}`}
    >
      <p className="break-words text-[11px] font-medium text-slate-500 max-lg:tracking-normal lg:text-xs lg:uppercase lg:tracking-wide">
        {label}
      </p>
      <p className="mt-1 break-words text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
      {hint ? (
        <p className="mt-1 hidden break-words text-xs text-slate-500 lg:block">{hint}</p>
      ) : null}
    </motion.div>
  );
}

export function AdminPanel({
  title,
  description,
  children,
  footer,
  tone = 'default',
  className = '',
}: {
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  tone?: 'default' | 'accent';
  className?: string;
}) {
  const shell =
    tone === 'accent'
      ? 'border-indigo-200/80 bg-indigo-50/50'
      : 'border-slate-200/80 bg-white/90';

  return (
    <motion.div
      initial={fadeUp.initial}
      animate={fadeUp.animate}
      transition={springSoft}
      whileHover={{ y: -2 }}
      className={`mb-6 flex flex-col overflow-hidden rounded-2xl border shadow-sm shadow-slate-900/[0.04] backdrop-blur-sm transition-shadow duration-300 max-lg:mb-4 max-lg:rounded-2xl max-lg:border-0 max-lg:shadow-none max-lg:hover:shadow-none lg:hover:shadow-lg lg:hover:shadow-slate-900/[0.07] ${shell} ${className}`}
    >
      <div
        className={`shrink-0 border-b px-4 py-3 lg:px-6 ${
          tone === 'accent'
            ? 'border-indigo-100/80 bg-indigo-50/40'
            : 'border-slate-100 bg-slate-50/80 max-lg:border-black/[0.06] max-lg:bg-transparent'
        }`}
      >
        <h2 className="break-words text-[17px] font-semibold text-slate-900 lg:text-base">
          {title}
        </h2>
        {description ? (
          <p className="mt-0.5 hidden break-words text-sm text-slate-600 lg:block">{description}</p>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-6">{children}</div>
      {footer ? (
        <div
          className={`mt-auto flex shrink-0 flex-nowrap items-center justify-end gap-2 overflow-x-auto border-t px-4 py-3 lg:px-6 ${
            tone === 'accent' ? 'border-indigo-100/80' : 'border-slate-100 max-lg:border-black/[0.06]'
          }`}
        >
          {footer}
        </div>
      ) : null}
    </motion.div>
  );
}

/** Mobile-only bottom sheet for master–detail; hidden at lg+ via parent usage */
export function AdminMobileSheet({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true">
          <motion.button
            type="button"
            aria-label="Close detail"
            className="absolute inset-0 bg-black/40 backdrop-blur-[2px]"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />
          <motion.div
            className="absolute inset-x-0 bottom-0 flex max-h-[92dvh] flex-col rounded-t-[16px] bg-white shadow-2xl"
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={springSheet}
          >
            <div className="flex shrink-0 flex-col items-center border-b border-black/[0.06] px-4 pb-3 pt-2">
              <div className="mb-2 h-1 w-9 rounded-full bg-slate-300" aria-hidden />
              <div className="flex w-full items-center justify-between gap-3">
                <h2 className="min-w-0 truncate text-[17px] font-semibold text-slate-900">
                  {title || 'Details'}
                </h2>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                >
                  <span className="sr-only">Close</span>
                  <XMarkIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {children}
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}

export function AdminCallout({
  children,
  tone = 'amber',
  icon,
}: {
  children: ReactNode;
  tone?: 'amber' | 'indigo' | 'rose' | 'emerald';
  icon?: ReactNode;
}) {
  const tones = {
    amber: 'border-amber-200/80 bg-amber-50/90 text-amber-900',
    indigo: 'border-indigo-200/80 bg-indigo-50/90 text-indigo-900',
    rose: 'border-rose-200/80 bg-rose-50/90 text-rose-900',
    emerald: 'border-emerald-200/80 bg-emerald-50/90 text-emerald-900',
  };

  return (
    <motion.div
      initial={fadeUp.initial}
      animate={fadeUp.animate}
      transition={springSoft}
      className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm backdrop-blur-sm max-lg:mb-4 max-lg:border-0 max-lg:shadow-none ${tones[tone]}`}
    >
      {icon ? <div className="mt-0.5 hidden shrink-0 lg:block">{icon}</div> : null}
      <div className="min-w-0 break-words leading-snug">{children}</div>
    </motion.div>
  );
}

export function AdminBadge({
  children,
  tone = 'slate',
}: {
  children: ReactNode;
  tone?: 'slate' | 'amber' | 'emerald' | 'indigo' | 'sky' | 'rose' | 'purple';
}) {
  const tones = {
    slate: 'bg-slate-100 text-slate-600 ring-slate-200',
    amber: 'bg-amber-100 text-amber-800 ring-amber-200',
    emerald: 'bg-emerald-100 text-emerald-800 ring-emerald-200',
    indigo: 'bg-indigo-100 text-indigo-800 ring-indigo-200',
    sky: 'bg-sky-100 text-sky-800 ring-sky-200',
    rose: 'bg-rose-100 text-rose-800 ring-rose-200',
    purple: 'bg-purple-100 text-purple-800 ring-purple-200',
  };

  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-tight ring-1 ring-inset transition-transform duration-200 hover:scale-105 ${tones[tone]}`}
    >
      {children}
    </span>
  );
}

export function AdminWrapText({
  children,
  className = '',
  lines,
}: {
  children: ReactNode;
  className?: string;
  lines?: 1 | 2 | 3;
}) {
  const clamp =
    lines === 1
      ? 'line-clamp-1'
      : lines === 2
        ? 'line-clamp-2'
        : lines === 3
          ? 'line-clamp-3'
          : '';

  return (
    <div className={`min-w-0 break-words whitespace-normal ${clamp} ${className}`}>{children}</div>
  );
}

/** Staggered entrance wrapper for dashboard grids / lists */
export function AdminStagger({
  children,
  className = '',
  delay = 0,
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
}) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      animate="show"
      variants={{
        hidden: {},
        show: {
          transition: { staggerChildren: 0.045, delayChildren: delay },
        },
      }}
    >
      {children}
    </motion.div>
  );
}

export function AdminStaggerItem({
  children,
  className = '',
  ...props
}: { children: ReactNode; className?: string } & HTMLMotionProps<'div'>) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 12 },
        show: { opacity: 1, y: 0, transition: springSoft },
      }}
      {...props}
    >
      {children}
    </motion.div>
  );
}

export function AdminHoverLink({
  href,
  children,
  className = '',
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a href={href} className={`block h-full rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-indigo-500/40 ${className}`}>
      {children}
    </a>
  );
}
