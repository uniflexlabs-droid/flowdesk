import type { Result } from "@/lib/result"
import type { SignedUpload } from "@/lib/signed-upload"

// The server actions Settings › Account hands to its cards (U12e). Inputs are
// `unknown` to the server: each action parses them again (rule 12).

export type AccountActions = {
  updateProfile: (input: unknown) => Promise<Result<void>>
  createAvatarUpload: (input: unknown) => Promise<Result<SignedUpload>>
  saveAvatar: (input: unknown) => Promise<Result<void>>
  removeAvatar: () => Promise<Result<void>>
  changeEmail: (input: unknown) => Promise<Result<void>>
  changePassword: (input: unknown) => Promise<Result<void>>
  sendPasswordLink: () => Promise<Result<{ email: string }>>
  unlinkGoogle: () => Promise<Result<void>>
  signOutOtherDevices: () => Promise<Result<void>>
}
