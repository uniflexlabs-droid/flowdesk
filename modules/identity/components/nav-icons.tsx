import {
  BookOpenIcon,
  BriefcaseIcon,
  CircleCheckBigIcon,
  FileSignatureIcon,
  FileTextIcon,
  FolderIcon,
  FolderKanbanIcon,
  LayoutDashboardIcon,
  LayersIcon,
  ListChecksIcon,
  type LucideIcon,
  MagnetIcon,
  ReceiptIcon,
  ReceiptIndianRupeeIcon,
  SettingsIcon,
  UsersIcon,
  WalletIcon,
} from "lucide-react"

import type { NavIcon } from "../domain/navigation"

// The nearest Lucide icon for each sidebar item (DESIGN.md 2, Icons).
export const NAV_ICONS: Record<NavIcon, LucideIcon> = {
  dashboard: LayoutDashboardIcon,
  "my-work": CircleCheckBigIcon,
  clients: UsersIcon,
  leads: MagnetIcon,
  catalog: LayersIcon,
  "price-cards": BookOpenIcon,
  quotes: FileTextIcon,
  contracts: FileSignatureIcon,
  scopes: BriefcaseIcon,
  projects: FolderKanbanIcon,
  tasks: ListChecksIcon,
  invoices: ReceiptIndianRupeeIcon,
  payments: WalletIcon,
  expenses: ReceiptIcon,
  docs: FolderIcon,
  settings: SettingsIcon,
}
