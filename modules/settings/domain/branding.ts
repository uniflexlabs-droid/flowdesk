// Brand colour presets (mvp-plan U12, gated by branding.portal). Stored as a
// key, never a hex value, so feature code stays on design tokens and the
// portal (U14) keeps readable contrast. The database check lists the same keys.

export const BRAND_COLORS = ["ink", "violet", "orchid", "lime", "sky", "amber", "coral", "mist"] as const
export type BrandColor = (typeof BRAND_COLORS)[number]

const LABELS: Record<BrandColor, string> = {
  ink: "Ink",
  violet: "Violet",
  orchid: "Orchid",
  lime: "Lime",
  sky: "Sky",
  amber: "Amber",
  coral: "Coral",
  mist: "Mist",
}

export function brandColorLabel(color: BrandColor): string {
  return LABELS[color]
}

/** The CSS custom property for a preset, from app/globals.css. */
export function brandColorVar(color: BrandColor): `var(--${BrandColor})` {
  return `var(--${color})`
}

export function isBrandColor(value: unknown): value is BrandColor {
  return typeof value === "string" && (BRAND_COLORS as readonly string[]).includes(value)
}

/** Logos: what the `branding` bucket accepts (u12_workspace_settings). */
export const LOGO_TYPES = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
} as const
export type LogoType = keyof typeof LOGO_TYPES

export const LOGO_MAX_BYTES = 2 * 1024 * 1024

export const BRANDING_BUCKET = "branding"
