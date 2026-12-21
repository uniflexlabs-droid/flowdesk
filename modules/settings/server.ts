import "server-only"

// Server-only public surface of the settings module (U12): use cases.
// Browser-safe rules and schemas are in index.ts.

export { BRANDING_NOT_IN_PLAN_MESSAGE, type SettingsContext } from "./application/settings-errors"
export { loadSettings, type LoadedSettings } from "./application/load-settings"
export { updateWorkspace } from "./application/update-workspace"
export { HANDLE_CHANGE_LIMIT, changeHandle } from "./application/change-handle"
export { updateBusiness } from "./application/update-business"
export {
  createLogoUpload,
  removeLogo,
  saveLogo,
  updateBrandColor,
  type LogoUpload,
} from "./application/branding"
export { convertToBusiness } from "./application/convert-to-business"
export { businessDetailsDone } from "./application/business-details-done"
