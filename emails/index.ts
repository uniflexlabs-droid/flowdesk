import { render } from "@react-email/components"
import { createElement, type ReactElement } from "react"
import type { z } from "zod"

import { TestEmail, testEmailProps, testEmailSubject } from "./test-email"

// Template registry (mvp-plan §2.12: one template per type, each with a plain
// text version). The `email/send` event names a template and carries its props;
// the job validates the props here and renders on the server.

type TemplateDefinition<S extends z.ZodType> = {
  props: S
  subject: (props: z.output<S>) => string
  component: (props: z.output<S>) => ReactElement
}

function define<S extends z.ZodType>(definition: TemplateDefinition<S>) {
  return definition
}

const templates = {
  test: define({ props: testEmailProps, subject: testEmailSubject, component: TestEmail }),
}

export type EmailTemplate = keyof typeof templates
export const EMAIL_TEMPLATES = Object.keys(templates) as [EmailTemplate, ...EmailTemplate[]]

export type RenderedEmail = { subject: string; html: string; text: string }

/** Validates the props for a template and renders subject, HTML and plain text. Throws on bad props. */
export async function renderEmail(template: EmailTemplate, props: unknown): Promise<RenderedEmail> {
  const definition = templates[template]
  const parsed = definition.props.parse(props)
  const element = createElement(definition.component, parsed)
  const [html, text] = await Promise.all([render(element), render(element, { plainText: true })])
  return { subject: definition.subject(parsed), html, text }
}
