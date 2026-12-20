import { cn } from "cn"

function initial(name: string): string {
  return (name.trim()[0] ?? "?").toUpperCase()
}

/** A workspace's initial on a tinted square: the switcher and the invite page, until logos arrive (U12, U14). */
export function WorkspaceMark({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid size-7.5 shrink-0 place-items-center rounded-input bg-lilac text-sm font-bold text-ink",
        className,
      )}
    >
      {initial(name)}
    </span>
  )
}
