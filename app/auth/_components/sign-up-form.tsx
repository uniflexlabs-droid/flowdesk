"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { buttonVariants } from "@/components/ui/button";
import { signUp } from "@/app/auth/actions";
import { AUTH_COPY } from "@/lib/auth/errors";
import {
  email as emailSchema,
  signUpSchema,
  type SignUpOutput,
} from "@/lib/auth/schemas";

import { AuthCard } from "./auth-card";
import { Divider } from "./divider";
import { EmailCodeRequest } from "./email-code-request";
import { FormAlert } from "./form-alert";
import { FormField } from "@/components/flowdesk/form-field";
import { GOOGLE_AUTH_ENABLED, GoogleButton } from "./google-button";
import type { InvitedSignIn } from "./invited-email";
import { INVITED_HINT } from "./login-form";
import { PasswordField } from "./password-field";
import { SubmitButton } from "./submit-button";
import {
  TURNSTILE_ENABLED,
  Turnstile,
  type TurnstileHandle,
} from "./turnstile";
import { useAuthSubmit, type FormBanner } from "./use-auth-submit";

const LINK_CLASS =
  "font-semibold text-violet underline-offset-4 hover:underline";

/**
 * Create an account (PG-01 §5 step 1): the method only. Name and workspace are
 * asked on /onboarding after the email is confirmed.
 */
export function SignUpForm({
  next,
  invited,
  oauthFailed,
}: {
  next?: string;
  /** Creating an account to accept an invite: its email, locked (PG-02 §5.3). */
  invited?: InvitedSignIn;
  oauthFailed?: boolean;
}) {
  const form = useForm({
    resolver: zodResolver(signUpSchema),
    mode: "onTouched",
    reValidateMode: "onChange",
    defaultValues: { email: invited?.email ?? "", password: "", next },
  });

  const turnstile = useRef<TurnstileHandle>(null);
  const [captchaToken, setCaptchaToken] = useState<string | null>(null);
  const [linkPending, setLinkPending] = useState(false);

  const submit = useAuthSubmit(form, async (values: SignUpOutput) => {
    const token = requireCaptcha();
    if (token === null) return;
    const result = await signUp({ ...values, captchaToken: token });
    turnstile.current?.reset();
    return result;
  });
  const busy = submit.pending || linkPending;

  const initialBanner: FormBanner | null = oauthFailed
    ? { message: AUTH_COPY.oauthSignUpFailed, tone: "error" }
    : null;
  const banner = submit.banner ?? initialBanner;

  /** The Turnstile token, undefined when Turnstile is off, null (with a banner) when missing. */
  function requireCaptcha(): string | null | undefined {
    if (!TURNSTILE_ENABLED) return undefined;
    if (captchaToken) return captchaToken;
    submit.setBanner({ message: AUTH_COPY.captchaRequired, tone: "info" });
    return null;
  }

  const loginHref = next
    ? `/auth/login?next=${encodeURIComponent(next)}`
    : "/auth/login";

  return (
    <AuthCard
      title="Create your account"
      description="Free to start. No card needed."
    >
      {banner ? (
        <FormAlert
          tone={banner.tone}
          message={banner.message}
          autoFocus={Boolean(submit.banner)}
        />
      ) : null}

      <form
        noValidate
        onSubmit={submit.onSubmit}
        aria-busy={busy}
        className="grid gap-5.5"
      >
        <FormField
          form={form}
          name="email"
          label="Work email"
          type="email"
          autoComplete="email"
          inputMode="email"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="name@company.in"
          readOnly={busy || Boolean(invited)}
          hint={invited ? INVITED_HINT : undefined}
        />
        <PasswordField
          form={form}
          name="password"
          autoComplete="new-password"
          showStrength
          readOnly={busy}
        />

        <Turnstile ref={turnstile} action="sign-up" onToken={setCaptchaToken} />

        <SubmitButton
          pending={submit.pending}
          label="Create account"
          pendingLabel="Creating account…"
          arrow
        />
      </form>

      <Divider />
      <div className="grid gap-3">
        {GOOGLE_AUTH_ENABLED ? (
          <GoogleButton
            next={invited?.googleNext ?? next}
            from="sign-up"
            disabled={busy}
          />
        ) : null}
        <EmailCodeRequest
          createUser
          next={next}
          disabled={busy}
          onBanner={submit.setBanner}
          onPendingChange={setLinkPending}
          getCaptchaToken={requireCaptcha}
          onRequestDone={() => turnstile.current?.reset()}
          getValidEmail={async () => {
            form.clearErrors();
            const valid = await form.trigger("email", { shouldFocus: true });
            return valid ? emailSchema.parse(form.getValues("email")) : null;
          }}
          onEmailError={(message) =>
            form.setError(
              "email",
              { type: "server", message },
              { shouldFocus: true },
            )
          }
        />
      </div>

      {/* /terms and /privacy 404 until they exist (SU-AS-02, before public sign-up). */}
      <p className="text-muted-foreground text-xs leading-4.5">
        By continuing, you agree to the{" "}
        <Link href="/terms" className={LINK_CLASS}>
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className={LINK_CLASS}>
          Privacy Policy
        </Link>
        .
      </p>

      <p className="text-muted-foreground text-sm">
        Already have an account?{" "}
        <Link
          href={loginHref}
          className={buttonVariants({ variant: "link", className: "text-sm" })}
        >
          Sign in
        </Link>
      </p>
    </AuthCard>
  );
}
