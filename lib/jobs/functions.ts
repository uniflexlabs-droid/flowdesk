import "server-only"

import { lapseTrialsJob } from "./lapse-trials"
import { sendEmailJob } from "./send-email"
import { sweepRateLimitsJob } from "./sweep-rate-limits"

// The platform's Inngest functions (app/api/inngest/route.ts). Module jobs
// live in modules/<x>/jobs/ and are added in app/api/inngest/route.ts through
// the module's server.ts (lib/ never imports modules/).

export const functions = [sendEmailJob, sweepRateLimitsJob, lapseTrialsJob]
