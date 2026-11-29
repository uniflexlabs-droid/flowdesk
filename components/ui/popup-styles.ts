// Shared look for everything that floats (DESIGN.md 1.4 "Select, Combobox,
// Dropdown menu, Popover, Command"): white, 1px line border, row radius, the
// one popover shadow. Items: rounded-lg, surface-2 on hover or keyboard
// highlight, lilac at 30% when selected.

export const popupSurface =
  "rounded-row border border-line bg-popover text-popover-foreground shadow-pop outline-none"

/** Open and close motion for popups, keyed to Base UI's data-open/data-closed. */
export const popupMotion =
  "origin-(--transform-origin) duration-300 ease-flow data-open:animate-in data-open:fade-in-0 data-open:zoom-in-95 data-closed:animate-out data-closed:fade-out-0 data-closed:zoom-out-95"

export const popupItem =
  "relative flex w-full cursor-pointer items-center gap-2 rounded-lg px-2.5 py-2 text-sm leading-5 text-ink outline-none select-none data-highlighted:bg-surface-2 data-disabled:pointer-events-none data-disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4"

export const popupItemSelected = "data-selected:bg-lilac/30"

export const popupLabel = "px-2.5 pt-2 pb-1 text-[11px] leading-4 font-semibold tracking-[.04em] text-muted-foreground uppercase"

export const popupSeparator = "-mx-1 my-1 h-px bg-line"
