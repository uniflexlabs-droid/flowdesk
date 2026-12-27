import { Suspense } from "react"
import type { Metadata } from "next"
import { notFound, redirect } from "next/navigation"
import { connection } from "next/server"

import { AuthNotice } from "@/app/auth/_components/auth-notice"
import { PageHeader } from "@/components/flowdesk/page-header"
import { publicEnv } from "@/lib/env"
import { createClient } from "@/lib/server"
import { EmailCard, PasswordCard, ProfileCard } from "@/modules/identity/components/account-forms"
import type { AccountActions } from "@/modules/identity/components/account-types"
import { DevicesCard, SignInMethodsCard } from "@/modules/identity/components/sign-in-cards"
import { loadAccount } from "@/modules/identity/server"

import { loadShell } from "../../_shell/load-shell"
import { SettingsSkeleton } from "../_lib/settings-skeleton"
import {
  changeEmailAction,
  changePasswordAction,
  createAvatarUploadAction,
  removeAvatarAction,
  saveAvatarAction,
  sendPasswordLinkAction,
  signOutOtherDevicesAction,
  unlinkGoogleAction,
  updateProfileAction,
} from "./actions"

export const metadata: Metadata = { title: "Account" }

type Props = PageProps<"/w/[handle]/settings/account">

// Settings › Account (mvp-plan U12, U12e): your name and photo, email,
// password, Google, and other devices. Every staff member's own (ST-01);
// clients get the 404 (their account page comes with the portal, U14).
export default function AccountSettingsPage({ params }: Props) {
  return (
    <Suspense fallback={<SettingsSkeleton />}>
      <AccountSettings params={params} />
    </Suspense>
  )
}

async function AccountSettings({ params }: Pick<Props, "params">) {
  await connection()
  const { handle } = await params
  const { user, workspace, membership, requestId } = await loadShell(handle)
  if (membership.role === "client") notFound()

  const supabase = await createClient()
  const account = await loadAccount({ supabase, userId: user.userId, workspaceId: workspace.id, requestId })
  if (!account.ok) {
    if (account.error.code === "UNAUTHENTICATED") redirect("/auth/login")
    throw new Error(`Account failed (request ${requestId})`)
  }
  const { fullName, avatarUrl, email, pendingEmail, methods } = account.data

  const bind = <A extends unknown[], R>(action: (handle: string, ...args: A) => R) =>
    action.bind(null, workspace.handle) as (...args: A) => R
  const actions: AccountActions = {
    updateProfile: bind(updateProfileAction),
    createAvatarUpload: bind(createAvatarUploadAction),
    saveAvatar: bind(saveAvatarAction),
    removeAvatar: bind(removeAvatarAction),
    changeEmail: bind(changeEmailAction),
    changePassword: bind(changePasswordAction),
    sendPasswordLink: bind(sendPasswordLinkAction),
    unlinkGoogle: bind(unlinkGoogleAction),
    signOutOtherDevices: bind(signOutOtherDevicesAction),
  }
  const returnTo = `/w/${encodeURIComponent(workspace.handle)}/settings/account`

  return (
    <>
      <Suspense>
        <AuthNotice />
      </Suspense>
      <PageHeader eyebrow="Settings" title="Account" description="Your name, photo and how you sign in. Only you see this." />
      <ProfileCard fullName={fullName} avatarUrl={avatarUrl} email={email} actions={actions} />
      <EmailCard email={email} pendingEmail={pendingEmail} changeEmail={actions.changeEmail} />
      <PasswordCard changePassword={actions.changePassword} sendPasswordLink={actions.sendPasswordLink} />
      <SignInMethodsCard
        email={email}
        methods={methods}
        googleEnabled={publicEnv().NEXT_PUBLIC_GOOGLE_AUTH_ENABLED}
        returnTo={returnTo}
        unlinkGoogle={actions.unlinkGoogle}
      />
      <DevicesCard signOutOthers={actions.signOutOtherDevices} />
    </>
  )
}
