// Allowed: jobs may use the secret-key client (mvp-plan §2.6).
import { createAdminClient } from "@/lib/admin"

export const client = createAdminClient
