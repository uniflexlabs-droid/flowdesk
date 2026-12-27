import { SectionCard } from "@/components/flowdesk/section-card"

// Settings › Data and privacy: export arrives in U44. Until then the card says
// so, without a button.

export function DataExportCard() {
  return (
    <SectionCard title="Export everything">
      <p className="text-sm leading-5 text-body">
        Download your clients, invoices, scopes and files. <span className="text-muted-foreground">Coming soon.</span>
      </p>
    </SectionCard>
  )
}
