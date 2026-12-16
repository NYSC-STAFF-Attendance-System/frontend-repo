import axios from "axios";
import { NO_RESPONSE_MESSAGE } from "@/lib/messages";
import type {
  AdminInvite,
  OfficeAdmin,
  OfficeSettingsInput,
  StaffUpdateInput,
  AdminAttendancePage,
  AdminAttendanceQuery,
  AdminAttendanceRow,
  AdminOffice,
  AdminStaffMember,
  AttendanceDay,
  AttendanceOutcome,
  HistoryPeriod,
  LoginResult,
  MonthlySummary,
  OfficeQrStation,
  StaffProfile,
} from "@/types";
import {
  clearAdminSession,
  expireAdminSession,
  profileFromAdminSession,
  readAdminSession,
  writeAdminSession,
  type AdminRole,
  type AdminSession,
} from "./admin-session";
import {
  clearStaffSession,
  readDays,
  readStaffSession,
  rememberDay,
  writeStaffSession,
} from "./staff-session";
import type { ApiClient } from "./types";

/**
 * Real Django client. Used when NEXT_PUBLIC_USE_MOCK_API=false.
 *
 * Every method already has the right signature. Wiring one means writing the
 * request and mapping the response onto its union, and no screen changes.
 *
 * Wired so far - registration, all public:
 *   GET  /api/staff/lookup/{staff_id}/
 *   POST /api/staff/register/
 *   POST /api/staff/verify-email/
 *   POST /api/staff/resend-verification/
 *
 * Wired for the dashboard (Bearer token from POST /api/auth/login/):
 *   GET  /api/staff/
 *   POST /api/staff/seed-staff/
 *   GET  /api/offices/  and  /api/offices/me/  and  /api/offices/{id}/
 *   PATCH radius on the office the admin is allowed to edit
 *   POST /api/offices/me/qr/rotate/  and  /api/offices/{id}/qr/rotate/
 *   POST /api/invites/
 *   GET  /api/attendance/admin/list/
 *   GET  /api/attendance/admin/reports/
 *   GET  /api/attendance/admin/monthly-summary/
 *
 * Wired for the staff app:
 *   POST /api/staff/login/         staff ID or email, password, device_id
 *   GET  /api/attendance/scan/?t=  resolve a QR token, no geofence
 *   POST /api/attendance/check/    record Sign In or Sign Out, geofence enforced
 *   GET  /api/attendance/me/history/                  /home and /history
 *   GET  /api/attendance/me/history/monthly-summary/  /history figures
 *   POST /api/auth/password/change/                   /profile/password
 *
 * Wired for passwords, public:
 *   POST /api/auth/password-reset/          /forgot-password, role "staff"
 *   POST /api/auth/password-reset/confirm/  /reset-password?uid=&token=&role=
 *
 * Backend field names are snake_case and the app's are camelCase. All
 * translation happens in this file, so no type or screen has to know.
 */

const client = axios.create({
  baseURL: process.env.NEXT_PUBLIC_API_BASE_URL ?? "",
  timeout: 15000,
  headers: { "Content-Type": "application/json" },
});

const PUBLIC_STAFF = [
  "/api/staff/lookup",
  "/api/staff/register",
  "/api/staff/verify-email",
  "/api/staff/resend-verification",
  "/api/staff/login",
];

/** Dashboard routes only. A staff check-in must never carry this JWT. */
function needsAdminToken(url: string): boolean {
  const path = url.split("?")[0];
  if (path.startsWith("/api/attendance/check") || path.startsWith("/api/attendance/scan")) {
    return false;
  }
  if (PUBLIC_STAFF.some((prefix) => path.startsWith(prefix))) return false;
  return (
    path.startsWith("/api/offices") ||
    path.startsWith("/api/invites") ||
    path.startsWith("/api/office-admins") ||
    path.startsWith("/api/attendance/admin") ||
    path.startsWith("/api/staff")
  );
}

client.interceptors.request.use((config) => {
  const url = config.url ?? "";
  if (!needsAdminToken(url)) return config;
  const access = readAdminSession()?.access;
  if (access) {
    config.headers.set("Authorization", `Bearer ${access}`);
  }
  return config;
});

const PASSWORD_CHANGE_PATH = "/api/auth/password/change/";

/**
 * Routes that take the staff JWT: recording attendance, reading your own, and
 * changing your password. The password route also takes the dashboard JWT,
 * but only staff can reach the change-password screen.
 */
function needsStaffToken(path: string): boolean {
  return (
    path.startsWith("/api/attendance/check") ||
    path.startsWith("/api/attendance/me/") ||
    path.startsWith(PASSWORD_CHANGE_PATH)
  );
}

/**
 * The staff JWT goes to the staff-only attendance routes and nowhere else.
 * Every other staff route is public, and Django REST's JWT check runs before
 * the permission check: a stale token sent to a public endpoint gets a 401
 * there too.
 */
client.interceptors.request.use((config) => {
  const path = (config.url ?? "").split("?")[0];
  if (!needsStaffToken(path)) return config;
  const access = readStaffSession()?.access;
  if (access) {
    config.headers.set("Authorization", `Bearer ${access}`);
  }
  return config;
});

const SESSION_ENDED_MESSAGE = "Your session ended. Sign in again.";

function authorizationHeader(headers: { get?: (name: string) => unknown } | undefined): string | null {
  if (!headers) return null;
  const fromGetter = typeof headers.get === "function" ? headers.get("Authorization") : null;
  if (typeof fromGetter === "string") return fromGetter;
  const record = headers as unknown as Record<string, unknown>;
  const direct = record.Authorization ?? record.authorization;
  return typeof direct === "string" ? direct : null;
}

function bearerToken(header: string | null): string | null {
  if (!header) return null;
  const match = /^Bearer\s+(\S+)/i.exec(header);
  return match?.[1] ?? null;
}

function mentionsInvalidToken(value: unknown, depth = 0): boolean {
  if (depth > 5 || value == null) return false;
  if (typeof value === "string") {
    return /token(?:[\s_-]+(?:is|has|was))?[\s_-]+(?:not[\s_-]+valid|invalid|expired)/i.test(value);
  }
  if (Array.isArray(value)) return value.some((item) => mentionsInvalidToken(item, depth + 1));
  if (typeof value === "object") {
    return Object.values(value as Json).some((item) => mentionsInvalidToken(item, depth + 1));
  }
  return false;
}

