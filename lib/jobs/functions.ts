import "server-only"

import { lapseTrialsJob } from "./lapse-trials"
import { sendEmailJob } from "./send-email"
import { sweepRateLimitsJob } from "./sweep-rate-limits"

// Every Inngest function the app serves (app/api/inngest/route.ts). Module jobs
// live in modules/<x>/jobs/ and are added here through the module's index.ts.

export const functions = [sendEmailJob, sweepRateLimitsJob, lapseTrialsJob]
