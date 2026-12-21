// Browser-safe public surface of the settings module (U12): rules, schemas and
// types. Use cases are in server.ts. Other code imports only these two files.

export {
  DEFAULT_GST_RATE_BP,
  GST_RATES_BP,
  SUGGESTED_SAC_CODE,
  businessDetailsComplete,
  gstRateLabel,
  type BusinessDetails,
  type GstRateBp,
} from "./domain/business"

export {
  DEFAULT_WORKING_HOURS,
  formatWorkingHours,
  normalizeWorkingDays,
  toHourMinute,
  weekdayShortName,
  type WorkingHours,
} from "./domain/working-hours"

export {
  BRAND_COLORS,
  BRANDING_BUCKET,
  LOGO_MAX_BYTES,
  LOGO_TYPES,
  brandColorLabel,
  brandColorVar,
  isBrandColor,
  type BrandColor,
  type LogoType,
} from "./domain/branding"

export { INDIA_STATES, selectableStates, stateByCode, type IndiaState } from "./domain/states"

export {
  SETTINGS_SECTIONS,
  settingsLandingSlug,
  visibleSettingsSections,
  type SettingsSection,
} from "./domain/sections"

export { DEFAULT_TIME_ZONE, timeZoneLabel, timeZoneOptions } from "./domain/time-zones"

export {
  HANDLE_RE,
  SETTINGS_MESSAGES,
  WEEKDAYS,
  brandColorSchema,
  businessSchema,
  gstinStateMessage,
  handleSchema,
  isTimeZone,
  logoUploadSchema,
  saveLogoSchema,
  workspaceSchema,
  type BrandColorInput,
  type BusinessInput,
  type BusinessSettings,
  type HandleInput,
  type LogoUploadInput,
  type SaveLogoInput,
  type Weekday,
  type WorkspaceInput,
  type WorkspaceSettings,
} from "./schemas"
