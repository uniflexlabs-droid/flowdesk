import { redirect } from "next/navigation"

// The app lives under /auth and (from U09) /w/<handle>; there is no landing page.
export default function Root() {
  redirect("/auth/login")
}
