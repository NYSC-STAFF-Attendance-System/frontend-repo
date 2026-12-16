"use client";

import Link from "next/link";
import { BrandLockup } from "@/components/brand";
import { Field } from "@/components/field";
import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { NO_RESPONSE_TITLE } from "@/lib/messages";
import { useAcceptInvite } from "./use-accept-invite";

const ROLE_LABELS: Record<string, string> = {
  office_admin: "office admin",
  state_coordinator: "state coordinator",
  superuser: "superuser",
};

export function AcceptInviteView() {
  const {
    state,
    password,
    setPassword,
    confirm,
    setConfirm,
    errors,
    formError,
    submitting,
    submit,
  } = useAcceptInvite();

  if (state.name === "checking") return <LoadingState label="Checking your invitation" />;

  if (state.name === "missing") {
    return (
      <Outcome
        title="That link is not valid"
        message="Open the invitation from your email. This page needs the token from that link."
      />
    );
  }

  if (state.name === "unusable") {
    const { result } = state;
    if (result.kind === "offline") {
      return <Outcome title={NO_RESPONSE_TITLE} message="Check your connection and open the link again." />;
    }
    return (
      <Outcome
        title="This invitation can't be used"
        message={`${result.message} Ask a superuser to send you a new invitation.`}
      />
    );
  }

  if (state.name === "accepted") {
    return (
      <Outcome
        title="You're all set"
        message={`Sign in to the dashboard with ${state.email} and the password you just chose.`}
      />
    );
  }

  const { invite } = state;
  const role = ROLE_LABELS[invite.role] ?? invite.role.replaceAll("_", " ");

  return (
    <>
      <BrandLockup align="start" className="mb-8" />
      <header className="mb-8">
        <h1 className="text-2xl font-semibold text-foreground">Accept your invitation</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          {invite.fullName ? `${invite.fullName}, you` : "You"} have been invited as {role}
          {invite.officeName ? (
            <>
              {" "}for <span className="font-medium text-foreground">{invite.officeName}</span>
            </>
          ) : null}
          . Choose a password to finish setting up{" "}
          <span className="font-medium text-foreground">{invite.email}</span>.
        </p>
      </header>

      <form onSubmit={submit} noValidate className="flex flex-col gap-5">
        <Field
          label="Password"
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
          label="Confirm password"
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
          {submitting ? "Setting up..." : "Accept and set password"}
        </Button>
      </form>
    </>
  );
}

function Outcome({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex flex-col gap-6">
      <BrandLockup align="start" />
      <div className="flex flex-col gap-2">
        <h1 className="text-2xl font-semibold text-foreground">{title}</h1>
        <p className="text-sm text-muted-foreground">{message}</p>
      </div>
      <Button render={<Link href="/admin/login" />} nativeButton={false} size="xl" className="w-full">
        Go to sign in
      </Button>
    </div>
  );
}
