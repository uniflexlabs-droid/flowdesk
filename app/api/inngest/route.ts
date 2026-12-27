import { serve } from "inngest/next"

import { inngest } from "@/lib/jobs/client"
import { functions } from "@/lib/jobs/functions"
import { purgeWorkspacesJob } from "@/modules/settings/server"

// Inngest calls this route to register and run functions (mvp-plan §2.11).
// Requests are signed with INNGEST_SIGNING_KEY outside dev mode. The platform's
// jobs come from lib/jobs; module jobs from each module's server.ts.

export const { GET, POST, PUT } = serve({ client: inngest, functions: [...functions, purgeWorkspacesJob] })
