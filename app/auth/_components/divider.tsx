/** "or" between the primary form and the alternative sign-in options. */
export function Divider({ label = "or" }: { label?: string }) {
  return (
    <div
      role="separator"
      aria-label={label}
      className="flex items-center gap-3 text-xs leading-4 text-muted-foreground before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line"
    >
      {label}
    </div>
  )
}
