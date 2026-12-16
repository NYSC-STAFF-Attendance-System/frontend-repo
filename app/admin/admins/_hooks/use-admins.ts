"use client";

import { useCallback, useEffect, useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useStaff } from "@/hooks/use-staff";
import { api } from "@/lib/api";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminInvite, OfficeAdmin } from "@/types";

type Pending =
  | { kind: "revoke"; invite: AdminInvite }
  | { kind: "deactivate"; admin: OfficeAdmin };

/** Superuser view of who runs each office, and who has been invited to. */
export function useAdmins() {
  const snackbar = useSnackbar();
  const isSuperAdmin = useStaff().role === "super_admin";
  const [invites, setInvites] = useState<AdminInvite[]>([]);
  const [admins, setAdmins] = useState<OfficeAdmin[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [running, setRunning] = useState(false);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    Promise.all([api.admin.listInvites(), api.admin.listOfficeAdmins()]).then(
      ([inviteResult, adminResult]) => {
        if (!active) return;
        setLoading(false);
        if (inviteResult.kind !== "success") {
          setLoadError(adminFailureNotice(inviteResult).title);
          return;
        }
        if (adminResult.kind !== "success") {
          setLoadError(adminFailureNotice(adminResult).title);
          return;
        }
        setLoadError(null);
        setInvites(
          [...inviteResult.invites].sort((a, b) => (b.createdAt ?? "").localeCompare(a.createdAt ?? "")),
        );
        setAdmins(adminResult.admins);
      },
    );
    return () => {
      active = false;
    };
  }, [isSuperAdmin, revision]);

  async function confirmPending() {
    if (!pending) return;
    setRunning(true);
    const result =
      pending.kind === "revoke"
        ? await api.admin.revokeInvite(pending.invite.id)
        : await api.admin.deactivateOfficeAdmin(pending.admin.id);
    setRunning(false);
    setPending(null);
    if (result.kind === "done") {
      snackbar({ tone: "success", title: result.message });
      reload();
      return;
    }
    const notice = adminFailureNotice(result);
    snackbar({ tone: "error", title: notice.title, description: notice.description });
  }

  return {
    isSuperAdmin,
    invites,
    admins,
    loading,
    loadError,
    reload,
    pending,
    setPending,
    running,
    confirmPending,
  };
}