/**
 * The access token on this request is the one the dashboard is signed in with,
 * and the server refused it. Login failures never get here: that route does
 * not send the dashboard token.
 */
function rejectedAdminAccess(error: unknown): string | null {
  if (!axios.isAxiosError(error) || !error.response) return null;
  const url = error.config?.url ?? "";
  if (!needsAdminToken(url)) return null;
  const access = bearerToken(authorizationHeader(error.config?.headers));
  const current = readAdminSession()?.access;
  if (!access || !current || access !== current) return null;
  if (error.response.status === 401 || mentionsInvalidToken(error.response.data)) return access;
  return null;
}

client.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    const access = rejectedAdminAccess(error);
    if (access) {
      expireAdminSession(access);
      if (axios.isAxiosError(error)) {
        (error as { adminSessionExpired?: boolean }).adminSessionExpired = true;
      }
    }
    return Promise.reject(error);
  },
);

const FALLBACK_MESSAGE = "Something went wrong. Please try again.";

type Json = Record<string, unknown>;

/**
 * Every backend response, success or failure, is wrapped:
 *
 *   { "success": false, "message": "Staff not found.", "data": null }
 *
 * This returns the useful part. It also accepts an unwrapped body, because the
 * API schema documents some responses without the wrapper and it costs nothing
 * to handle both.
 */
function payloadOf(body: unknown): Json {
  if (!body || typeof body !== "object") return {};
  const object = body as Json;
  if ("success" in object && object.data && typeof object.data === "object") {
    return object.data as Json;
  }
  return object;
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value : null;
}

/** "first_name middlename surname" from the separate name fields. */
function fullNameOf(data: Json): string {
  return [data.first_name, data.middlename, data.surname]
    .map(text)
    .filter((part): part is string => part !== null)
    .join(" ");
}

/**
 * True when the request never reached the server - no network, DNS failure, or
 * CORS refusal. axios reports all of these as an error with no response.
 */
function isOffline(error: unknown): boolean {
  return axios.isAxiosError(error) && !error.response;
}

function statusOf(error: unknown): number | null {
  return axios.isAxiosError(error) ? (error.response?.status ?? null) : null;
}

/**
 * Shown when the backend crashed (5xx) without a JSON message - Django then
 * sends its HTML "Server Error (500)" page. Says plainly that the fault is the
 * server's, so nobody retypes a form that was fine. Worded to avoid every word
 * the failure matchers in this file look for.
 */
const SERVER_ERROR_MESSAGE =
  "The server ran into a problem and couldn't finish this. Please try again in a few minutes.";

/** The backend's own message for a failed request, if it sent one. */
function messageOf(error: unknown): string | null {
  if (axios.isAxiosError(error) && (error as { adminSessionExpired?: boolean }).adminSessionExpired) {
    return SESSION_ENDED_MESSAGE;
  }
  if (!axios.isAxiosError(error)) return null;
  const body = error.response?.data;
  const message = body && typeof body === "object" ? text((body as Json).message) : null;
  if (message) return message;
  return (error.response?.status ?? 0) >= 500 ? SERVER_ERROR_MESSAGE : null;
}

/**
 * Field errors in Django REST style - { "staff_id": ["This field is required."] }
 * - turned into { staffId: "This field is required." }, so each message can
 * land under the form field that caused it.
 */
function fieldErrorsOf(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {};
  const data = payloadOf(error.response?.data);
  const result: Record<string, string> = {};
  for (const [key, value] of Object.entries(data)) {
    const first = Array.isArray(value) ? text(value[0]) : text(value);
    if (!first) continue;
    const camel = key.replace(/_([a-z])/g, (_, letter: string) => letter.toUpperCase());
    result[camel] = first;
  }
  return result;
}

/** Seconds to wait from a 429's Retry-After header, when the backend sends one. */
function retryAfterOf(error: unknown): number | null {
  if (!axios.isAxiosError(error)) return null;
  const raw = Number(error.response?.headers?.["retry-after"]);
  return Number.isFinite(raw) && raw > 0 ? raw : null;
}

