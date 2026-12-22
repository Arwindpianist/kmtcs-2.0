'use client';

import { useSyncExternalStore, type ReactNode } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiArrowRight } from 'react-icons/fi';
import { Button } from '@/app/components/ui/button';
import NotFoundAnimation from '@/app/components/NotFoundAnimation';

const easeOut = [0.22, 1, 0.36, 1] as const;

function subscribeToHistory() {
  return () => {};
}

function getCanGoBack() {
  return window.history.length > 1;
}

function getCanGoBackServer() {
  return false;
}

function subscribeToReducedMotion(onStoreChange: () => void) {
  const media = window.matchMedia('(prefers-reduced-motion: reduce)');
  media.addEventListener('change', onStoreChange);
  return () => media.removeEventListener('change', onStoreChange);
}

function getPrefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function getPrefersReducedMotionServer() {
  return false;
}

function subscribeToHydration() {
  return () => {};
}

function getHydrated() {
  return true;
}

function getHydratedServer() {
  return false;
}

function Rise({
  children,
  delay = 0,
  className,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydrated,
    getHydratedServer
  );
  const reduceMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getPrefersReducedMotion,
    getPrefersReducedMotionServer
  );
  const playEntrance = hydrated && !reduceMotion;

  return (
    <motion.div
      className={className}
      initial={false}
      animate={
        playEntrance
          ? { opacity: [0, 1], y: [12, 0] }
          : { opacity: 1, y: 0 }
      }
      transition={
        playEntrance
          ? { duration: 0.38, delay, ease: easeOut }
          : { duration: 0 }
      }
    >
      {children}
    </motion.div>
  );
}

export default function NotFoundView() {
  const router = useRouter();
  const canGoBack = useSyncExternalStore(
    subscribeToHistory,
    getCanGoBack,
    getCanGoBackServer
  );

  return (
    <div className="relative isolate flex min-h-[calc(100dvh-7rem)] items-start overflow-hidden bg-[linear-gradient(180deg,#eff6ff_0%,#f8fafc_46%,#fff7ed_100%)] md:min-h-[calc(100dvh-8rem)] md:items-center">
      <div className="pointer-events-none absolute -left-20 top-8 h-56 w-56 rounded-full bg-sky-200/50 blur-3xl" />
      <div className="pointer-events-none absolute right-[-4rem] top-24 h-64 w-64 rounded-full bg-amber-100/70 blur-3xl" />
      <div className="pointer-events-none absolute bottom-16 left-1/3 h-40 w-40 rounded-full bg-cyan-100/60 blur-3xl" />

      <p
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 z-0 hidden -translate-x-1/2 select-none text-[7rem] font-black leading-none tracking-tighter text-primary/[0.09] md:block sm:text-[10rem] lg:text-[13.5rem]"
      >
        404
      </p>

      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-sky-200/70 sm:h-36"
        viewBox="0 0 1440 180"
        preserveAspectRatio="none"
      >
        <path
          fill="currentColor"
          d="M0 96c120 28 240 28 360 8s240-52 360-48 240 48 360 52 240-20 360-44v116H0V96z"
        />
        <path
          fill="#fde68a"
          fillOpacity="0.35"
          d="M0 128c160-24 280-8 420 8s260 8 400-12 280-36 420-20 140 28 200 36v40H0v-52z"
        />
      </svg>

      <div className="container relative z-10 mx-auto grid w-full max-w-6xl items-center gap-2 px-4 py-2 sm:px-6 md:grid-cols-2 md:gap-12 md:py-16 lg:gap-16">
        <Rise delay={0.04} className="relative order-1 md:order-2">
          <p
            aria-hidden="true"
            className="pointer-events-none absolute left-1/2 top-1/2 z-0 -translate-x-1/2 -translate-y-1/2 select-none text-[clamp(5.75rem,30vw,7.25rem)] font-black leading-none tracking-tighter text-primary/[0.12] md:hidden"
          >
            404
          </p>
          <div className="relative z-10">
            <NotFoundAnimation />
          </div>
        </Rise>

        <div className="order-2 md:order-1">
          <Rise delay={0.08}>
            <p className="mb-2 inline-flex items-center rounded-full border border-blue-200 bg-white/85 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-blue-700 md:mb-4">
              Error 404
            </p>
          </Rise>
          <Rise delay={0.14}>
            <h1 className="max-w-xl text-[1.85rem] font-extrabold tracking-tight text-slate-900 md:text-5xl">
              This page drifted out to sea.
            </h1>
          </Rise>
          <Rise delay={0.2}>
            <p className="mt-2 max-w-xl text-base leading-relaxed text-slate-600 md:mt-4 md:text-lg">
              The page you&apos;re looking for may have moved, or the link may be
              mistyped. Let&apos;s get you back to shore.
            </p>
          </Rise>

          <Rise delay={0.26} className="mt-4 flex flex-col gap-2 md:mt-8 md:flex-row md:flex-wrap md:gap-3">
            <Button asChild size="lg" className="h-11 w-full rounded-xl px-6 shadow-lg md:w-auto">
              <Link href="/">
                Back to home
                <FiArrowRight className="size-4" />
              </Link>
            </Button>
            <Button
              asChild
              size="lg"
              variant="outline"
              className="h-11 w-full rounded-xl border-blue-200 bg-white/90 px-6 text-slate-800 hover:bg-blue-50 md:w-auto"
            >
              <Link href="/services">Browse training</Link>
            </Button>
            {canGoBack ? (
              <>
                <button
                  type="button"
                  className="inline-flex min-h-11 items-center justify-center gap-1.5 rounded-md px-3 text-sm font-medium text-slate-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:hidden"
                  onClick={() => router.back()}
                >
                  <FiArrowLeft className="size-4" />
                  Go back
                </button>
                <Button
                  type="button"
                  size="lg"
                  variant="ghost"
                  className="hidden rounded-xl px-4 text-slate-700 md:inline-flex"
                  onClick={() => router.back()}
                >
                  <FiArrowLeft className="size-4" />
                  Go back
                </Button>
              </>
            ) : null}
          </Rise>

          <Rise delay={0.32} className="mt-0 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-sm md:mt-6 md:justify-start">
            <Link
              href="/calendar"
              className="inline-flex min-h-11 items-center rounded-md font-medium text-blue-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:inline md:min-h-0"
            >
              Training calendar
            </Link>
            <Link
              href="/contact"
              className="inline-flex min-h-11 items-center rounded-md font-medium text-blue-700 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:inline md:min-h-0"
            >
              Contact us
            </Link>
          </Rise>
        </div>
      </div>
    </div>
  );
}
