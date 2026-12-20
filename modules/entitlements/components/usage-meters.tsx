"use client"

import { Progress, ProgressLabel, ProgressValue } from "@/components/ui/progress"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

import { getEntitlement, usageLevel, usagePercent, type Entitlements } from "../domain/entitlements"
import { METER_KEYS, meterLabel, usageText, type MeterKey } from "../domain/usage"

// Settings › Plan usage (U10, EN-03): one meter per limit the plan includes,
// counted live. Unlimited limits show the count with an empty track.

const TONES = { ok: "violet", warning: "warning", full: "full" } as const

/** The meters the plan has: a limit switched off on the plan isn't shown. */
export function shownMeters(ents: Entitlements): MeterKey[] {
  return METER_KEYS.filter((key) => ents[key] && getEntitlement(ents, key).enabled)
}

export function UsageMeters({ entitlements }: { entitlements: Entitlements }) {
  const keys = shownMeters(entitlements)
  return (
    <Card role="region" aria-labelledby="usage-title">
      <CardHeader className="border-b">
        <CardTitle>
          <h2 id="usage-title">Usage</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="grid gap-5">
        {keys.map((key) => {
          const percent = usagePercent(entitlements, key)
          return (
            <Progress
              key={key}
              data-testid="usage-meter"
              data-key={key}
              value={percent ?? 0}
              tone={TONES[usageLevel(entitlements, key)]}
              getAriaValueText={() => `${meterLabel(key)}: ${usageText(entitlements, key)}`}
            >
              <ProgressLabel>{meterLabel(key)}</ProgressLabel>
              <ProgressValue>{() => usageText(entitlements, key)}</ProgressValue>
            </Progress>
          )
        })}
      </CardContent>
    </Card>
  )
}
