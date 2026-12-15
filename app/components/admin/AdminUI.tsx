'use client';

import type { ReactNode } from 'react';
import { motion, type HTMLMotionProps } from 'framer-motion';

export const adminFieldClass =
  'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm transition-shadow duration-200 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:shadow-md';

const springSoft = { type: 'spring' as const, stiffness: 420, damping: 28, mass: 0.7 };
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
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="min-w-0 flex-1">
          {eyebrow ? <div className="mb-2">{eyebrow}</div> : null}
          <h1 className="break-words text-2xl font-bold tracking-tight text-slate-900 lg:text-3xl">
            {title}
          </h1>
          {description ? (
            <p className="mt-1.5 max-w-4xl break-words text-sm text-slate-600 lg:text-base">{description}</p>
          ) : null}
        </div>
        {actions ? (
          <div className="flex w-full shrink-0 flex-nowrap items-center justify-start gap-2 overflow-x-auto sm:w-auto sm:justify-end">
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

/** Compact horizontal action cluster for DataTable rows */
export function AdminTableActions({ children }: { children: ReactNode }) {
  return (
    <div className="inline-flex flex-nowrap items-center justify-end gap-2">{children}</div>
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
      <p className="break-words text-xs font-medium uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 break-words text-2xl font-semibold tracking-tight text-slate-900">{value}</p>
      {hint ? <p className="mt-1 break-words text-xs text-slate-500">{hint}</p> : null}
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
      className={`mb-6 flex flex-col overflow-hidden rounded-2xl border shadow-sm shadow-slate-900/[0.04] backdrop-blur-sm transition-shadow duration-300 hover:shadow-lg hover:shadow-slate-900/[0.07] ${shell} ${className}`}
    >
      <div
        className={`shrink-0 border-b px-4 py-3 lg:px-6 ${
          tone === 'accent' ? 'border-indigo-100/80 bg-indigo-50/40' : 'border-slate-100 bg-slate-50/80'
        }`}
      >
        <h2 className="break-words text-base font-semibold text-slate-900">{title}</h2>
        {description ? (
          <p className="mt-0.5 break-words text-sm text-slate-600">{description}</p>
        ) : null}
      </div>
      <div className="min-h-0 flex-1 overflow-auto p-4 lg:p-6">{children}</div>
      {footer ? (
        <div
          className={`mt-auto flex shrink-0 flex-nowrap items-center justify-end gap-2 overflow-x-auto border-t px-4 py-3 lg:px-6 ${
            tone === 'accent' ? 'border-indigo-100/80' : 'border-slate-100'
          }`}
        >
          {footer}
        </div>
      ) : null}
    </motion.div>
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
      className={`mb-5 flex items-start gap-3 rounded-2xl border px-4 py-3 text-sm shadow-sm backdrop-blur-sm ${tones[tone]}`}
    >
      {icon ? <div className="mt-0.5 shrink-0">{icon}</div> : null}
      <div className="min-w-0 break-words">{children}</div>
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
