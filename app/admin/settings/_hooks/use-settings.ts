"use client";

import { useEffect, useMemo, useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useStaff } from "@/hooks/use-staff";
import { api } from "@/lib/api";
import { LATITUDE_RANGE, LONGITUDE_RANGE, checkCoordinate } from "@/lib/admin/states";
import { requestPosition } from "@/lib/geolocation";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminOffice } from "@/types";

/** The backend accepts any positive whole number; these keep it sensible. */
export const RADIUS_LIMITS = { min: 10, max: 1000 } as const;

type Draft = {
  latitude: string;
  longitude: string;
  radius: string;
  resumption: string;
};

type Errors = Partial<Record<keyof Draft, string>>;

function draftFrom(office: AdminOffice): Draft {
  return {
    latitude: office.latitude,
    longitude: office.longitude,
    radius: String(office.radiusMeters),
    resumption: office.resumptionTime ?? "",
  };
}

const EMPTY: Draft = { latitude: "", longitude: "", radius: "", resumption: "" };

/**
 * The office admin's own office: where staff may sign in from (centre and
 * radius) and when a sign-in counts as late (resumption time). These are the
 * only attendance settings the server stores. Superusers cannot change them
 * through the API - they manage offices on /admin/offices instead.
 */
export function useSettings() {
  const snackbar = useSnackbar();
  const staff = useStaff();
  const isSuperAdmin = staff.role === "super_admin";
  const [office, setOffice] = useState<AdminOffice | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [draft, setDraft] = useState<Draft>(EMPTY);
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const [locating, setLocating] = useState(false);
  const [accuracy, setAccuracy] = useState<number | null>(null);

  useEffect(() => {
    if (isSuperAdmin) return;
    let active = true;
    api.admin.getOffice().then((result) => {
      if (!active) return;
      if (result.kind !== "success") {
        const notice = adminFailureNotice(result);
        setLoadError(notice.title);
        return;
      }
      setOffice(result.office);
      setDraft(draftFrom(result.office));
    });
    return () => {
      active = false;
    };
  }, [isSuperAdmin]);

  const dirty = useMemo(
    () => office !== null && JSON.stringify(draft) !== JSON.stringify(draftFrom(office)),
    [draft, office],
  );

  function patch(next: Partial<Draft>) {
    setDraft((current) => ({ ...current, ...next }));
    setErrors((current) => {
      const cleared = { ...current };
      for (const key of Object.keys(next) as (keyof Draft)[]) delete cleared[key];
      return cleared;
    });
  }

  async function fillFromCurrentLocation() {
    setLocating(true);
    const result = await requestPosition();
    setLocating(false);
    if (!result.ok) {
      snackbar({
        tone: "error",
        title: "Couldn't get your location",
        description:
          result.failure.kind === "permission_denied"
            ? "Allow location for this site in your browser settings, then try again."
            : "Try again near a window, or type the coordinates in.",
      });
      return;
    }
    const { latitude, longitude, accuracy: metres } = result.coordinates;
    setAccuracy(metres ?? null);
    patch({ latitude: latitude.toFixed(6), longitude: longitude.toFixed(6) });
  }

  function reset() {
    if (office) setDraft(draftFrom(office));
    setErrors({});
    setAccuracy(null);
  }

  async function save() {
    const found: Errors = {};
    const latitude = checkCoordinate(draft.latitude, LATITUDE_RANGE, "Latitude");
    const longitude = checkCoordinate(draft.longitude, LONGITUDE_RANGE, "Longitude");
    if ("error" in latitude) found.latitude = latitude.error;
    if ("error" in longitude) found.longitude = longitude.error;
    const radius = Number(draft.radius);
    if (!Number.isInteger(radius) || radius < RADIUS_LIMITS.min || radius > RADIUS_LIMITS.max) {
      found.radius = `Use a whole number from ${RADIUS_LIMITS.min} to ${RADIUS_LIMITS.max} metres.`;
    }
    if (draft.resumption && !/^\d{2}:\d{2}$/.test(draft.resumption)) {
      found.resumption = "Use a time like 08:00.";
    }
    setErrors(found);
    if (Object.keys(found).length > 0 || "error" in latitude || "error" in longitude) return;

    setSaving(true);
    const result = await api.admin.updateMyOffice({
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
    setOffice(result.office);
    setDraft(draftFrom(result.office));
    setAccuracy(null);
    snackbar({ tone: "success", title: "Office settings saved." });
  }

  return {
    isSuperAdmin,
    office,
    loadError,
    draft,
    errors,
    dirty,
    saving,
    locating,
    accuracy,
    patch,
    fillFromCurrentLocation,
    reset,
    save,
  };
}
