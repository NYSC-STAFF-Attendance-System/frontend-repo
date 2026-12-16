/**
 * Dashboard records, shaped the way the screens render them.
 *
 * The wire format is snake_case and lives in the real client. These types are
 * what a screen is allowed to read.
 */

import type { MonthlySummary } from "./attendance";

export type AdminOffice = {
  id: string;
  name: string;
  location: string;
  latitude: string;
  longitude: string;
  radiusMeters: number;
  /** HH:MM, Africa/Lagos. Sign-ins after it are marked late. Null when unset. */
  resumptionTime: string | null;
  isActive: boolean;
  payloadToken: string;
};

export type AdminStaffMember = {
  id: string;
  staffId: string;
  fullName: string;
  surname: string;
  firstName: string;
  middleName: string | null;
  phone: string | null;
  gradeLevel: number | null;
  email: string | null;
  department: string | null;
  officeId: string;
  officeName: string;
  status: string;
  registeredAt: string | null;
};

export type AdminAttendanceRow = {
  id: string;
  staffId: string;
  staffName: string;
  officeName: string;
  location: string;
  date: string;
  signInAt: string | null;
  signOutAt: string | null;
  status: string;
  /** Server flag: sign-in strictly after the office's resumption time. */
  isLate: boolean;
};

export type AdminAttendanceQuery = {
  page?: number;
  pageSize?: number;
  startDate?: string;
  endDate?: string;
  staffId?: string;
  state?: string;
  officeId?: string;
};

export type AdminAttendancePage = {
  count: number;
  page: number;
  pageSize: number;
  results: AdminAttendanceRow[];
};

export type AdminFailure =
  | { kind: "forbidden" }
  | { kind: "offline" }
  | { kind: "error"; message: string };

export type AdminStaffListResult = { kind: "success"; staff: AdminStaffMember[] } | AdminFailure;

/** One row for POST /api/staff/seed-staff/. */
export type SeedStaffInput = {
  staffId: string;
  surname: string;
  firstName: string;
  middleName?: string;
  rank: string;
  department?: string;
  officeId?: string;
};

export type SeedStaffResult = { kind: "created"; staffId: string } | AdminFailure;

export type AdminOfficeListResult = { kind: "success"; offices: AdminOffice[] } | AdminFailure;

export type AdminOfficeResult = { kind: "success"; office: AdminOffice } | AdminFailure;

export type AdminAttendanceListResult =
  | { kind: "success"; page: AdminAttendancePage }
  | AdminFailure;

export type AdminExportResult =
  | { kind: "success"; filename: string; blob: Blob }
  | AdminFailure;

/** GET /api/attendance/admin/monthly-summary/ filters. */
export type AdminMonthlySummaryQuery = {
  year: number;
  /** 1-12. Omitted means every month so far in that year. */
  months?: number[];
  /** Staff ID or any name part. */
  search?: string;
  page?: number;
  /** Server default 25, capped at 100. */
  pageSize?: number;
};

/** One active staff member and the server's figures for each month asked for. */
export type AdminStaffMonthlySummary = {
  id: string;
  staffId: string;
  fullName: string;
  department: string | null;
  officeName: string;
  months: MonthlySummary[];
};

export type AdminMonthlySummaryPage = {
  count: number;
  results: AdminStaffMonthlySummary[];
};

export type AdminMonthlySummaryResult =
  | { kind: "success"; page: AdminMonthlySummaryPage }
  | AdminFailure;

/** What an office admin may change on their own office (PATCH /api/offices/me/). */
export type OfficeSettingsInput = {
  latitude?: string;
  longitude?: string;
  radiusMeters?: number;
  /** HH:MM */
  resumptionTime?: string | null;
};

/** POST /api/offices/ - superuser. */
export type CreateOfficeInput = {
  name: string;
  /** One of NIGERIAN_STATES. */
  location: string;
  latitude: string;
  longitude: string;
  radiusMeters: number;
  resumptionTime: string | null;
};

/** The one-click actions on a staff record. */
export type StaffAction = "ban" | "reactivate" | "delete" | "reset_device";

export type StaffActionResult = { kind: "done"; message: string } | AdminFailure;

/** Office admin edits; a superuser may only send officeId (a transfer). */
export type StaffUpdateInput = {
  surname?: string;
  firstName?: string;
  middleName?: string | null;
  phone?: string | null;
  gradeLevel?: number | null;
  department?: string | null;
  officeId?: string;
};

export type StaffUpdateResult =
  | { kind: "success"; staff: AdminStaffMember }
  | { kind: "invalid"; fieldErrors: Record<string, string>; message: string }
  | AdminFailure;

export type AdminInvite = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  officeName: string;
  /** pending, accepted, revoked or expired. */
  status: string;
  expiresAt: string | null;
  acceptedAt: string | null;
  createdAt: string | null;
};

export type AdminInviteListResult = { kind: "success"; invites: AdminInvite[] } | AdminFailure;

export type OfficeAdmin = {
  id: string;
  email: string;
  fullName: string;
  role: string;
  isActive: boolean;
  officeName: string;
  createdAt: string | null;
};

export type OfficeAdminListResult = { kind: "success"; admins: OfficeAdmin[] } | AdminFailure;

/** A done-or-failed action with the server's wording. */
export type AdminActionResult = { kind: "done"; message: string } | AdminFailure;

/** GET /api/auth/validate-invite/{token}/ - what the invite is for. */
export type AdminInviteDetails = {
  email: string;
  fullName: string;
  role: string;
  officeName: string;
  expiresAt: string | null;
};

export type ValidateInviteResult =
  | { kind: "valid"; invite: AdminInviteDetails }
  | { kind: "invalid"; message: string }
  | { kind: "offline" }
  | { kind: "error"; message: string };

export type AcceptInviteResult =
  | { kind: "accepted"; email: string }
  | { kind: "weak_password"; message: string }
  | { kind: "invalid"; message: string }
  | { kind: "offline" }
  | { kind: "error"; message: string };
