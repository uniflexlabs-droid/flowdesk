"use client"

import { BriefcaseIcon, GlobeIcon } from "lucide-react"

import { SegmentedControl } from "@/components/ui/segmented-control"

export type SignInRole = "workspace" | "client"

/** Login page role switch. It only changes copy and emphasis, never access. */
export function RoleSwitch({
  value,
  onChange,
}: {
  value: SignInRole
  onChange: (value: SignInRole) => void
}) {
  return (
    <SegmentedControl
      label="Sign in as"
      value={value}
      onChange={onChange}
      options={[
        { value: "workspace", label: "Workspace", icon: <BriefcaseIcon strokeWidth={1.8} /> },
        { value: "client", label: "Client", icon: <GlobeIcon strokeWidth={1.8} /> },
      ]}
    />
  )
}
