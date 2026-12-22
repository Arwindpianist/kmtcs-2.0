"use client"

import * as React from "react"

import { cn } from "@/app/lib/utils"
import "./toggle.css"

export interface SwitchProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type" | "onChange" | "size"> {
  onCheckedChange?: (checked: boolean) => void
}

const Switch = React.forwardRef<HTMLInputElement, SwitchProps>(
  ({ className, onCheckedChange, ...props }, ref) => (
    <input
      type="checkbox"
      role="switch"
      className={cn("toggle toggle-primary", className)}
      ref={ref}
      onChange={(event) => onCheckedChange?.(event.target.checked)}
      {...props}
    />
  )
)
Switch.displayName = "Switch"

export { Switch }
