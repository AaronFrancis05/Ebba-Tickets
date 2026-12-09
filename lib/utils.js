import { clsx } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

// Teach tailwind-merge about the custom type scale (DESIGN.md) so `text-ui`
// is treated as a font size and doesn't remove colour classes like `text-white`.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "ui", "body", "h3", "h2", "display", "poster"] }],
    },
  },
})

export function cn(...inputs) {
  return twMerge(clsx(inputs))
}
