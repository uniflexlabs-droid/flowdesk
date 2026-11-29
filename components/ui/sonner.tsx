"use client"

import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

// FlowDesk toast (DESIGN.md 1.4, prototype `#toast`): a black pill at the bottom
// centre with a 16px icon and 500-weight text, gone after about 2.4 s.
// `unstyled` drops Sonner's card look but keeps its stacking and animation.
// FlowDesk is light only, so the theme is fixed.
const iconProps = { className: "size-4", strokeWidth: 1.8 } as const

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      position="bottom-center"
      duration={2400}
      gap={8}
      offset={{ bottom: "calc(24px + env(safe-area-inset-bottom, 0px))" }}
      mobileOffset={{
        bottom: "calc(16px + env(safe-area-inset-bottom, 0px))",
        left: "16px",
        right: "16px",
      }}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon {...iconProps} />,
        info: <InfoIcon {...iconProps} />,
        warning: <TriangleAlertIcon {...iconProps} />,
        error: <CircleAlertIcon {...iconProps} />,
        loading: <Loader2Icon {...iconProps} className="size-4 animate-spin" />,
      }}
      toastOptions={{
        unstyled: true,
        classNames: {
          toast:
            "inset-x-0 mx-auto flex w-fit! max-w-full font-sans items-center gap-2 rounded-full bg-ink px-4.5 py-2.5 text-sm leading-5 font-medium text-primary-foreground",
          icon: "flex size-4 shrink-0 items-center justify-center",
          content: "min-w-0",
          title: "text-pretty",
          description: "text-xs text-mist",
          actionButton:
            "ml-1 cursor-pointer rounded-full bg-primary-foreground px-2.5 py-0.5 text-xs font-semibold text-ink",
          cancelButton:
            "ml-1 cursor-pointer rounded-full px-2.5 py-0.5 text-xs font-semibold text-mist",
        },
      }}
      {...props}
    />
  )
}

export { Toaster }
