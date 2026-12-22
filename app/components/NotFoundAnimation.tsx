'use client';

import dynamic from 'next/dynamic';

function NotFoundAnimationPlaceholder() {
  return (
    <div
      className="aspect-[6/5] w-full animate-pulse rounded-[1.15rem] bg-gradient-to-br from-sky-100 via-white to-amber-50 md:aspect-[440/315] md:rounded-[1.5rem]"
      aria-hidden="true"
    />
  );
}

const NotFoundLottie = dynamic(() => import('./NotFoundLottie'), {
  ssr: false,
  loading: () => <NotFoundAnimationPlaceholder />,
});

export default function NotFoundAnimation() {
  return (
    <div className="relative mx-auto w-full max-w-xl">
      <div className="pointer-events-none absolute inset-8 rounded-full bg-sky-200/50 blur-3xl" />
      <div className="relative overflow-hidden rounded-[1.35rem] border border-white/90 bg-white/80 p-1.5 shadow-[0_28px_70px_-32px_rgba(14,116,144,0.45)] backdrop-blur-sm md:rounded-[2rem] md:p-4">
        <NotFoundLottie />
      </div>
    </div>
  );
}
