"use client"

import { useEffect, useState } from "react"
import { Moon, Sun } from "lucide-react"

import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Switches the marketing site between the dark (default) and light concepts.
// The choice is stored in localStorage ("ebba-theme") and applied before paint
// by the inline script in app/layout.js, so there is no flash on reload.
export function ThemeToggle({ className }) {
  const [theme, setTheme] = useState(null) // unknown until mounted: avoids hydration mismatch

  useEffect(() => {
    setTheme(document.documentElement.dataset.theme === "light" ? "light" : "dark")
  }, [])

  function toggle() {
    const next = theme === "light" ? "dark" : "light"
    if (next === "light") document.documentElement.dataset.theme = "light"
    else delete document.documentElement.dataset.theme
    try {
      localStorage.setItem("ebba-theme", next)
    } catch {}
    setTheme(next)
  }

  const label = theme === "light" ? "Switch to dark theme" : "Switch to light theme"

  return (
    <Button
      variant="ghost"
      size="icon"
      onClick={toggle}
      disabled={theme === null}
      aria-label={label}
      title={label}
      className={cn("text-ink-300 hover:bg-ink-800 hover:text-ink-50 disabled:opacity-100", className)}
    >
      {theme === "light" ? <Moon strokeWidth={1.75} className="size-5" /> : <Sun strokeWidth={1.75} className="size-5" />}
    </Button>
  )
}
