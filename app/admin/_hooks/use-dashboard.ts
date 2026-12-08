"use client";

import { useCallback, useEffect, useState } from "react";
import { isWeekday, lagosToday, shiftIso } from "@/lib/admin/dates";
import { loadAttendanceRange } from "@/lib/admin/load-attendance";
import { api } from "@/lib/api";
import { formatDayLabel } from "@/lib/format";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminAttendanceRow, AdminStaffMember } from "@/types";

/** Days of attendance the dashboard loads: today and the six before it. */
const WINDOW_DAYS = 7;
const RECENT_LIMIT = 8;

const PENDING_STATUSES = new Set(["pending_registration", "pending_email_verification"]);

export type DashboardStats = {
  activeStaff: number;
  signedInToday: number;
  lateToday: number;
  signedOutToday: number;
  /** Active staff without a record today - not "absent" while the day is open. */
  notSignedIn: number;
  awaitingRegistration: number;
};

export type TrendDay = { date: string; label: string; value: number; isToday: boolean };

export type ActivityEvent = {
  id: string;
  staffName: string;
  staffId: string;
  /** Full ISO timestamp, for ordering and display. */
  at: string;
  date: string;
  place: string;
  kind: "sign_in" | "late" | "sign_out";
};

type State =
  | { name: "loading" }
  | { name: "error"; title: string; description?: string }
  | {
      name: "ready";
      today: string;
      stats: DashboardStats;
      trend: TrendDay[];
      recent: ActivityEvent[];
      eventCount: number;
      /** False when the window had more records than the loader would fetch. */
      complete: boolean;
    };

function statsFrom(today: string, rows: AdminAttendanceRow[], staff: AdminStaffMember[]): DashboardStats {
  const todays = rows.filter((row) => row.date === today);
  const activeStaff = staff.filter((member) => member.status === "active").length;
  const signedIn = new Set(todays.filter((row) => row.signInAt).map((row) => row.staffId));
  return {
    activeStaff,
    signedInToday: signedIn.size,
    lateToday: todays.filter((row) => row.isLate).length,
    signedOutToday: todays.filter((row) => row.signOutAt).length,
    notSignedIn: Math.max(0, activeStaff - signedIn.size),
    awaitingRegistration: staff.filter((member) => PENDING_STATUSES.has(member.status)).length,
  };
}

/** Sign-ins per weekday in the window, oldest first. Weekends are left out. */
function trendFrom(today: string, rows: AdminAttendanceRow[]): TrendDay[] {
  const days: TrendDay[] = [];
  for (let offset = WINDOW_DAYS - 1; offset >= 0; offset -= 1) {
    const date = shiftIso(today, -offset);
    if (!isWeekday(date)) continue;
    days.push({
      date,
      label: formatDayLabel(date),
      value: rows.filter((row) => row.date === date && row.signInAt).length,
      isToday: date === today,
    });
  }
  return days;
}

/** Each record is up to two events: its sign-in and its sign-out. Newest first. */
function eventsFrom(rows: AdminAttendanceRow[]): ActivityEvent[] {
  const events: ActivityEvent[] = [];
  for (const row of rows) {
    const base = {
      staffName: row.staffName || row.staffId,
      staffId: row.staffId,
      date: row.date,
      place: [row.officeName, row.location].filter(Boolean).join(" · ") || "—",
    };
    if (row.signInAt) {
      events.push({ ...base, id: `${row.id}-in`, at: row.signInAt, kind: row.isLate ? "late" : "sign_in" });
    }
    if (row.signOutAt) {
      events.push({ ...base, id: `${row.id}-out`, at: row.signOutAt, kind: "sign_out" });
    }
  }
  // Same-offset ISO strings sort correctly as text; Date would reinterpret them.
  return events.sort((a, b) => b.at.localeCompare(a.at));
}

export function useDashboard() {
  const [state, setState] = useState<State>({ name: "loading" });

  const load = useCallback(() => {
    let active = true;
    const today = lagosToday();
    Promise.all([
      loadAttendanceRange({ startDate: shiftIso(today, -(WINDOW_DAYS - 1)), endDate: today }),
      api.admin.listStaff(),
    ]).then(([attendance, staff]) => {
      if (!active) return;
      const failed = attendance.kind !== "success" ? attendance : staff.kind !== "success" ? staff : null;
      if (failed || attendance.kind !== "success" || staff.kind !== "success") {
        const notice = adminFailureNotice(failed ?? { kind: "error" });
        setState({ name: "error", title: notice.title, description: notice.description });
        return;
      }
      const events = eventsFrom(attendance.rows);
      setState({
        name: "ready",
        today,
        stats: statsFrom(today, attendance.rows, staff.staff),
        trend: trendFrom(today, attendance.rows),
        recent: events.slice(0, RECENT_LIMIT),
        eventCount: events.length,
        complete: attendance.complete,
      });
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => load(), [load]);

  function reload() {
    setState({ name: "loading" });
    load();
  }

  return { state, reload };
}
