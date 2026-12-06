# ADR-0009: Client portal on paths now, custom domains later

**Status:** Accepted · 2026-12-05 (closes Q-05; supersedes the 2026-11-30 STATE line "client portal on its own subdomain")

## Context

The 2026-11-30 decision put the client portal on its own subdomain (`client.<site>`), so clients would get a completely different view: shared files, approvals, messages. Q-05 then asked whether the two hosts share one session, and how routing, email links and previews would work.

A different view doesn't need a different host. Each route tree has its own layout, so `/w/<handle>/portal` can show nothing of the studio. Guards (`requireClient`, `requireMember`) and row-level security keep clients to their own data whatever the URL. The real reason for another host is white-label. Pricing has partial white-label (`branding.portal`, `branding.remove`: the studio's logo, colours and no "Made with FlowDesk") in the MVP, and full white-label with the studio's own domain later (pricing §7). A browser never shares cookies between a studio's domain and ours, so separate sessions are unavoidable there anyway.

## Decision

- The portal lives at `/w/<handle>/portal` on the app's domain, with its own layout (U14). `client.<site>` is not built.
- Sessions are host-only cookies; there is no shared cookie domain. That is already how sessions work.
- Partial white-label (logo, colours, no FlowDesk mark) is U14's branding on the same URL.
- Full white-label custom domains (`portal.studio.com`) are a later unit and a pricing feature key. It needs:
  - its own session per host, with a portal sign-in page inside the portal tree (`/w/<handle>/portal/sign-in`, served as `/sign-in` on a custom domain);
  - Proxy looking up the host (custom domain → workspace) and rewriting to `/w/<handle>/portal/…`;
  - portal sign-in and invite emails sent by the app (`generateLink`, a trusted flow, through Resend with the studio's branding) so links point at the right host;
  - email sign-in links only on custom domains (Google needs every redirect URL registered ahead);
  - domain set-up and verification (Vercel domains API, DNS check), and the studio's own sending domain.
- From U14, every portal link (in-app and in email) is built by one helper (`portalUrl(workspace, path)`), and portal pages never link to `/auth/*` or studio routes directly, so a custom domain is a Proxy rewrite and a URL change, not a portal rewrite.

## Consequences

- One site URL (`NEXT_PUBLIC_SITE_URL`) is enough until custom domains. Vercel previews keep working.
- A person who is staff in one studio and a client of a white-labelled one signs in separately on that studio's domain.
- `pricing-and-entitlements.md` needs a feature key for custom domains when they are priced.
