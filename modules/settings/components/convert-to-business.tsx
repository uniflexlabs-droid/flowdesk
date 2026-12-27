"use client"

import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { Button } from "@/components/ui/button"

import { SectionCard } from "@/components/flowdesk/section-card"
import { SAVE_FAILED_MESSAGE, type WorkspaceActions } from "./settings-types"

// Freelancer → Business (ST-05, PG-01 §5 Step 3): one way, Owner only, with
// type-to-confirm on the workspace name. Shown on Freelancer workspaces only.

export const SWITCH_SECTION_ID = "switch-to-business"

export function ConvertToBusiness({
  workspaceName,
  isOwner,
  trialEndsOn,
  convert,
}: {
  workspaceName: string
  isOwner: boolean
  /** "03 Jan 2027" while on a trial; the trial moves with the same end date. */
  trialEndsOn: string | null
  convert: WorkspaceActions["convertToBusiness"]
}) {
  async function confirm() {
    const result = await convert().catch(() => null)
    if (!result || !result.ok) {
      toast.error(result?.error.message || SAVE_FAILED_MESSAGE)
      // Keeps the dialog open so it can be tried again.
      throw new Error("convert failed")
    }
    toast.success("You're on a Business workspace now.")
  }

  return (
    <SectionCard
      id={SWITCH_SECTION_ID}
      title="Switch to Business"
      description="For studios with a team."
      footer={
        isOwner ? (
          <ConfirmDialog
            trigger={<Button variant="outline">Switch to Business</Button>}
            title="Switch to a Business workspace?"
            description={
              <>
                You can add your team, and new projects ask for review before tasks are done.{" "}
                <strong className="font-semibold text-ink">You can’t switch back.</strong>
              </>
            }
            confirmLabel="Switch to Business"
            confirmText={workspaceName}
            onConfirm={confirm}
          />
        ) : (
          <p className="text-sm leading-5 text-muted-foreground">
            Only the owner can switch the workspace to Business.
          </p>
        )
      }
    >
      <ul className="grid list-disc gap-1.5 pl-5 text-sm leading-5 text-body">
        <li>Add your team, with roles and seats.</li>
        <li>New projects ask for review before tasks are done.</li>
        <li>You can’t switch back.</li>
      </ul>
      {trialEndsOn ? (
        <p className="text-sm leading-5 text-muted-foreground">
          Your trial moves to the Business trial and still ends on <span className="num">{trialEndsOn}</span>.
        </p>
      ) : null}
    </SectionCard>
  )
}
