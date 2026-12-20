import { render } from "@react-email/components"
import { createElement, type ReactElement } from "react"
import type { z } from "zod"

import { MemberInviteEmail, memberInviteProps, memberInviteSubject } from "./member-invite"
import { TestEmail, testEmailProps, testEmailSubject } from "./test-email"
import { TrialEndedEmail, trialEndedProps, trialEndedSubject } from "./trial-ended"

// Template registry (mvp-plan §2.12: one template per type, each with a plain
// text version). The `email/send` event names a template and carries its props;
// the job validates the props here and renders on the server.

type TemplateDefinition<P extends object> = {
  props: z.ZodType<P>
  subject: (props: P) => string
  component: (props: P) => ReactElement
}

type BuiltEmail = { subject: string; element: ReactElement }

/** Keeps each template's props and component paired, so the registry can hold many types. */
function define<P extends object>(definition: TemplateDefinition<P>): (props: unknown) => BuiltEmail {
  return (props) => {
    const parsed = definition.props.parse(props)
    return { subject: definition.subject(parsed), element: createElement(definition.component, parsed) }
  }
}

const templates = {
  test: define({ props: testEmailProps, subject: testEmailSubject, component: TestEmail }),
  "trial-ended": define({ props: trialEndedProps, subject: trialEndedSubject, component: TrialEndedEmail }),
  "member-invite": define({ props: memberInviteProps, subject: memberInviteSubject, component: MemberInviteEmail }),
}

export type EmailTemplate = keyof typeof templates
export const EMAIL_TEMPLATES = Object.keys(templates) as [EmailTemplate, ...EmailTemplate[]]

export type RenderedEmail = { subject: string; html: string; text: string }

/** Validates the props for a template and renders subject, HTML and plain text. Throws on bad props. */
export async function renderEmail(template: EmailTemplate, props: unknown): Promise<RenderedEmail> {
  const { subject, element } = templates[template](props)
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
  return { subject, html, text }
}