function isRecord(value: unknown): value is Json {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/** Unwrap `{ success, message, data }` when the backend sent the envelope. */
function dataOf(body: unknown): unknown {
  if (!isRecord(body) || !("success" in body)) return body;
  return body.data ?? null;
}

function envelopeMessage(body: unknown): string | null {
  return isRecord(body) ? text(body.message) : null;
}

function rowsOf(body: unknown): Json[] {
  const data = dataOf(body);
  if (Array.isArray(data)) return data.filter(isRecord);
  if (isRecord(data) && Array.isArray(data.results)) return data.results.filter(isRecord);
  return [];
}

function failureOf(error: unknown):
  | { kind: "offline" }
  | { kind: "forbidden" }
  | { kind: "error"; message: string } {
  if (isOffline(error)) return { kind: "offline" };
  if (statusOf(error) === 403) return { kind: "forbidden" };
  return { kind: "error", message: messageOf(error) ?? FALLBACK_MESSAGE };
}

function numberOf(value: unknown): number | null {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function officeFrom(value: unknown): AdminOffice | null {
  if (!isRecord(value)) return null;
  const id = text(value.id);
  const name = text(value.name);
  if (!id || !name) return null;
  return {
    id,
    name,
    location: text(value.location) ?? "",
    latitude: text(value.latitude) ?? "",
    longitude: text(value.longitude) ?? "",
    radiusMeters: numberOf(value.radius_meters) ?? 0,
    // The server sends HH:MM:SS; the time input wants HH:MM.
    resumptionTime: text(value.resumption_time)?.slice(0, 5) ?? null,
    isActive: value.is_active !== false,
    payloadToken: text(value.payload_token) ?? "",
  };
}

function stationFromOffice(office: AdminOffice): OfficeQrStation {
  return {
    officeId: office.id,
    officeName: office.name,
    stationId: office.id,
    stationName: office.name,
    officeType: office.location,
    radiusM: office.radiusMeters,
    enrolledStaff: 0,
    provisionedAt: "",
    lastUpdatedAt: "",
    lastUpdatedBy: "",
    token: office.payloadToken,
    payload: office.payloadToken,
    acceptingScans: office.isActive,
  };
}

function staffFrom(value: Json): AdminStaffMember {
  return {
    id: text(value.id) ?? "",
    staffId: text(value.staff_id) ?? "",
    fullName: fullNameOf(value),
    surname: text(value.surname) ?? "",
    firstName: text(value.first_name) ?? "",
    middleName: text(value.middlename),
    phone: text(value.phone),
    gradeLevel: numberOf(value.grade_level),
    email: text(value.email),
    department: text(value.department),
    officeId: text(value.office_id) ?? "",
    officeName: text(value.office_name) ?? "",
    status: text(value.status) ?? "",
    registeredAt: text(value.registered_at),
  };
}

function attendanceFrom(value: Json): AdminAttendanceRow {
  return {
    id: text(value.id) ?? "",
    staffId: text(value.staff_id) ?? "",
    staffName: text(value.staff_name) ?? "",
    officeName: text(value.office_name) ?? "",
    location: text(value.location) ?? "",
    date: text(value.attendance_date) ?? "",
    signInAt: text(value.sign_in_at),
    signOutAt: text(value.sign_out_at),
    status: text(value.status) ?? "",
    isLate: value.is_late === true,
  };
}

/**
 * monthly_summaries on an AdminStaffMonthlySummary. The schema types it as a
 * string (a serializer method field), so a JSON-encoded list is accepted as
 * well as a real one.
 */
function monthlySummariesOf(value: unknown, year: number): MonthlySummary[] {
  let list = value;
  if (typeof value === "string") {
    try {
      list = JSON.parse(value) as unknown;
    } catch {
      return [];
    }
  }
  if (!Array.isArray(list)) return [];
  return list.filter(isRecord).flatMap((row) => monthlySummaryOf(row, year) ?? []);
}

function definedParams(input: Record<string, string | number | undefined>): Record<string, string | number> {
  return Object.fromEntries(
    Object.entries(input).filter((entry): entry is [string, string | number] => {
      const value = entry[1];
      return value !== undefined && value !== "";
    }),
  );
}

function attendanceParams(query: AdminAttendanceQuery & { format?: string }) {
  return definedParams({
    page: query.page,
    page_size: query.pageSize,
    start_date: query.startDate,
    end_date: query.endDate,
    staff_id: query.staffId,
    state: query.state,
    office_id: query.officeId,
    format: query.format,
  });
}

/**
 * Office admin is locked to /me/. Superuser must name an office, except when
 * asking for the list.
 */
function inviteFrom(value: Json): AdminInvite {
  return {
    id: text(value.id) ?? "",
    email: text(value.email) ?? "",
    fullName: fullNameOf(value),
    role: text(value.role) ?? "",
    officeName: text(value.office_name) ?? "",
    status: text(value.status) ?? "",
    expiresAt: text(value.expires_at),
    acceptedAt: text(value.accepted_at),
    createdAt: text(value.created_at),
  };
}

function officeAdminFrom(value: Json): OfficeAdmin {
  return {
    id: text(value.id) ?? "",
    email: text(value.email) ?? "",
    fullName: fullNameOf(value),
    role: text(value.role) ?? "",
    isActive: value.is_active !== false,
    officeName: text(value.office_name) ?? "",
    createdAt: text(value.created_at),
  };
}

/** OfficeSettingsInput as the PATCH body, leaving out what was not given. */
function officeSettingsBody(input: OfficeSettingsInput): Json {
  const body: Json = {};
  if (input.latitude !== undefined) body.latitude = input.latitude;
  if (input.longitude !== undefined) body.longitude = input.longitude;
  if (input.radiusMeters !== undefined) body.radius_meters = input.radiusMeters;
  if (input.resumptionTime !== undefined) body.resumption_time = input.resumptionTime;
  return body;
}

/** StaffUpdateInput as the PATCH body, leaving out what was not given. */
function staffUpdateBody(changes: StaffUpdateInput): Json {
  const body: Json = {};
  if (changes.surname !== undefined) body.surname = changes.surname;
  if (changes.firstName !== undefined) body.first_name = changes.firstName;
  if (changes.middleName !== undefined) body.middlename = changes.middleName;
  if (changes.phone !== undefined) body.phone = changes.phone;
  if (changes.gradeLevel !== undefined) body.grade_level = changes.gradeLevel;
  if (changes.department !== undefined) body.department = changes.department;
  if (changes.officeId !== undefined) body.office_id = changes.officeId;
  return body;
}

const STAFF_ACTION_PATHS = {
  ban: "ban",
  reactivate: "reactivate",
  delete: "delete",
  reset_device: "device",
} as const;

/** A POST that returns only a message, as an AdminActionResult. */
async function adminAction(
  path: string,
  fallback: string,
): Promise<{ kind: "done"; message: string } | { kind: "offline" } | { kind: "forbidden" } | { kind: "error"; message: string }> {
  try {
    const response = await client.post(path);
    return { kind: "done", message: envelopeMessage(response.data) ?? fallback };
  } catch (error) {
    return failureOf(error);
  }
}

function officeUrl(officeId: string | undefined, suffix = "/"): string | null {
  const role: AdminRole | undefined = readAdminSession()?.role;
  if (role === "superuser") {
    return officeId ? `/api/offices/${officeId}${suffix}` : null;
  }
  return `/api/offices/me${suffix}`;
}

async function readOffice(officeId?: string): Promise<
  | { kind: "success"; office: AdminOffice }
  | { kind: "offline" }
  | { kind: "forbidden" }
  | { kind: "error"; message: string }
> {
  const path = officeUrl(officeId);
  if (!path) {
    const listed = await client.get("/api/offices/");
    const first = rowsOf(listed.data).map(officeFrom).find((office) => office !== null);
    if (!first) return { kind: "error", message: "No offices yet." };
    return { kind: "success", office: first };
  }
  const response = await client.get(path);
  const office = officeFrom(dataOf(response.data));
  if (!office) return { kind: "error", message: FALLBACK_MESSAGE };
  return { kind: "success", office };
}

function qrFailure(error: unknown): { kind: "forbidden" } | { kind: "error"; message: string } {
  const failed = failureOf(error);
  if (failed.kind === "forbidden") return failed;
  if (failed.kind === "offline") return { kind: "error", message: NO_RESPONSE_MESSAGE };
  return failed;
}

function filenameFrom(header: unknown, fallback: string): string {
  if (typeof header !== "string") return fallback;
  const match = /filename="?([^"]+)"?/.exec(header);
  return match?.[1] ?? fallback;
}

