import { Skeleton } from "@/components/ui/skeleton"

/** Shown while a Settings page loads: the header and two sections. */
export function SettingsSkeleton() {
  return (
    <div className="grid gap-6" data-testid="settings-skeleton">
      <div className="flex flex-col gap-3">
        <Skeleton className="h-4 w-20" />
        <Skeleton className="h-10 w-48" />
      </div>
      <Skeleton className="h-72 w-full rounded-card" />
      <Skeleton className="h-32 w-full rounded-card" />
    </div>
  )
}
