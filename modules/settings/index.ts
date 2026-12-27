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

export {
  DEFAULT_PAYMENT_SCHEDULE,
  DEFAULT_PAYMENT_TERMS_DAYS,
  DOCUMENT_NUMBER_MAX,
  DOCUMENT_SERIES,
  INVOICE_FOOTER_MAX,
  PAYMENT_TERMS_MAX_DAYS,
  PREFIX_MAX,
  SCHEDULE_LABEL_MAX,
  SCHEDULE_MAX_ITEMS,
  SCHEDULE_TOTAL_BP,
  SCHEDULE_TRIGGERS,
  SCHEDULE_TRIGGER_LABELS,
  TERMS_MAX,
  financialYearShortIn,
  formatDocumentNumber,
  nextNumberPreview,
  normalizePrefix,
  percentLabel,
  scheduleTotalBp,
  type DocumentPrefixes,
  type DocumentSeries,
  type DocumentSeriesKey,
  type ScheduleItem,
  type ScheduleTrigger,
} from "./domain/documents"

export { maskAccountNumber, paymentDetailsComplete, type PaymentDetailsCore } from "./domain/payments"

export { INDIA_STATES, selectableStates, stateByCode, type IndiaState } from "./domain/states"

export {
  SETTINGS_SECTIONS,
  settingsLandingSlug,
  visibleSettingsSections,
  type SettingsSection,
} from "./domain/sections"

export { DEFAULT_TIME_ZONE, timeZoneLabel, timeZoneOptions } from "./domain/time-zones"

export {
  DOCUMENT_MESSAGES,
  HANDLE_RE,
  PAYMENT_MESSAGES,
  SETTINGS_MESSAGES,
  WEEKDAYS,
  brandColorSchema,
  businessSchema,
  deleteWorkspaceSchema,
  documentDefaultsSchema,
  hasBankAccount,
  paymentDetailsSchema,
  portalDefaultsSchema,
  gstinStateMessage,
  handleSchema,
  isTimeZone,
  logoUploadSchema,
  saveLogoSchema,
  workspaceSchema,
  type BrandColorInput,
  type BusinessInput,
  type BusinessSettings,
  type DeleteWorkspaceInput,
  type DocumentDefaults,
  type DocumentDefaultsInput,
  type PaymentDetailsInput,
  type PaymentDetailsSettings,
  type PortalDefaults,
  type HandleInput,
  type LogoUploadInput,
  type SaveLogoInput,
  type Weekday,
  type WorkspaceInput,
  type WorkspaceSettings,
} from "./schemas"