async function messageFromMaybeBlob(error: unknown): Promise<string | null> {
  if (!axios.isAxiosError(error)) return null;
  const data = error.response?.data;
  if (typeof Blob !== "undefined" && data instanceof Blob) {
    try {
      const parsed = JSON.parse(await data.text()) as unknown;
      return isRecord(parsed) ? text(parsed.message) : null;
    } catch {
      return null;
    }
  }
  return messageOf(error);
}

/**
 * StaffProfile from the login response. PROVISIONAL: login returns only the
 * ID, email and name, and there is no profile endpoint, so rank, department
 * and office are empty - screens hide an empty field. The office is filled in
 * by the first scan (see rememberDay). Status, role and verification are known
 * from the login succeeding at all - the backend refuses banned and unverified
 * accounts there.
 */
function staffProfileOf(data: Json): StaffProfile {
  return {
    staffId: text(data.staff_id) ?? "",
    fullName: fullNameOf(data),
    email: text(data.email) ?? "",
    rank: text(data.rank) ?? "",
    department: { id: "", name: text(data.department) ?? "" },
    office: { id: text(data.office_id) ?? "", name: text(data.office_name) ?? "" },
    accountStatus: "active",
    role: "staff",
    emailVerified: true,
    deviceBoundAt: null,
  };
}

/**
 * A failed staff login as a LoginResult.
 *
 * "Invalid credentials." is confirmed (400, as a non-field error). The wording
 * for a wrong device, a banned account and an unverified email is not
 * documented, so those are PROVISIONAL matches on the message - confirm them
 * against the backend and tighten these when it does.
 */
function staffLoginFailureOf(error: unknown, staffIdOrEmail: string): LoginResult {
  if (isOffline(error)) return { kind: "offline" };
  const status = statusOf(error);
  if (status === 429) {
    return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
  }
  const message = messageOf(error) ?? "";
  if (/device/i.test(message)) return { kind: "wrong_device" };
  if (/\bban|deactiv|suspend|disabled/i.test(message)) return { kind: "account_banned" };
  if (/verif/i.test(message)) {
    return {
      kind: "email_not_verified",
      email: staffIdOrEmail.includes("@") ? staffIdOrEmail : "your email",
    };
  }
  // Includes field errors such as a staff ID over six characters - to the
  // person typing, that is simply a staff ID that does not exist.
  if (status === 400 || status === 401) return { kind: "invalid_credentials" };
  return { kind: "error", message: message || FALLBACK_MESSAGE };
}

/**
 * An AttendanceRecord as an AttendanceDay.
 *
 * The backend's status is only signed_in or signed_out. Lateness arrives as a
 * separate is_late flag - set when the sign-in is strictly after the office's
 * resumption time - and takes precedence, because it is the part of the day
 * worth flagging. The backend does not say by how much, so minutesLate stays
 * null.
 */
function attendanceDayOf(data: Json): AttendanceDay {
  const signOutAt = text(data.sign_out_at);
  return {
    id: text(data.id) ?? "",
    date: text(data.attendance_date) ?? "",
    signInAt: text(data.sign_in_at),
    signOutAt,
    status: data.is_late === true ? "late" : signOutAt ? "checked_out" : "present",
    minutesLate: null,
    officeId: text(data.office_id) ?? "",
    officeName: text(data.office_name) ?? "",
  };
}

/** Today's date in Africa/Lagos, YYYY-MM-DD - the backend's day boundary. */
function lagosToday(): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Lagos" }).format(new Date());
}

/** The backend's DecimalField takes at most six decimal places. */
function coordinate(value: number): string {
  return value.toFixed(6);
}


/** Today's record from the ones this browser has kept, or null. */
function keptToday(staffId: string): AttendanceDay | null {
  const date = lagosToday();
  return readDays(staffId).find((day) => day.date === date) ?? null;
}

/**
 * First day of a /history period, YYYY-MM-DD in Africa/Lagos. Weeks start on
 * Monday. The period always ends today.
 */
function periodStart(period: HistoryPeriod, today: string): string {
  if (period === "this_year") return `${today.slice(0, 4)}-01-01`;
  if (period === "this_month") return `${today.slice(0, 8)}01`;
  if (period === "this_week") {
    const [year, month, day] = today.split("-").map(Number);
    const date = new Date(Date.UTC(year, month - 1, day));
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7));
    return date.toISOString().slice(0, 10);
  }
  return today;
}

/** One AttendanceMonthlySummary row. Year comes from the request; the row has none. */
function monthlySummaryOf(data: Json, year: number): MonthlySummary | null {
  const month = numberOf(data.month);
  if (month === null || month < 1 || month > 12) return null;
  return {
    year,
    month,
    daysPresent: numberOf(data.days_present) ?? 0,
    daysAbsent: numberOf(data.days_absent) ?? 0,
    daysLate: numberOf(data.days_late) ?? 0,
    earlinessPercentage: numberOf(data.earliness_percentage) ?? 0,
    latenessPercentage: numberOf(data.lateness_percentage) ?? 0,
    attendancePercentage: numberOf(data.attendance_percentage) ?? 0,
  };
}

/**
 * Which months to summarise for a /history period, or null for none. An
 * omitted months parameter means "every month so far this year" to the
 * backend.
 */
function summaryMonths(period: HistoryPeriod, today: string): string | undefined | null {
  if (period === "this_month") return String(Number(today.slice(5, 7)));
  if (period === "this_year") return undefined;
  return null;
}

/**
 * A failed read of the staff member's own records. A 401 means the token is
 * gone or refused, so the session ends here rather than on the next scan.
 */
function staffReadFailureOf(error: unknown): { kind: "offline" } | { kind: "error"; message: string } {
  if (isOffline(error)) return { kind: "offline" };
  if (statusOf(error) === 401) {
    clearStaffSession();
    return { kind: "error", message: SESSION_ENDED_MESSAGE };
  }
  return { kind: "error", message: messageOf(error) ?? FALLBACK_MESSAGE };
}

