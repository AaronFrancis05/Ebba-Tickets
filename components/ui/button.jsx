import * as React from "react"
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority"

import { cn } from "@/lib/utils"

// Re-themed from shadcn defaults: see DESIGN.md → Component rules.
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-sm font-medium select-none transition-[background-color,border-color,color,transform] duration-150 ease-out active:translate-y-px disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-[18px] cursor-pointer",
  {
    variants: {
      variant: {
        primary: "bg-brand text-white hover:bg-brand-hover",
        secondary: "bg-n-0 text-n-900 border border-n-200 hover:bg-n-50 hover:border-n-400",
        ghost: "text-n-700 hover:bg-n-50 hover:text-n-900",
        destructive: "bg-n-0 text-danger border border-n-200 hover:border-danger hover:bg-danger hover:text-white",
        // Night surfaces only (marketing dark sections).
        signal: "bg-signal text-on-signal hover:bg-signal-hover",
        "outline-night": "border border-ink-700 text-ink-50 hover:border-ink-300 hover:bg-ink-800",
        link: "text-brand underline underline-offset-4 decoration-1 hover:decoration-2 px-0 h-auto",
      },
      size: {
        default: "h-11 px-5 text-ui",
        sm: "h-9 px-3.5 text-ui max-lg:h-11",
        lg: "h-12 px-6 text-body",
        icon: "size-11",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "default",
    },
  }
)

function Button({ className, variant, size, asChild = false, ...props }) {
  const Comp = asChild ? Slot : "button"
  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
