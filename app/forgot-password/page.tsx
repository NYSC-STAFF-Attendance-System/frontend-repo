"use client";

import Link from "next/link";
import { use } from "react";
import { useForgotPassword } from "./use-forgot-password";
import { BrandLockup } from "@/components/brand";
import { Field } from "@/components/field";
import { Screen } from "@/components/screen";
import { Button } from "@/components/ui/button";

/**
 * /forgot-password
 *
 * ?for=admin asks for a dashboard reset and returns to /admin/login; anything
 * else is a staff reset. Read through the page props rather than
 * useSearchParams, so no Suspense split is needed.
 */
export default function ForgotPasswordPage({ searchParams }: PageProps<"/forgot-password">) {
  const audience = use(searchParams).for === "admin" ? "admin" : "staff";
  const signInPath = audience === "admin" ? "/admin/login" : "/login";
  const { email, setEmail, submitting, fieldError, formError, sent, submit } =
    useForgotPassword(audience);

  if (sent) {
    return (
      <Screen>
        <BrandLockup align="start" className="mb-8" />
        <h1 className="text-2xl font-semibold text-foreground">Check your email</h1>
        {/* Worded so it is true whether or not the address exists. Confirming
            which addresses are registered would turn this form into a way to
            find out who works here. */}
        <p className="mt-2 text-sm text-muted-foreground">
          If <span className="font-medium text-foreground">{email.trim()}</span> is
          registered, we have sent a link for setting a new password. It expires
          after a short time.
        </p>
        <Button render={<Link href={signInPath} />} nativeButton={false} size="xl" className="mt-8 w-full">
          Back to sign in
        </Button>
      </Screen>
    );
  }

  return (
    <Screen>
      <BrandLockup align="start" className="mb-8" />
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Reset your password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {audience === "admin"
            ? "Enter the email you sign in to the dashboard with and we will send you a link."
            : "Enter the email on your staff record and we will send you a link."}
        </p>
      </header>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field
          label="Email address"
          name="email"
          type="email"
          inputMode="email"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          error={fieldError}
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect="off"
          disabled={submitting}
        />

        {formError ? (
          <p
            role="alert"
            className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
          >
            {formError}
          </p>
        ) : null}

        <Button type="submit" size="xl" disabled={submitting} className="mt-1 w-full">
          {submitting ? "Sending..." : "Send reset link"}
        </Button>
      </form>

      <p className="mt-6 text-sm text-muted-foreground">
        Remembered it?{" "}
        <Link href={signInPath} className="text-primary underline-offset-4 hover:underline">
          Sign in
        </Link>
      </p>
    </Screen>
  );
}
