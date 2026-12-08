import { api } from "@/lib/api";
import type { AdminAttendanceQuery, AdminAttendanceRow, AdminFailure } from "@/types";

const PAGE_SIZE = 100;

/**
 * Stops a runaway loop if the server keeps saying there is more. At 100 a page
 * this is 2,000 records - several weeks for a large office.
 */
const MAX_PAGES = 20;

/**
 * Every attendance record in a date range, following pages until the count
 * the server reported has arrived.
 *
 * The dashboard counts these rows, so a single page would undercount without
 * saying so. If the backend ignores paging and returns everything at once,
 * the first response already meets its own count and the loop ends there.
 */
export async function loadAttendanceRange(
  query: Pick<AdminAttendanceQuery, "startDate" | "endDate">,
): Promise<{ kind: "success"; rows: AdminAttendanceRow[]; complete: boolean } | AdminFailure> {
  const rows: AdminAttendanceRow[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const result = await api.admin.listAttendance({ ...query, page, pageSize: PAGE_SIZE });
    if (result.kind !== "success") return result;
    rows.push(...result.page.results);
    const done = result.page.results.length === 0 || rows.length >= result.page.count;
    if (done) return { kind: "success", rows, complete: true };
  }
  return { kind: "success", rows, complete: false };
}