/** GET /api/attendance/me/history/ as AttendanceDays, newest first. */
async function readMyDays(): Promise<AttendanceDay[]> {
  const response = await client.get("/api/attendance/me/history/");
  return rowsOf(response.data)
    .map(attendanceDayOf)
    .filter((day) => day.date !== "")
    .sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Keeps a record the backend just returned, and the office it names. Login
 * does not say which office someone belongs to, so the first scan is where the
 * profile learns it.
 */
function keepDay(day: AttendanceDay): void {
  const session = readStaffSession();
  if (!session) return;
  rememberDay(session.profile.staffId, day);
  if (day.officeId && session.profile.office.id !== day.officeId) {
    writeStaffSession({
      ...session,
      profile: { ...session.profile, office: { id: day.officeId, name: day.officeName } },
    });
  }
}

/**
 * A refused attendance check as an AttendanceOutcome.
 *
 * Confirmed wording, from the backend's flow guide: "Please go to your office
 * to sign in." and "You have already completed your attendance for today."
 * Everything else is a PROVISIONAL match on the message.
 */
function checkFailureOf(error: unknown, staffId: string | null): AttendanceOutcome {
  if (isOffline(error)) return { kind: "offline" };
  const status = statusOf(error);
  if (status === 401) {
    clearStaffSession();
    return { kind: "error", message: SESSION_ENDED_MESSAGE };
  }
  if (status === 429) {
    return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
  }

  const message = messageOf(error) ?? "";
  if (/go to your office|geofence|too far|outside/i.test(message)) {
    return { kind: "outside_geofence" };
  }
  if (/already completed/i.test(message)) {
    const day = staffId ? keptToday(staffId) : null;
    // The outcome carries the day; without one saved here, say it in words.
    if (day?.signOutAt) return { kind: "already_complete", day };
    return { kind: "error", message };
  }
  if (/office/i.test(message) && /inactive|not active|not accepting|deactiv|closed/i.test(message)) {
    return { kind: "office_inactive" };
  }
  // The office was created without a resumption time; the server refuses
  // every sign-in there until its admin sets one. Nothing the staff member
  // can retry, so say who can fix it.
  if (/resumption/i.test(message)) {
    return {
      kind: "error",
      message:
        "Your office hasn't finished setting up attendance. Ask your office admin to set the resumption time in Settings, then scan again. Nothing has been recorded.",
    };
  }
  if (/device/i.test(message)) return { kind: "wrong_device" };
  if (/\bban|deactiv|suspend|disabled/i.test(message)) return { kind: "account_banned" };
  if (/token/i.test(message) && /unknown|expired|invalid/i.test(message)) {
    return { kind: "invalid_token" };
  }
  return { kind: "error", message: message || FALLBACK_MESSAGE };
}

export const realApi: ApiClient = {
  auth: {
    // POST /api/staff/login/ - staff_id or email, never both.
    async login({ staffIdOrEmail, password, deviceId }) {
      const id = staffIdOrEmail.trim();
      const credentials = id.includes("@") ? { email: id } : { staff_id: id };
      try {
        const response = await client.post("/api/staff/login/", {
          ...credentials,
          password,
          device_id: deviceId,
        });
        const data = payloadOf(response.data);
        const access = text(data.access);
        if (!access) return { kind: "error", message: FALLBACK_MESSAGE };

        const profile = staffProfileOf(data);
        // One person per browser. Without this, a dashboard session left
        // behind would decide what getProfile returns.
        clearAdminSession();
        writeStaffSession({ access, profile });
        return { kind: "success", staff: profile };
      } catch (error) {
        return staffLoginFailureOf(error, id);
      }
    },

    // Neither login has a logout endpoint, so forgetting the tokens is the
    // whole of signing out. The device binding stays.
    async logout() {
      clearAdminSession();
      clearStaffSession();
    },

    async getProfile() {
      const admin = readAdminSession();
      if (admin) return profileFromAdminSession(admin);
      return readStaffSession()?.profile ?? null;
    },
  },

  admin: {
    // POST /api/auth/login/ with { email, password }. No device id.
    async login({ email, password }) {
      try {
        const response = await client.post("/api/auth/login/", { email, password });
        const data = dataOf(response.data);
        if (!isRecord(data)) {
          return { kind: "error", message: envelopeMessage(response.data) ?? FALLBACK_MESSAGE };
        }
        const access = text(data.access);
        const refresh = text(data.refresh) ?? "";
        const role = text(data.role);
        if (!access || (role !== "superuser" && role !== "office_admin")) {
          return {
            kind: "error",
            message: "This account cannot sign in here. Contact Headquarters.",
          };
        }
        const session: AdminSession = {
          access,
          refresh,
          role,
          email: text(data.email) ?? email,
          firstName: text(data.first_name) ?? "",
          surname: text(data.surname) ?? "",
        };
        clearStaffSession();
        writeAdminSession(session);
        return { kind: "success", staff: profileFromAdminSession(session) };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const status = statusOf(error);
        const message = messageOf(error) ?? "";
        if (status === 429) {
          return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
        }
        if (/deactiv|banned|inactive/i.test(message)) return { kind: "account_banned" };
        if (/invite|verif/i.test(message)) return { kind: "email_not_verified", email };
        if (status === 400 || status === 401) return { kind: "invalid_credentials" };
        return { kind: "error", message: message || FALLBACK_MESSAGE };
      }
    },

    async inviteAdmin({ email, firstName, surname, officeId }) {
      try {
        const response = await client.post("/api/invites/", {
          email,
          first_name: firstName,
          surname,
          office_id: officeId,
        });
        return {
          kind: "sent",
          email,
          message: envelopeMessage(response.data) ?? "Invite sent.",
        };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const message = messageOf(error) ?? "";
        if (statusOf(error) === 403) return { kind: "forbidden" };
        if (/already/i.test(message) && /admin/i.test(message)) return { kind: "already_admin" };
        if (/not a staff|not staff|no staff/i.test(message)) return { kind: "not_staff" };
        return { kind: "error", message: message || FALLBACK_MESSAGE };
      }
    },

    // GET /api/invites/
    async listInvites() {
      try {
        const response = await client.get("/api/invites/");
        return { kind: "success", invites: rowsOf(response.data).map(inviteFrom) };
      } catch (error) {
        return failureOf(error);
      }
    },

    // POST /api/invites/{id}/revoke/
    async revokeInvite(inviteId) {
      return adminAction(`/api/invites/${encodeURIComponent(inviteId)}/revoke/`, "Invite revoked.");
    },

    // GET /api/office-admins/
    async listOfficeAdmins() {
      try {
        const response = await client.get("/api/office-admins/");
        return { kind: "success", admins: rowsOf(response.data).map(officeAdminFrom) };
      } catch (error) {
        return failureOf(error);
      }
    },

    // POST /api/office-admins/{id}/deactivate/
    async deactivateOfficeAdmin(adminId) {
      return adminAction(
        `/api/office-admins/${encodeURIComponent(adminId)}/deactivate/`,
        "Admin deactivated.",
      );
    },

    // GET /api/auth/validate-invite/{token}/ - public. Unknown, used, revoked
    // and expired invites are all one 400 with the reason in the message.
    async validateInvite(token) {
      try {
        const response = await client.get(
          `/api/auth/validate-invite/${encodeURIComponent(token.trim())}/`,
        );
        const data = payloadOf(response.data);
        return {
          kind: "valid",
          invite: {
            email: text(data.email) ?? "",
            fullName: fullNameOf(data),
            role: text(data.role) ?? "office_admin",
            officeName: text(data.office_name) ?? "",
            expiresAt: text(data.expires_at),
          },
        };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const status = statusOf(error);
        const message = messageOf(error) ?? FALLBACK_MESSAGE;
        if (status === 400 || status === 404) return { kind: "invalid", message };
        return { kind: "error", message };
      }
    },

    // POST /api/auth/accept-invite/{token}/ - public.
    async acceptInvite({ token, password }) {
      try {
        const response = await client.post(
          `/api/auth/accept-invite/${encodeURIComponent(token.trim())}/`,
          { password },
        );
        const data = payloadOf(response.data);
        return { kind: "accepted", email: text(data.email) ?? "" };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const fields = fieldErrorsOf(error);
        if (fields.password) return { kind: "weak_password", message: fields.password };
        const message = messageOf(error) ?? FALLBACK_MESSAGE;
        if (statusOf(error) === 400) return { kind: "invalid", message };
        return { kind: "error", message };
      }
    },

    async listStaff() {
      try {
        const response = await client.get("/api/staff/");
        return { kind: "success", staff: rowsOf(response.data).map(staffFrom) };
      } catch (error) {
        return failureOf(error);
      }
    },

    async seedStaff(input) {
      const body: Json = {
        staff_id: input.staffId,
        surname: input.surname,
        first_name: input.firstName,
        rank: input.rank,
      };
      if (input.middleName) body.middlename = input.middleName;
      if (input.department) body.department = input.department;
      if (input.officeId) body.office_id = input.officeId;
      try {
        const response = await client.post("/api/staff/seed-staff/", body);
        const data = dataOf(response.data);
        const staffId = isRecord(data) ? text(data.staff_id) ?? input.staffId : input.staffId;
        return { kind: "created", staffId };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        if (statusOf(error) === 403) return { kind: "forbidden" };
        const headline = messageOf(error);
        const fields = Object.values(fieldErrorsOf(error)).filter(
          (field) => field !== headline && !headline?.includes(field) && field.includes(" "),
        );
        const message = [headline, ...fields].filter(Boolean).join(" ");
        return { kind: "error", message: message || FALLBACK_MESSAGE };
      }
    },

    async listOffices() {
      try {
        const response = await client.get("/api/offices/");
        return {
          kind: "success",
          offices: rowsOf(response.data).flatMap((row) => {
            const office = officeFrom(row);
            return office ? [office] : [];
          }),
        };
      } catch (error) {
        return failureOf(error);
      }
    },

    async getOffice(officeId) {
      try {
        return await readOffice(officeId);
      } catch (error) {
        return failureOf(error);
      }
    },

    // PATCH /api/offices/me/ - office admin only.
    async updateMyOffice(input) {
      try {
        const response = await client.patch("/api/offices/me/", officeSettingsBody(input));
        const office = officeFrom(dataOf(response.data));
        if (!office) return { kind: "error", message: FALLBACK_MESSAGE };
        return { kind: "success", office };
      } catch (error) {
        return failureOf(error);
      }
    },

    // PATCH /api/offices/{id}/ - superuser; only name, location, is_active.
    async updateOffice({ officeId, name, location, isActive }) {
      const body: Json = {};
      if (name !== undefined) body.name = name;
      if (location !== undefined) body.location = location;
      if (isActive !== undefined) body.is_active = isActive;
      try {
        const response = await client.patch(`/api/offices/${encodeURIComponent(officeId)}/`, body);
        const office = officeFrom(dataOf(response.data));
        if (!office) return { kind: "error", message: FALLBACK_MESSAGE };
        return { kind: "success", office };
      } catch (error) {
        return failureOf(error);
      }
    },

    // POST /api/offices/ - superuser.
    async createOffice(input) {
      try {
        const response = await client.post("/api/offices/", {
          name: input.name,
          location: input.location,
          latitude: input.latitude,
          longitude: input.longitude,
          radius_meters: input.radiusMeters,
          resumption_time: input.resumptionTime,
          is_active: true,
        });
        const office = officeFrom(dataOf(response.data));
        if (!office) return { kind: "error", message: FALLBACK_MESSAGE };
        return { kind: "success", office };
      } catch (error) {
        return failureOf(error);
      }
    },

    // POST /api/staff/{staff_id}/ban|reactivate|delete|device/
    async staffAction({ staffId, action }) {
      return adminAction(
        `/api/staff/${encodeURIComponent(staffId)}/${STAFF_ACTION_PATHS[action]}/`,
        "Done.",
      );
    },

    // PATCH /api/staff/{staff_id}/
    async updateStaff({ staffId, changes }) {
      try {
        const response = await client.patch(
          `/api/staff/${encodeURIComponent(staffId)}/`,
          staffUpdateBody(changes),
        );
        const data = dataOf(response.data);
        if (!isRecord(data)) return { kind: "error", message: FALLBACK_MESSAGE };
        return { kind: "success", staff: staffFrom(data) };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        if (statusOf(error) === 403) return { kind: "forbidden" };
        const fieldErrors = fieldErrorsOf(error);
        const message = messageOf(error) ?? FALLBACK_MESSAGE;
        if (statusOf(error) === 400) return { kind: "invalid", fieldErrors, message };
        return { kind: "error", message };
      }
    },

    async getOfficeQr(officeId) {
      try {
        const result = await readOffice(officeId);
        if (result.kind === "success") {
          return { kind: "success" as const, station: stationFromOffice(result.office) };
        }
        if (result.kind === "forbidden") return result;
        if (result.kind === "offline") return { kind: "error" as const, message: NO_RESPONSE_MESSAGE };
        return result;
      } catch (error) {
        return qrFailure(error);
      }
    },

    async setOfficeQrAccepting() {
      // No pause-scans route. Office-admin patch ignores is_active.
      return { kind: "error", message: "Pausing scans is not available on the server." };
    },

    async regenerateOfficeQr(officeId) {
      const path = officeUrl(officeId, "/qr/rotate/");
      if (!path) return { kind: "error", message: "Choose an office first." };
      try {
        const response = await client.post(path);
        const office = officeFrom(dataOf(response.data));
        if (!office) return { kind: "error", message: FALLBACK_MESSAGE };
        return { kind: "success", station: stationFromOffice(office) };
      } catch (error) {
        return qrFailure(error);
      }
    },

    async listAttendance(query) {
      try {
        const response = await client.get("/api/attendance/admin/list/", {
          params: attendanceParams(query),
        });
        const data = dataOf(response.data);
        const record = isRecord(data) ? data : {};
        const page: AdminAttendancePage = {
          count: numberOf(record.count) ?? rowsOf(response.data).length,
          page: numberOf(record.page) ?? query.page ?? 1,
          pageSize: numberOf(record.page_size) ?? query.pageSize ?? 20,
          results: rowsOf(response.data).map(attendanceFrom),
        };
        return { kind: "success", page };
      } catch (error) {
        return failureOf(error);
      }
    },

    async exportAttendance(query) {
      try {
        const response = await client.get("/api/attendance/admin/reports/", {
          params: attendanceParams(query),
          responseType: "blob",
        });
        const blob = response.data as Blob;
        return {
          kind: "success",
          blob,
          filename: filenameFrom(
            response.headers["content-disposition"],
            `attendance-report.${query.format}`,
          ),
        };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        if (statusOf(error) === 403) return { kind: "forbidden" };
        const message = await messageFromMaybeBlob(error);
        return { kind: "error", message: message ?? FALLBACK_MESSAGE };
      }
    },

    async monthlySummary({ year, months, search, page, pageSize }) {
      try {
        const response = await client.get("/api/attendance/admin/monthly-summary/", {
          params: definedParams({
            year,
            months: months?.length ? months.join(",") : undefined,
            search: search?.trim() || undefined,
            page,
            page_size: pageSize,
          }),
        });
        const data = dataOf(response.data);
        const rows = rowsOf(response.data);
        return {
          kind: "success",
          page: {
            count: (isRecord(data) ? numberOf(data.count) : null) ?? rows.length,
            results: rows.map((row) => ({
              id: text(row.id) ?? text(row.staff_id) ?? "",
              staffId: text(row.staff_id) ?? "",
              fullName: fullNameOf(row),
              department: text(row.department),
              officeName: text(row.office_name) ?? "",
              months: monthlySummariesOf(row.monthly_summaries, year),
            })),
          },
        };
      } catch (error) {
        return failureOf(error);
      }
    },
  },

  /**
   * Public endpoints: no token, no session. These are wired to the live backend.
   *
   * The backend sends readable messages but no error codes, so where two
   * failures share a status code they are told apart by their wording. That is
   * fragile - a reworded message would break it - and is marked PROVISIONAL
   * below. Ask the backend to add a stable code field and switch to that.
   */
  registration: {
    // GET /api/staff/lookup/{staff_id}/
    async lookupStaffId(staffId) {
      const id = staffId.trim();
      try {
        const response = await client.get(`/api/staff/lookup/${encodeURIComponent(id)}/`);
        const data = payloadOf(response.data);
        return {
          kind: "found",
          staff: {
            staffId: text(data.staff_id) ?? id,
            fullName: fullNameOf(data),
            officeName: null,
          },
        };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const message = messageOf(error);
        // PROVISIONAL: checked before 404, in case the backend reports a
        // claimed record as "not found" with different wording.
        if (message && /regist/i.test(message)) {
          return { kind: "already_registered", staffId: id };
        }
        if (statusOf(error) === 404) return { kind: "not_found" };
        return { kind: "error", message: message ?? FALLBACK_MESSAGE };
      }
    },

    // POST /api/staff/register/
    async register({ staffId, email, phone, password, deviceId }) {
      try {
        await client.post("/api/staff/register/", {
          staff_id: staffId,
          email,
          phone,
          password,
          device_id: deviceId,
        });
        return { kind: "success", email };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const message = messageOf(error);
        // PROVISIONAL: claimed while the person was filling in the form.
        if (message && /already/i.test(message) && /regist/i.test(message)) {
          return { kind: "already_registered" };
        }
        const fieldErrors = fieldErrorsOf(error);
        if (statusOf(error) === 400 && Object.keys(fieldErrors).length > 0) {
          return { kind: "invalid_details", fieldErrors };
        }
        return { kind: "error", message: message ?? FALLBACK_MESSAGE };
      }
    },

    // POST /api/staff/verify-email/
    async verifyEmail(token) {
      try {
        await client.post("/api/staff/verify-email/", { token });
        return { kind: "verified" };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const message = messageOf(error) ?? "";
        // PROVISIONAL: all three arrive as 400 with only the wording to tell
        // them apart. A bad token is confirmed as "Invalid verification token."
        if (/expired/i.test(message)) return { kind: "expired_token" };
        if (/already/i.test(message)) return { kind: "already_verified" };
        const status = statusOf(error);
        if (status === 400 || status === 404) return { kind: "invalid_token" };
        return { kind: "error", message: message || FALLBACK_MESSAGE };
      }
    },

    // POST /api/staff/resend-verification/
    async resendVerification(staffId) {
      try {
        await client.post("/api/staff/resend-verification/", { staff_id: staffId.trim() });
        return { kind: "sent" };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        if (statusOf(error) === 429) {
          return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
        }
        return { kind: "error", message: messageOf(error) ?? FALLBACK_MESSAGE };
      }
    },
  },

  password: {
    // POST /api/auth/password-reset/ - public. Always 200 for a well-formed
    // email, whether or not an active account has it, so the screen never
    // reveals who is registered.
    // The backend matches email and role together. An admin does not pick a
    // role on the form, so both dashboard roles are asked; only a matching
    // account gets an email.
    async requestReset({ email, audience }) {
      const roles = audience === "staff" ? ["staff"] : ["office_admin", "superuser"];
      try {
        await Promise.all(
          roles.map((role) => client.post("/api/auth/password-reset/", { email, role })),
        );
        return { kind: "sent" };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        if (statusOf(error) === 429) {
          return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
        }
        const fields = fieldErrorsOf(error);
        return { kind: "error", message: fields.email ?? messageOf(error) ?? FALLBACK_MESSAGE };
      }
    },

    // POST /api/auth/password-reset/confirm/ - public. A bad, used or expired
    // link is one error on `token`; the backend does not say which.
    async reset({ uid, token, role, password }) {
      try {
        await client.post("/api/auth/password-reset/confirm/", {
          uid,
          token,
          role,
          new_password: password,
        });
        return { kind: "success" };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const fields = fieldErrorsOf(error);
        if (fields.token || fields.uid || fields.role) return { kind: "invalid_token" };
        if (fields.newPassword) return { kind: "weak_password", message: fields.newPassword };
        if (statusOf(error) === 429) {
          return { kind: "error", message: "Too many attempts. Try again in a few minutes." };
        }
        return { kind: "error", message: messageOf(error) ?? FALLBACK_MESSAGE };
      }
    },

    // POST /api/auth/password/change/ - staff JWT.
    async change({ currentPassword, newPassword }) {
      try {
        await client.post(PASSWORD_CHANGE_PATH, {
          current_password: currentPassword,
          new_password: newPassword,
        });
        return { kind: "success" };
      } catch (error) {
        const fields = fieldErrorsOf(error);
        if (statusOf(error) === 400) {
          if (fields.currentPassword) return { kind: "wrong_current_password" };
          if (fields.newPassword) return { kind: "weak_password", message: fields.newPassword };
        }
        if (statusOf(error) === 429) {
          return { kind: "error", message: "Too many attempts. Try again in a few minutes." };
        }
        return staffReadFailureOf(error);
      }
    },
  },

  attendance: {
    // GET /api/attendance/scan/?t= - public, records nothing.
    async resolveToken(token) {
      try {
        const response = await client.get("/api/attendance/scan/", { params: { t: token } });
        const data = payloadOf(response.data);
        return {
          kind: "resolved",
          office: {
            id: text(data.id) ?? "",
            name: text(data.name) ?? "",
            state: text(data.location) ?? "",
            // The scan endpoint does not say. An inactive office is refused at
            // check time and lands on office_inactive there.
            isActive: true,
          },
        };
      } catch (error) {
        if (isOffline(error)) return { kind: "offline" };
        const status = statusOf(error);
        if (status === 429) {
          return { kind: "rate_limited", retryAfterSeconds: retryAfterOf(error) };
        }
        // Confirmed: 404 "Unknown or expired QR token."
        if (status === 404 || status === 400) return { kind: "invalid_token" };
        return { kind: "error", message: messageOf(error) ?? FALLBACK_MESSAGE };
      }
    },

    // POST /api/attendance/check/ - staff JWT, geofence enforced. The first
    // punch of the Lagos day is Sign In, the second Sign Out.
    async submit({ token, deviceId, coordinates }) {
      const staffId = readStaffSession()?.profile.staffId ?? null;
      try {
        const response = await client.post("/api/attendance/check/", {
          payload_token: token,
          device_id: deviceId,
          lat: coordinate(coordinates.latitude),
          lng: coordinate(coordinates.longitude),
        });
        const day = attendanceDayOf(payloadOf(response.data));
        keepDay(day);
        return day.signOutAt ? { kind: "signed_out", day } : { kind: "signed_in", day };
      } catch (error) {
        return checkFailureOf(error, staffId);
      }
    },

    // Today's record from GET /api/attendance/me/history/. There is no
    // "today" endpoint, so this reads the history and picks today out.
    //
    // A network or server failure falls back to the record this browser kept
    // from its last scan: /scan only uses the answer to word a button, and the
    // check itself is decided by the server either way. A refused token is
    // not a network failure, so that one is reported.
    async today() {
      const date = lagosToday();
      const staffId = readStaffSession()?.profile.staffId;
      if (!staffId) return { kind: "success", date, day: null };
      try {
        const day = (await readMyDays()).find((kept) => kept.date === date) ?? null;
        if (day) keepDay(day);
        return { kind: "success", date, day };
      } catch (error) {
        if (statusOf(error) === 401) return staffReadFailureOf(error);
        return { kind: "success", date, day: keptToday(staffId) };
      }
    },

    // Records from GET /api/attendance/me/history/, which takes no date
    // filter, so the period is applied here. Figures from the monthly-summary
    // endpoint, asked for in parallel when the period covers whole months.
    async history({ period }) {
      const today = lagosToday();
      const from = periodStart(period, today);
      const year = Number(today.slice(0, 4));
      const months = summaryMonths(period, today);
      try {
        const [days, summaryResponse] = await Promise.all([
          readMyDays(),
          months === null
            ? Promise.resolve(null)
            : client.get("/api/attendance/me/history/monthly-summary/", {
                params: definedParams({ year, months }),
              }),
        ]);
        const summaries = summaryResponse
          ? rowsOf(summaryResponse.data).flatMap((row) => monthlySummaryOf(row, year) ?? [])
          : [];
        return {
          kind: "success",
          days: days.filter((day) => day.date >= from && day.date <= today),
          summaries,
        };
      } catch (error) {
        return staffReadFailureOf(error);
      }
    },
  },
};
