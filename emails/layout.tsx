import { Body, Button, Container, Head, Hr, Html, Preview, Section, Text } from "@react-email/components"
import type { ReactNode } from "react"

import { APP_NAME, COMPANY_NAME } from "@/lib/brand"

import { emailTheme as t } from "./theme"

// The base layout every app email uses (mvp-plan §2.12, U05): the studio's name
// on top (the app name when there is none), the body, and a footer. Light, no
// images, no shadows or gradients. The plain-text version is generated from the
// same markup by renderEmail() in emails/index.ts.

export type EmailLayoutProps = {
  /** Shown in the inbox preview line. */
  preview: string
  studioName?: string | undefined
  children: ReactNode
}

export function EmailLayout({ preview, studioName, children }: EmailLayoutProps) {
  return (
    <Html lang="en">
      <Head />
      <Preview>{preview}</Preview>
      <Body style={{ margin: 0, padding: "24px 12px", backgroundColor: t.surface2, fontFamily: t.font, color: t.ink }}>
        <Container
          style={{
            maxWidth: "560px",
            margin: "0 auto",
            padding: "32px",
            backgroundColor: t.surface,
            border: `1px solid ${t.line}`,
            borderRadius: t.radiusCard,
          }}
        >
          <Text style={{ margin: "0 0 24px", fontSize: "15px", fontWeight: 600, lineHeight: "22px" }}>
            {studioName?.trim() || APP_NAME}
          </Text>
          <Section>{children}</Section>
          <Hr style={{ margin: "32px 0 16px", borderColor: t.line }} />
          <Text style={{ margin: 0, fontSize: "12px", lineHeight: "18px", color: t.muted }}>
            {`Sent with ${APP_NAME} by ${COMPANY_NAME}`}
          </Text>
        </Container>
      </Body>
    </Html>
  )
}

/** Body paragraph in the layout's type scale. */
export function EmailText({ children }: { children: ReactNode }) {
  return <Text style={{ margin: "0 0 16px", fontSize: "14px", lineHeight: "22px", color: t.ink }}>{children}</Text>
}

/** The one call to action, as a pill button (matches supabase/templates/*.html). */
export function EmailButton({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Section style={{ margin: "8px 0 16px" }}>
      <Button
        href={href}
        style={{
          display: "inline-block",
          padding: "12px 22px",
          fontSize: "14px",
          lineHeight: "20px",
          fontWeight: 600,
          color: t.surface,
          backgroundColor: t.ink,
          textDecoration: "none",
          borderRadius: t.radiusPill,
        }}
      >
        {children}
      </Button>
    </Section>
  )
}
