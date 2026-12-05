"use client"

import { useState } from "react"
import {
  ArrowRightIcon,
  CopyIcon,
  LayoutListIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  SearchIcon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert"
import { Avatar, AvatarFallback, AvatarGroup, AvatarGroupCount } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Combobox,
  ComboboxContent,
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "@/components/ui/combobox"
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog"
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuShortcut,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { Input } from "@/components/ui/input"
import { InputGroup, InputGroupAddon, InputGroupInput } from "@/components/ui/input-group"
import { Label } from "@/components/ui/label"
import { Popover, PopoverContent, PopoverDescription, PopoverTitle, PopoverTrigger } from "@/components/ui/popover"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { SegmentedControl } from "@/components/ui/segmented-control"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Separator } from "@/components/ui/separator"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Textarea } from "@/components/ui/textarea"
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip"

// Every U02 primitive in every state (mvp-plan §4.2, DESIGN.md 1.6). Dev only.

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

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-2 sm:grid-cols-[140px_1fr] sm:items-center">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <div className="flex flex-wrap items-center gap-3">{children}</div>
    </div>
  )
}

const workTypes = [
  { value: "design", label: "Brand design" },
  { value: "web", label: "Website build" },
  { value: "video", label: "Video edit" },
  { value: "retainer", label: "Monthly retainer" },
]

const clients = ["Acme Studio", "Bluebird Foods", "Chai Point Cafe", "Deccan Prints", "Evergreen Realty"]

