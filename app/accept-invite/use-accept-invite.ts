"use client";

import { useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { AdminInviteDetails, ValidateInviteResult } from "@/types";

export type AcceptInviteState =
  | { name: "missing" }
  | { name: "checking" }
  | { name: "unusable"; result: Exclude<ValidateInviteResult, { kind: "valid" }> }
  | { name: "ready"; invite: AdminInviteDetails }
  | { name: "accepted"; email: string };

type Errors = Partial<Record<"password" | "confirm", string>>;

/**
 * Checks the invite first, so the person sees who and which office it is for
 * before choosing a password, and a dead link fails before they type anything.
 * Checking is a read; only the form submit uses the invite up.
 */
export function useAcceptInvite() {
  const token = useSearchParams().get("token");
  const [state, setState] = useState<AcceptInviteState>(
    token ? { name: "checking" } : { name: "missing" },
  );
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    api.admin.validateInvite(token).then((result) => {
      if (!active) return;
      setState(
        result.kind === "valid" ? { name: "ready", invite: result.invite } : { name: "unusable", result },
      );
    });
    return () => {
      active = false;
    };
  }, [token]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!token || state.name !== "ready") return;
    setFormError(null);
    const found: Errors = {};
    if (password.length < 8) found.password = "Use at least 8 characters.";
    if (confirm !== password) found.confirm = "Both passwords must match.";
    setErrors(found);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    const result = await api.admin.acceptInvite({ token, password });
    setSubmitting(false);

    switch (result.kind) {
      case "accepted":
        setState({ name: "accepted", email: result.email || state.invite.email });
        return;
      case "weak_password":
        setErrors({ password: result.message });
        return;
      case "invalid":
        setState({ name: "unusable", result: { kind: "invalid", message: result.message } });
        return;
      case "offline":
        setFormError("We couldn't reach the server. Check your connection and try again.");
        return;
      case "error":
        setFormError(result.message);
        return;
    }
  }

  return {
    state,
    password,
    setPassword,
    confirm,
    setConfirm,
    errors,
    formError,
    submitting,
    submit,
  };
}
