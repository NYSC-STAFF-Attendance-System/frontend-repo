"use client";

import { useCallback, useEffect, useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useStaff } from "@/hooks/use-staff";
import { api } from "@/lib/api";
import { LATITUDE_RANGE, LONGITUDE_RANGE, checkCoordinate } from "@/lib/admin/states";
import { requestPosition } from "@/lib/geolocation";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminOffice } from "@/types";

export type OfficeDraft = {
  name: string;
  location: string;
  latitude: string;
  longitude: string;
  radius: string;
  resumption: string;
};

const EMPTY_DRAFT: OfficeDraft = {
  name: "",
  location: "",
  latitude: "",
  longitude: "",
  radius: "100",
  resumption: "08:00",
};

type Errors = Partial<Record<keyof OfficeDraft, string>>;

/** Superuser: every office, creating one, and opening or closing it. */
export function useOffices() {
  const snackbar = useSnackbar();
  const isSuperAdmin = useStaff().role === "super_admin";
  const [offices, setOffices] = useState<AdminOffice[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [creating, setCreating] = useState(false);
  const [draft, setDraft] = useState<OfficeDraft>(EMPTY_DRAFT);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [toggling, setToggling] = useState<AdminOffice | null>(null);
  const [editing, setEditing] = useState<AdminOffice | null>(null);
  const [editName, setEditName] = useState("");
  const [editState, setEditState] = useState("");
  const [editError, setEditError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(() => setRevision((current) => current + 1), []);

  useEffect(() => {
    if (!isSuperAdmin) return;
    let active = true;
    api.admin.listOffices().then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.kind !== "success") {
        setLoadError(adminFailureNotice(result).title);
        return;
      }
      setLoadError(null);
      setOffices([...result.offices].sort((a, b) => a.name.localeCompare(b.name)));
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin, revision]);

  function patch(next: Partial<OfficeDraft>) {
    setDraft((current) => ({ ...current, ...next }));
  }

  function openCreate() {
    setDraft(EMPTY_DRAFT);
    setErrors({});
    setCreating(true);
  }

  async function fillFromCurrentLocation() {
    setLocating(true);
    const result = await requestPosition();
    setLocating(false);
    if (!result.ok) {
      snackbar({ tone: "error", title: "Couldn't get your location", description: "Type the coordinates in instead." });
      return;
    }
    patch({
      latitude: result.coordinates.latitude.toFixed(6),
      longitude: result.coordinates.longitude.toFixed(6),
    });
  }

  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found: Errors = {};
    if (!draft.name.trim()) found.name = "Enter the office name.";
    if (!draft.location) found.location = "Choose the state.";
    const latitude = checkCoordinate(draft.latitude, LATITUDE_RANGE, "Latitude");
    const longitude = checkCoordinate(draft.longitude, LONGITUDE_RANGE, "Longitude");
    if ("error" in latitude) found.latitude = latitude.error;
    if ("error" in longitude) found.longitude = longitude.error;
    const radius = Number(draft.radius);
    if (!Number.isInteger(radius) || radius < 10 || radius > 1000) {
      found.radius = "Use a whole number from 10 to 1000 metres.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || "error" in latitude || "error" in longitude) return;

    setSaving(true);
    const result = await api.admin.createOffice({
      name: draft.name.trim(),
      location: draft.location,
      latitude: latitude.value,
      longitude: longitude.value,
      radiusMeters: radius,
      resumptionTime: draft.resumption || null,
    });
    setSaving(false);
    if (result.kind !== "success") {
      const notice = adminFailureNotice(result);
      snackbar({ tone: "error", title: notice.title, description: notice.description });
      return;
    }
    snackbar({ tone: "success", title: `${result.office.name} created.` });
    setCreating(false);
    reload();
  }

  async function confirmToggle() {
    if (!toggling) return;
    setBusy(true);
    const result = await api.admin.updateOffice({ officeId: toggling.id, isActive: !toggling.isActive });
    setBusy(false);
    setToggling(null);
    if (result.kind !== "success") {
      const notice = adminFailureNotice(result);
      snackbar({ tone: "error", title: notice.title, description: notice.description });
      return;
    }
    snackbar({
      tone: "success",
      title: `${result.office.name} is now ${result.office.isActive ? "open" : "closed"}.`,
    });
    reload();
  }

  function openEdit(office: AdminOffice) {
    setEditing(office);
    setEditName(office.name);
    setEditState(office.location);
    setEditError(null);
  }

  async function saveEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editing) return;
    const name = editName.trim();
    if (!name) {
      setEditError("Enter the office name.");
      return;
    }
    const changes: { name?: string; location?: string } = {};
    if (name !== editing.name) changes.name = name;
    if (editState && editState !== editing.location) changes.location = editState;
    if (Object.keys(changes).length === 0) {
      setEditing(null);
      return;
    }
    setBusy(true);
    const result = await api.admin.updateOffice({ officeId: editing.id, ...changes });
    setBusy(false);
    if (result.kind !== "success") {
      const notice = adminFailureNotice(result);
      snackbar({ tone: "error", title: notice.title, description: notice.description });
      return;
    }
    snackbar({ tone: "success", title: "Office updated." });
    setEditing(null);
    reload();
  }

  return {
    isSuperAdmin,
    editing,
    setEditing,
    openEdit,
    editName,
    setEditName,
    editState,
    setEditState,
    editError,
    saveEdit,
    offices,
    loading,
    loadError,
    creating,
    setCreating,
    openCreate,
    draft,
    patch,
    errors,
    saving,
    locating,
    fillFromCurrentLocation,
    create,
    toggling,
    setToggling,
    busy,
    confirmToggle,
  };
}