export function Primitives() {
  const [view, setView] = useState<"list" | "board" | "calendar">("list")
  const [kind, setKind] = useState<"business" | "freelancer">("business")
  const [teamSize, setTeamSize] = useState<"2-5" | "6-10" | "11-20" | "21-50" | "50+" | null>(null)
  const [portal, setPortal] = useState(true)

  return (
    <TooltipProvider>
      <Section id="buttons" title="Button">
        <Row label="Variants">
          <Button>
            New invoice <ArrowRightIcon strokeWidth={1.8} />
          </Button>
          <Button variant="outline">Outline</Button>
          <Button variant="secondary">Secondary</Button>
          <Button variant="ghost">Ghost</Button>
          <Button variant="destructive">Delete client</Button>
          <Button variant="link">Link in violet</Button>
        </Row>
        <Row label="Sizes">
          <Button size="sm">Small</Button>
          <Button>Default</Button>
          <Button size="lg">Large (portal)</Button>
          <Button size="icon" variant="outline" aria-label="Add">
            <PlusIcon strokeWidth={1.8} />
          </Button>
          <Button size="icon-sm" variant="ghost" aria-label="Edit">
            <PencilIcon strokeWidth={1.8} />
          </Button>
        </Row>
        <Row label="Disabled">
          <Button disabled>Primary</Button>
          <Button variant="outline" disabled>
            Outline
          </Button>
          <Button variant="ghost" disabled>
            Ghost
          </Button>
        </Row>
        <Row label="Loading">
          <Button loading>Saving</Button>
          <Button variant="outline" loading>
            Sending
          </Button>
        </Row>
      </Section>

      <Section id="inputs" title="Input, Textarea, Input group">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="sg-name">Client name</Label>
            <Input id="sg-name" placeholder="Acme Studio" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-filled">Filled</Label>
            <Input id="sg-filled" defaultValue="Bluebird Foods" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-error">With an error</Label>
            <Input id="sg-error" defaultValue="not-an-email" aria-invalid="true" aria-describedby="sg-error-msg" />
            <p id="sg-error-msg" className="text-xs text-bad-ink">
              Enter an email like name@studio.in
            </p>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-disabled">Disabled</Label>
            <Input id="sg-disabled" defaultValue="Locked after issue" disabled />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-readonly">Read only</Label>
            <Input id="sg-readonly" defaultValue="INV-0042" readOnly className="num" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-search">Search (pill)</Label>
            <InputGroup shape="pill">
              <InputGroupAddon>
                <SearchIcon strokeWidth={1.8} />
              </InputGroupAddon>
              <InputGroupInput id="sg-search" placeholder="Search" />
              <InputGroupAddon align="inline-end">
                <kbd>⌘K</kbd>
              </InputGroupAddon>
            </InputGroup>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-amount">Input group with text</Label>
            <InputGroup>
              <InputGroupAddon>₹</InputGroupAddon>
              <InputGroupInput id="sg-amount" inputMode="decimal" placeholder="0" className="num" />
            </InputGroup>
          </div>
          <div className="grid gap-2 md:col-span-2">
            <Label htmlFor="sg-notes">Notes</Label>
            <Textarea id="sg-notes" placeholder="What did you agree on the call?" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-notes-error">Textarea with an error</Label>
            <Textarea id="sg-notes-error" aria-invalid="true" defaultValue="Too short" />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-notes-disabled">Textarea disabled</Label>
            <Textarea id="sg-notes-disabled" disabled defaultValue="Signed scopes can't change." />
          </div>
        </div>
      </Section>

      <Section id="select" title="Select and Combobox">
        <div className="grid gap-5 md:grid-cols-2">
          <div className="grid gap-2">
            <Label id="sg-select-label">Type of work</Label>
            <Select items={workTypes} defaultValue="web">
              <SelectTrigger aria-labelledby="sg-select-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {workTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label id="sg-select-disabled-label">Select disabled</Label>
            <Select items={workTypes} defaultValue="design" disabled>
              <SelectTrigger aria-labelledby="sg-select-disabled-label">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {workTypes.map((type) => (
                  <SelectItem key={type.value} value={type.value}>
                    {type.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-client">Client (combobox)</Label>
            <Combobox items={clients}>
              <ComboboxInput id="sg-client" placeholder="Search clients" showClear />
              <ComboboxContent>
                <ComboboxEmpty>No clients match</ComboboxEmpty>
                <ComboboxList>
                  {(client: string) => (
                    <ComboboxItem key={client} value={client}>
                      {client}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="sg-client-disabled">Combobox disabled</Label>
            <Combobox items={clients} disabled>
              <ComboboxInput id="sg-client-disabled" placeholder="Search clients" disabled />
              <ComboboxContent>
                <ComboboxList>
                  {(client: string) => (
                    <ComboboxItem key={client} value={client}>
                      {client}
                    </ComboboxItem>
                  )}
                </ComboboxList>
              </ComboboxContent>
            </Combobox>
          </div>
        </div>
      </Section>

      <Section id="choices" title="Checkbox, Radio, Switch, Segmented control, Tabs">
        <Row label="Checkbox">
          <Label className="flex items-center gap-2 text-sm font-normal text-body">
            <Checkbox defaultChecked /> Send a copy to me
          </Label>
          <Label className="flex items-center gap-2 text-sm font-normal text-body">
            <Checkbox /> Unchecked
          </Label>
          <Label className="flex items-center gap-2 text-sm font-normal text-muted-foreground">
            <Checkbox disabled /> Disabled
          </Label>
          <Label className="flex items-center gap-2 text-sm font-normal text-body">
            <Checkbox aria-invalid="true" /> With an error
          </Label>
        </Row>
        <Row label="Radio">
          <RadioGroup defaultValue="monthly" aria-label="Billing cycle" className="flex w-auto flex-wrap gap-5">
            <Label className="flex items-center gap-2 text-sm font-normal text-body">
              <RadioGroupItem value="monthly" /> Monthly
            </Label>
            <Label className="flex items-center gap-2 text-sm font-normal text-body">
              <RadioGroupItem value="quarterly" /> Quarterly
            </Label>
            <Label className="flex items-center gap-2 text-sm font-normal text-muted-foreground">
              <RadioGroupItem value="yearly" disabled /> Yearly (disabled)
            </Label>
          </RadioGroup>
        </Row>
        <Row label="Switch">
          <Label className="flex items-center gap-2 text-sm font-normal text-body">
            <Switch checked={portal} onCheckedChange={setPortal} /> Show in client portal
          </Label>
          <Label className="flex items-center gap-2 text-sm font-normal text-muted-foreground">
            <Switch disabled /> Disabled
          </Label>
          <Label className="flex items-center gap-2 text-sm font-normal text-muted-foreground">
            <Switch disabled defaultChecked /> Disabled on
          </Label>
        </Row>
        <Row label="Segmented, 2">
          <SegmentedControl
            label="Workspace type"
            value={kind}
            onChange={setKind}
            className="w-full max-w-sm"
            options={[
              { value: "business", label: "Business" },
              { value: "freelancer", label: "Freelancer" },
            ]}
          />
        </Row>
        <Row label="Segmented, 3">
          <SegmentedControl
            label="View"
            value={view}
            onChange={setView}
            className="w-full max-w-md"
            options={[
              { value: "list", label: "List", icon: <LayoutListIcon strokeWidth={1.8} /> },
              { value: "board", label: "Board" },
              { value: "calendar", label: "Calendar" },
            ]}
          />
        </Row>
        <Row label="Segmented, 5, none chosen">
          <SegmentedControl
            label="Team size"
            value={teamSize}
            onChange={setTeamSize}
            className="w-full max-w-md"
            options={[
              { value: "2-5", label: "2–5" },
              { value: "6-10", label: "6–10" },
              { value: "11-20", label: "11–20" },
              { value: "21-50", label: "21–50" },
              { value: "50+", label: "50+" },
            ]}
          />
        </Row>
        <Row label="Segmented, disabled">
          <SegmentedControl
            label="View (disabled)"
            value="list"
            onChange={() => {}}
            disabled
            className="w-full max-w-sm"
            options={[
              { value: "list", label: "List" },
              { value: "board", label: "Board" },
            ]}
          />
        </Row>
        <Row label="Tabs">
          <Tabs defaultValue="overview" className="w-full max-w-md">
            <TabsList>
              <TabsTrigger value="overview">Overview</TabsTrigger>
              <TabsTrigger value="tasks">Tasks</TabsTrigger>
              <TabsTrigger value="files">Files</TabsTrigger>
            </TabsList>
            <TabsContent value="overview" className="pt-3 text-sm text-muted-foreground">
              Overview panel
            </TabsContent>
            <TabsContent value="tasks" className="pt-3 text-sm text-muted-foreground">
              Tasks panel
            </TabsContent>
            <TabsContent value="files" className="pt-3 text-sm text-muted-foreground">
              Files panel
            </TabsContent>
          </Tabs>
        </Row>
      </Section>

      <Section id="badges" title="Badge and Avatar">
        <Row label="Badge tones">
          <Badge tone="neutral">Draft</Badge>
          <Badge tone="info">Sent</Badge>
          <Badge tone="good">Paid</Badge>
          <Badge tone="warn">Due soon</Badge>
          <Badge tone="bad">Overdue</Badge>
          <Badge tone="accent">Awaiting sign-off</Badge>
          <Badge tone="ink">New</Badge>
        </Row>
        <Row label="Avatar">
          <Avatar tone="lilac">
            <AvatarFallback>PS</AvatarFallback>
          </Avatar>
          <Avatar tone="sky" size="sm">
            <AvatarFallback>RK</AvatarFallback>
          </Avatar>
          <Avatar tone="lime" size="lg">
            <AvatarFallback>AM</AvatarFallback>
          </Avatar>
          <AvatarGroup>
            <Avatar tone="amber">
              <AvatarFallback>NV</AvatarFallback>
            </Avatar>
            <Avatar tone="coral">
              <AvatarFallback>SG</AvatarFallback>
            </Avatar>
            <Avatar tone="orchid">
              <AvatarFallback>TJ</AvatarFallback>
            </Avatar>
            <AvatarGroupCount>+4</AvatarGroupCount>
          </AvatarGroup>
        </Row>
      </Section>

      <Section id="overlays" title="Tooltip, Popover, Dropdown menu, Dialog, Sheet, Toast">
        <Row label="Tooltip">
          <Tooltip>
            <TooltipTrigger render={<Button variant="outline" size="icon" aria-label="Copy link" />}>
              <CopyIcon strokeWidth={1.8} />
            </TooltipTrigger>
            <TooltipContent>Copy link</TooltipContent>
          </Tooltip>
        </Row>
        <Row label="Popover">
          <Popover>
            <PopoverTrigger render={<Button variant="outline" />}>Plan and seats</PopoverTrigger>
            <PopoverContent>
              <PopoverTitle>Studio plan</PopoverTitle>
              <PopoverDescription>3 of 5 seats used. Plenty left.</PopoverDescription>
            </PopoverContent>
          </Popover>
        </Row>
        <Row label="Dropdown menu">
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="icon" aria-label="More actions" />}>
              <MoreHorizontalIcon strokeWidth={1.8} />
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuGroup>
                <DropdownMenuLabel>Invoice</DropdownMenuLabel>
                <DropdownMenuItem>
                  <PencilIcon strokeWidth={1.8} /> Edit draft
                  <DropdownMenuShortcut>E</DropdownMenuShortcut>
                </DropdownMenuItem>
                <DropdownMenuItem>
                  <CopyIcon strokeWidth={1.8} /> Duplicate
                </DropdownMenuItem>
                <DropdownMenuItem disabled>Send reminder (disabled)</DropdownMenuItem>
              </DropdownMenuGroup>
              <DropdownMenuSeparator />
              <DropdownMenuCheckboxItem defaultChecked>Show in portal</DropdownMenuCheckboxItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive">
                <Trash2Icon strokeWidth={1.8} /> Delete draft
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </Row>
        <Row label="Dialog">
          <Dialog>
            <DialogTrigger render={<Button variant="outline" />}>Open dialog</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Archive this client?</DialogTitle>
                <DialogDescription>
                  Their projects and invoices stay. You can restore the client from Settings.
                </DialogDescription>
              </DialogHeader>
              <DialogFooter>
                <DialogClose render={<Button variant="ghost" />}>Cancel</DialogClose>
                <DialogClose render={<Button />}>Archive client</DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </Row>
        <Row label="Sheet">
          <Sheet>
            <SheetTrigger render={<Button variant="outline" />}>Open detail panel</SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Homepage design</SheetTitle>
                <SheetDescription>Bluebird Foods · Website build</SheetDescription>
              </SheetHeader>
              <div className="grid gap-3 px-6 text-sm">
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Status</span>
                  <Badge tone="accent">Waiting for client</Badge>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-muted-foreground">Due</span>
                  <span className="num">09 Dec 2026</span>
                </div>
              </div>
              <SheetFooter>
                <SheetClose render={<Button variant="ghost" />}>Close</SheetClose>
                <Button>Mark complete</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
          <Sheet>
            <SheetTrigger render={<Button variant="ghost" />}>Open menu drawer</SheetTrigger>
            <SheetContent side="left">
              <SheetHeader>
                <SheetTitle>Menu</SheetTitle>
                <SheetDescription>The mobile navigation drawer.</SheetDescription>
              </SheetHeader>
            </SheetContent>
          </Sheet>
        </Row>
        <Row label="Toast">
          <Button variant="outline" onClick={() => toast.success("Invoice sent")}>
            Show toast
          </Button>
        </Row>
      </Section>

      <Section id="feedback" title="Alert, Card, Skeleton, Separator">
        <div className="grid gap-3 md:grid-cols-2">
          <Alert tone="neutral">
            <AlertTitle>Neutral</AlertTitle>
            <AlertDescription>Your draft is saved.</AlertDescription>
          </Alert>
          <Alert tone="info">
            <AlertTitle>Info</AlertTitle>
            <AlertDescription>The client opened the invoice.</AlertDescription>
          </Alert>
          <Alert tone="success">
            <AlertTitle>Success</AlertTitle>
            <AlertDescription>Payment recorded.</AlertDescription>
          </Alert>
          <Alert tone="error">
            <AlertTitle>Error</AlertTitle>
            <AlertDescription>We couldn&apos;t save. Try again.</AlertDescription>
          </Alert>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>Card</CardTitle>
              <CardDescription>White, 1px line border, 18px radius, no shadow.</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-body">Card content</CardContent>
          </Card>
          <div role="status" aria-label="Loading example" className="grid content-start gap-3 rounded-card border border-line p-5">
            <Skeleton className="h-5 w-1/3" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-4 w-4/5" />
            <Separator className="my-1" />
            <div className="flex items-center gap-3">
              <Skeleton className="size-7.5 rounded-full" />
              <Skeleton className="h-4 w-1/2" />
            </div>
          </div>
        </div>
      </Section>
    </TooltipProvider>
  )
}
