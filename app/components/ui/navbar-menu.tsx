"use client"

import React, { useCallback, useEffect, useRef } from "react"
import { motion } from "motion/react"
import Link from "next/link"
import { cn } from "@/app/lib/utils"

const transition = {
  type: "spring" as const,
  mass: 0.5,
  damping: 11.5,
  stiffness: 100,
  restDelta: 0.001,
  restSpeed: 0.001,
}

const CLOSE_DELAY_MS = 180

export const MenuItem = ({
  setActive,
  active,
  item,
  children,
  className,
}: {
  setActive: (item: string) => void
  active: string | null
  item: string
  children?: React.ReactNode
  className?: string
}) => {
  return (
    <div onMouseEnter={() => setActive(item)} className="relative">
      <motion.p
        transition={{ duration: 0.3 }}
        className={cn(
          "cursor-pointer rounded-lg px-2 py-1 text-sm font-semibold leading-6 text-primary transition-colors duration-200 hover:bg-blue-50 hover:text-blue-700",
          className
        )}
      >
        {item}
      </motion.p>
      {active !== null && (
        <motion.div
          initial={{ opacity: 0, scale: 0.85, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={transition}
        >
          {active === item && (
            /* pt-* fills the visual offset so the pointer never leaves the open item */
            <div className="absolute left-1/2 top-full z-50 -translate-x-1/2 pt-3">
              <motion.div
                transition={transition}
                layoutId="active"
                className="overflow-hidden rounded-2xl border border-black/[0.08] bg-white/95 shadow-xl backdrop-blur-sm"
              >
                <motion.div layout className="h-full w-max p-2">
                  {children}
                </motion.div>
              </motion.div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  )
}

export const Menu = ({
  setActive,
  children,
  className,
}: {
  setActive: (item: string | null) => void
  children: React.ReactNode
  className?: string
}) => {
  const closeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  const clearCloseTimer = useCallback(() => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current)
      closeTimerRef.current = null
    }
  }, [])

  const scheduleClose = useCallback(() => {
    clearCloseTimer()
    closeTimerRef.current = setTimeout(() => {
      setActive(null)
      closeTimerRef.current = null
    }, CLOSE_DELAY_MS)
  }, [clearCloseTimer, setActive])

  useEffect(() => () => clearCloseTimer(), [clearCloseTimer])

  return (
    <nav
      onMouseEnter={clearCloseTimer}
      onMouseLeave={scheduleClose}
      className={cn(
        "relative flex items-center justify-center gap-x-6 bg-transparent",
        className
      )}
    >
      {children}
    </nav>
  )
}

export const ProductItem = ({
  title,
  description,
  href,
  src,
}: {
  title: string
  description: string
  href: string
  src: string
}) => {
  return (
    <Link href={href} className="flex space-x-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        width={140}
        height={70}
        alt={title}
        className="shrink-0 rounded-md shadow-2xl"
      />
      <div>
        <h4 className="mb-1 text-xl font-bold text-black">
          {title}
        </h4>
        <p className="max-w-[10rem] text-sm text-neutral-700">
          {description}
        </p>
      </div>
    </Link>
  )
}

export const HoveredLink = ({
  children,
  className,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & {
  children: React.ReactNode
}) => {
  return (
    <a
      {...rest}
      className={cn(
        "text-neutral-700 transition-colors hover:text-black",
        className
      )}
    >
      {children}
    </a>
  )
}
