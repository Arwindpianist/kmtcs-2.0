"use client";

import { cn } from "@/app/lib/utils";

type ParticlesProps = {
  id?: string;
  className?: string;
  background?: string;
  particleSize?: number;
  minSize?: number;
  maxSize?: number;
  speed?: number;
  particleColor?: string;
  particleDensity?: number;
};

/**
 * Lightweight placeholder for the previous tsparticles-based sparkles effect.
 * Keeps the public export stable without pulling optional particle dependencies.
 */
export const SparklesCore = ({ className }: ParticlesProps) => {
  return (
    <div
      aria-hidden
      className={cn("pointer-events-none h-full w-full", className)}
    />
  );
};
