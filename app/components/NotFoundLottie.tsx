'use client';

import { useRef, useState, useSyncExternalStore } from 'react';
import { LottieLight, type LottieHandle } from 'lottie-react';
import { FiPause, FiPlay } from 'react-icons/fi';

const ISLAND_FRAME = 96;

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

export default function NotFoundLottie() {
  const reduceMotion = useSyncExternalStore(
    subscribeToReducedMotion,
    getPrefersReducedMotion,
    getPrefersReducedMotionServer
  );
  const lottieRef = useRef<LottieHandle>(null);
  const [paused, setPaused] = useState(false);
  const shouldAnimate = !reduceMotion;

  const togglePlayback = () => {
    const player = lottieRef.current;
    if (!player) return;

    if (paused) {
      player.play();
      setPaused(false);
      return;
    }

    player.pause();
    setPaused(true);
  };

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        className="overflow-hidden rounded-[1.1rem] md:overflow-visible md:rounded-none"
      >
        <LottieLight
          lottieRef={lottieRef}
          src="/animations/404.json"
          autoplay={shouldAnimate}
          loop={shouldAnimate}
          className="aspect-[6/5] w-full origin-center scale-[1.2] md:aspect-[440/315] md:scale-100"
          subscriptions={{
            ready: () => {
              if (!shouldAnimate) {
                lottieRef.current?.seek(ISLAND_FRAME);
              }
            },
          }}
        />
      </div>
      {shouldAnimate ? (
        <button
          type="button"
          onClick={togglePlayback}
          className="absolute bottom-2 right-2 inline-flex size-11 items-center justify-center rounded-full border border-slate-200 bg-white/95 text-slate-700 shadow-sm transition-colors hover:bg-white hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 md:bottom-3 md:right-3 md:size-10"
          aria-label={paused ? 'Play animation' : 'Pause animation'}
        >
          {paused ? <FiPlay className="size-4" /> : <FiPause className="size-4" />}
        </button>
      ) : null}
    </div>
  );
}
