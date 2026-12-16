"use client";

import Link from "next/link";
import { Field } from "@/components/field";
import { Button } from "@/components/ui/button";
import {
  signInPathFor,
  useResetPasswordForm,
  useResetPasswordLink,
  type ResetPasswordLink,
} from "./use-reset-password";

/**
 * Reads the link, then hands a complete one to the form below.
 *
 * Splitting it this way is what avoids a cast: inside ResetPasswordForm the
 * uid, token and role are plainly strings, because a component that receives
 * the link cannot be rendered without them.
 */
export function ResetPasswordView() {
  const link = useResetPasswordLink();

  if (!link) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-foreground">That link is not valid</h1>
          <p className="text-sm text-muted-foreground">
            Open the link directly from your email, or request a new one.
          </p>
        </div>
        <Button render={<Link href="/forgot-password" />} nativeButton={false} size="xl" className="w-full">
          Request a new link
        </Button>
      </div>
    );
  }

  return <ResetPasswordForm link={link} />;
}

function ResetPasswordForm({ link }: { link: ResetPasswordLink }) {
  const {
    password,
    setPassword,
    confirm,
    setConfirm,
    submitting,
    errors,
    formError,
    done,
    submit,
  } = useResetPasswordForm(link);
  const isStaff = link.role === "staff";

  if (done) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-semibold text-foreground">Password updated</h1>
          <p className="text-sm text-muted-foreground">
            {isStaff
              ? "Sign in with your new password on your registered phone."
              : "Sign in to the dashboard with your new password."}
          </p>
        </div>
        <Button
          render={<Link href={signInPathFor(link.role)} />}
          nativeButton={false}
          size="xl"
          className="w-full"
        >
          Go to sign in
        </Button>
      </div>
    );
  }

  return (
    <>
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Set a new password</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Choose something you have not used on this account before.
        </p>
      </header>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field
          label="New password"
          name="password"
          type="password"
          value={password}
          onChange={(event) => setPassword(event.target.value)}
          error={errors.password}
          hint="At least 8 characters."
          autoComplete="new-password"
          disabled={submitting}
        />

        <Field
          label="Confirm new password"
          name="confirm"
          type="password"
          value={confirm}
          onChange={(event) => setConfirm(event.target.value)}
          error={errors.confirm}
          autoComplete="new-password"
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
          {submitting ? "Saving..." : "Save new password"}
        </Button>
      </form>
    </>
  );
}
