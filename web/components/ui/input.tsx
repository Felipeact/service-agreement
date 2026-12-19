import * as React from "react"
import { cn } from "@/lib/utils"

/**
 * The look every text control shares: the approved redesign mockup's `.in` field (10px radius, a soft inset line that turns
 * ink on focus), with the Tailwind classes as the fallback outside the redesign frame. A control with an error adds `border-danger` itself, so the message and the border always agree.
 */
export const FIELD_CLASS =
  "in w-full min-w-0 rounded-control border border-field bg-surface px-3 text-body-md text-ink transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-ink-2 focus-visible:border-action focus-visible:ring-[3px] focus-visible:ring-action/15 disabled:cursor-not-allowed disabled:opacity-60"

/** The shadcn `Input`, restyled to the Field Protocol field: 44px tall below desktop for touch, 34px from there up. */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  const invalid = props["aria-invalid"] === true || props["aria-invalid"] === "true"
  return <input {...props} type={type} data-slot="input" className={cn(FIELD_CLASS, "h-11 lg:h-10", invalid && "border-danger", className)} />
}

export { Input }
