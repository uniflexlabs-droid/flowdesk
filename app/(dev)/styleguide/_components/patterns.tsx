"use client"

import { PlusIcon, Trash2Icon } from "lucide-react"
import { toast } from "sonner"

import { ConfirmDialog } from "@/components/flowdesk/confirm-dialog"
import { EmptyState } from "@/components/flowdesk/empty-state"
import { PageHeader } from "@/components/flowdesk/page-header"
import { defineStatusMap, StatusPill } from "@/components/flowdesk/status-pill"
import { Button } from "@/components/ui/button"

// U02 patterns in every state (mvp-plan §4.2). Dev only.

// SAMPLE ONLY. The real invoice map lives with the invoices module (U27),
// where the overdue state is computed, never stored (DESIGN.md 1.5).
const sampleInvoiceStates = defineStatusMap({
  draft: { tone: "neutral", label: "Draft" },
  sent: { tone: "info", label: "Sent" },
  overdue: { tone: "bad", label: "Overdue" },
  paid: { tone: "good", label: "Paid" },
  dueSoon: { tone: "warn", label: "Due soon" },
  awaiting: { tone: "accent", label: "Awaiting sign-off" },
  new: { tone: "ink", label: "New" },
})

const sampleStates = Object.keys(sampleInvoiceStates) as (keyof typeof sampleInvoiceStates)[]

function Section({ id, title, children }: { id: string; title: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="flex flex-col gap-4 rounded-card border border-line p-5">
      <h2 id={`${id}-title`} className="text-lg leading-6 font-bold tracking-[-0.03em] text-ink">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Example({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      {children}
    </div>
  )
}

const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

export function Patterns() {
  return (
    <>
      <Section id="page-header" title="Page header">
        <Example label="Eyebrow, title, sub line, actions">
          <div className="rounded-row bg-surface-side p-5">
            <PageHeader
              eyebrow="Money"
              eyebrowTone="lime"
              title={
                <>
                  Invoices <span className="rounded-xl bg-lilac px-2">this month</span>
                </>
              }
              description="Everything you've billed, and what's still owed."
              actions={
                <>
                  <Button variant="outline">Export</Button>
                  <Button>
                    <PlusIcon strokeWidth={1.8} /> New invoice
                  </Button>
                </>
              }
            />
          </div>
        </Example>
        <Example label="Title only">
          <div className="rounded-row bg-surface-side p-5">
            <PageHeader title="Settings" />
          </div>
        </Example>
      </Section>

      <Section id="empty-state" title="Empty state">
        <div className="grid gap-4 md:grid-cols-2">
          <Example label="First run">
            <EmptyState
              title="No clients yet"
              description="Clients you add appear here, with their projects, scopes and invoices."
              action={
                <Button>
                  <PlusIcon strokeWidth={1.8} /> New client
                </Button>
              }
            />
          </Example>
          <Example label="Filtered">
            <EmptyState variant="filtered" onClear={() => toast("Filters cleared")} />
          </Example>
        </div>
      </Section>

      <Section id="status-pill" title="Status pill">
        <Example label="Every tone, from a sample state table">
          <div className="flex flex-wrap gap-2">
            {sampleStates.map((state) => (
              <StatusPill key={state} state={state} map={sampleInvoiceStates} />
            ))}
          </div>
        </Example>
      </Section>

      <Section id="confirm-dialog" title="Confirm dialog">
        <div className="flex flex-wrap gap-3">
          <ConfirmDialog
            trigger={<Button variant="outline">Archive client</Button>}
            title="Archive Bluebird Foods?"
            description="Their projects and invoices stay. You can restore the client from Settings."
            confirmLabel="Archive client"
            onConfirm={() => {
              toast("Client archived")
            }}
          />
          <ConfirmDialog
            trigger={
              <Button variant="outline">
                <Trash2Icon strokeWidth={1.8} /> Delete draft
              </Button>
            }
            title="Delete this draft?"
            description="The draft invoice and its line items are removed. This can't be undone."
            confirmLabel="Delete draft"
            destructive
            onConfirm={async () => {
              await wait(1200)
              toast("Draft deleted")
            }}
          />
          <ConfirmDialog
            trigger={<Button variant="destructive">Delete workspace</Button>}
            title="Delete this workspace?"
            description="Every client, project and document in it is removed. This can't be undone."
            confirmLabel="Delete workspace"
            destructive
            confirmText="Acme Studio"
            onConfirm={async () => {
              await wait(800)
              toast("Workspace deleted (not really, this is the styleguide)")
            }}
          />
          <ConfirmDialog
            trigger={<Button variant="ghost">Try a failing action</Button>}
            title="Send reminder?"
            description="This example fails, so the dialog stays open."
            confirmLabel="Send reminder"
            onConfirm={async () => {
              await wait(600)
              toast.error("We couldn't send it. Try again.")
              throw new Error("example failure")
            }}
          />
        </div>
      </Section>
    </>
  )
}
