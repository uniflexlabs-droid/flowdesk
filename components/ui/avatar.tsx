"use client"

import * as React from "react"
import { Avatar as AvatarPrimitive } from "@base-ui/react/avatar"
import { cn } from "cn"

// FlowDesk avatar (DESIGN.md 1.4, prototype `.av`): 30px circle, initials 11px
// weight 600 in ink on a palette colour, 2px white ring. Sizes sm 24, lg 40.
// Groups overlap by 8px (6px when small). Pass the palette fill as `tone`.

const tones = {
  lilac: "bg-lilac",
  sky: "bg-sky",
  lime: "bg-lime",
  amber: "bg-amber",
  coral: "bg-coral",
  orchid: "bg-orchid",
  mist: "bg-mist",
} as const

export type AvatarTone = keyof typeof tones

function Avatar({
  className,
  size = "default",
  tone = "lilac",
  ...props
}: AvatarPrimitive.Root.Props & {
  size?: "default" | "sm" | "lg"
  tone?: AvatarTone
}) {
  return (
    <AvatarPrimitive.Root
      data-slot="avatar"
      data-size={size}
      className={cn(
        "group/avatar relative flex size-7.5 shrink-0 rounded-full text-ink ring-2 ring-background select-none data-[size=lg]:size-10 data-[size=sm]:size-6 data-[size=sm]:ring-[1.5px]",
        tones[tone],
        className
      )}
      {...props}
    />
  )
}

function AvatarImage({ className, ...props }: AvatarPrimitive.Image.Props) {
  return (
    <AvatarPrimitive.Image
      data-slot="avatar-image"
      className={cn("aspect-square size-full rounded-full object-cover", className)}
      {...props}
    />
  )
}

function AvatarFallback({ className, ...props }: AvatarPrimitive.Fallback.Props) {
  return (
    <AvatarPrimitive.Fallback
      data-slot="avatar-fallback"
      className={cn(
        "flex size-full items-center justify-center rounded-full text-[11px] leading-none font-semibold group-data-[size=lg]/avatar:text-[13px] group-data-[size=sm]/avatar:text-[10px]",
        className
      )}
      {...props}
    />
  )
}

function AvatarBadge({ className, ...props }: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="avatar-badge"
      className={cn(
        "absolute right-0 bottom-0 z-10 inline-flex size-2.5 items-center justify-center rounded-full bg-orchid ring-2 ring-background select-none [&>svg]:hidden",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroup({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group"
      className={cn(
        "group/avatar-group flex -space-x-2 has-data-[size=sm]:-space-x-1.5",
        className
      )}
      {...props}
    />
  )
}

function AvatarGroupCount({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="avatar-group-count"
      className={cn(
        "num relative flex size-7.5 shrink-0 items-center justify-center rounded-full bg-surface-2 text-[11px] font-medium text-ink ring-2 ring-background group-has-data-[size=lg]/avatar-group:size-10 group-has-data-[size=sm]/avatar-group:size-6",
        className
      )}
      {...props}
    />
  )
}

export { Avatar, AvatarImage, AvatarFallback, AvatarGroup, AvatarGroupCount, AvatarBadge }
