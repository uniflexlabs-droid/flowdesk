// Email styles, in one place. Email clients don't support CSS variables,
// next/font or external stylesheets, so emails use literal values mirrored from
// the tokens in app/globals.css (DESIGN.md "Email"). This file and
// supabase/templates/*.html are the only places these values are repeated.

export const emailTheme = {
  ink: "#0E0E0E", // --ink, --foreground
  muted: "#5C5C58", // --muted-foreground
  surface: "#FFFFFF", // --background
  surface2: "#F4F4F1", // --surface-2, --muted
  line: "#E7E7E7", // --line (rgba(14,14,14,0.10) on white)
  radiusCard: "18px", // --radius-card
  radiusPill: "999px", // pill buttons
  font: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
} as const
