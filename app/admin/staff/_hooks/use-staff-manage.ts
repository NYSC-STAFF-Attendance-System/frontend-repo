"use client";

import { useEffect, useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useStaff } from "@/hooks/use-staff";
import { api } from "@/lib/api";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminOffice, AdminStaffMember, StaffAction } from "@/types";

export type StaffForm = {
  surname: string;
  firstName: string;
  middleName: string;
  phone: string;
  gradeLevel: string;
  department: string;
};

function formFrom(member: AdminStaffMember): StaffForm {
  return {
    surname: member.surname,
    firstName: member.firstName,
    middleName: member.middleName ?? "",
    phone: member.phone ?? "",
    gradeLevel: member.gradeLevel === null ? "" : String(member.gradeLevel),
    department: member.department ?? "",
  };
}

/** What each action asks before it runs, and what it is called while running. */
export const ACTION_COPY: Record<
  StaffAction,
  { label: string; busy: string; title: string; message: string; danger: boolean }
> = {
  reset_device: {
    label: "Reset device",
    busy: "Resetting...",
    title: "Reset this staff member's device?",
    message:
      "Their current phone or browser stops being recognised. The next device they sign in from becomes their registered device. Only do this after confirming who you are talking to.",
    danger: false,
  },
  ban: {
    label: "Ban",
    busy: "Banning...",
    title: "Ban this staff member?",
    message: "They will not be able to sign in or record attendance until reactivated.",
    danger: true,
  },
  reactivate: {
    label: "Reactivate",
    busy: "Reactivating...",
    title: "Reactivate this staff member?",
    message: "They will be able to sign in and record attendance again.",
    danger: false,
  },
  delete: {
    label: "Delete",
    busy: "Deleting...",
    title: "Delete this staff record?",
    message:
      "The record is removed from the directory and can no longer sign in, register or be reactivated from here. Past attendance is kept.",
    danger: true,
  },
};

/** Which actions make sense for a status. The server has the final word. */
export function actionsFor(status: string): StaffAction[] {
  if (status === "deleted") return [];
  if (status === "banned") return ["reactivate", "reset_device", "delete"];
  if (status === "active") return ["reset_device", "ban", "delete"];
  return ["ban", "delete"];
}

/**
 * The Manage panel for one staff record. Office admins can edit details;
 * a superuser may only move the record to another office - the backend
 * refuses any other field from them.
 */
export function useStaffManage(member: AdminStaffMember | null, onChanged: () => void) {
  const snackbar = useSnackbar();
  const isSuperAdmin = useStaff().role === "super_admin";
  const [form, setForm] = useState<StaffForm | null>(member ? formFrom(member) : null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [pending, setPending] = useState<StaffAction | null>(null);
  const [running, setRunning] = useState(false);
  const [offices, setOffices] = useState<AdminOffice[]>([]);
  const [officeId, setOfficeId] = useState(member?.officeId ?? "");

  useEffect(() => {
    if (!isSuperAdmin || !member) return;
    let active = true;
    api.admin.listOffices().then((result) => {
      if (!active || result.kind !== "success") return;
      setOffices(result.offices.filter((office) => office.isActive));
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, member]);

  function patch(next: Partial<StaffForm>) {
    setForm((current) => (current ? { ...current, ...next } : current));
  }

  async function saveDetails() {
    if (!member || !form) return;
    const gradeLevel = form.gradeLevel.trim() === "" ? null : Number(form.gradeLevel);
    if (gradeLevel !== null && (!Number.isInteger(gradeLevel) || gradeLevel < 1)) {
      setFieldErrors({ gradeLevel: "Use a whole number, e.g. 8." });
      return;
    }
    if (!form.surname.trim() || !form.firstName.trim()) {
      setFieldErrors({
        ...(form.surname.trim() ? {} : { surname: "Enter the surname." }),
        ...(form.firstName.trim() ? {} : { firstName: "Enter the first name." }),
      });
      return;
    }
    setFieldErrors({});
    setSaving(true);
    const result = await api.admin.updateStaff({
      staffId: member.staffId,
      changes: {
        surname: form.surname.trim(),
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim() || null,
        phone: form.phone.trim() || null,
        gradeLevel,
        department: form.department || null,
      },
    });
    setSaving(false);
    if (result.kind === "success") {
      snackbar({ tone: "success", title: "Staff details saved." });
      onChanged();
      return;
    }
    if (result.kind === "invalid") {
      setFieldErrors(result.fieldErrors);
      snackbar({ tone: "error", title: result.message });
      return;
    }
    const notice = adminFailureNotice(result);
    snackbar({ tone: "error", title: notice.title, description: notice.description });
  }

  async function transfer() {
    if (!member || !officeId || officeId === member.officeId) return;
    setSaving(true);
    const result = await api.admin.updateStaff({ staffId: member.staffId, changes: { officeId } });
    setSaving(false);
    if (result.kind === "success") {
      snackbar({ tone: "success", title: `Moved to ${result.staff.officeName || "the new office"}.` });
      onChanged();
      return;
    }
    const notice =
      result.kind === "invalid" ? { title: result.message, description: undefined } : adminFailureNotice(result);
    snackbar({ tone: "error", title: notice.title, description: notice.description });
  }

  async function runPending() {
    if (!member || !pending) return;
    setRunning(true);
    const result = await api.admin.staffAction({ staffId: member.staffId, action: pending });
    setRunning(false);
    setPending(null);
    if (result.kind === "done") {
      snackbar({ tone: "success", title: result.message });
      onChanged();
      return;
    }
    const notice = adminFailureNotice(result);
    snackbar({ tone: "error", title: notice.title, description: notice.description });
  }

  return {
    isSuperAdmin,
    form,
    patch,
    fieldErrors,
    saving,
    saveDetails,
    offices,
    officeId,
    setOfficeId,
    transfer,
    pending,
    setPending,
    running,
    runPending,
  };
}
