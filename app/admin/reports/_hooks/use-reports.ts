"use client";

import { useEffect, useState } from "react";
import { useSnackbar } from "@/components/snackbar";
import { useQueryFilters } from "@/hooks/use-query-filters";
import { lagosToday, monthEnd, monthName } from "@/lib/admin/dates";
import { api } from "@/lib/api";
import { adminFailureNotice } from "@/lib/messages";
import type { AdminStaffMonthlySummary, MonthlySummary } from "@/types";

/** Rows per page. The server defaults to 25 and caps at 100. */
export const REPORT_PAGE_SIZE = 25;

/** How many past years the year picker offers, besides this one. */
const PAST_YEARS = 2;

const SEARCH_DELAY_MS = 300;

export type ReportRow = {
  id: string;
  staffId: string;
  fullName: string;
  officeName: string;
  /** The server's figures for the chosen month, or null if it sent none. */
  summary: MonthlySummary | null;
};

function currentYearMonth() {
  const today = lagosToday();
  return { year: Number(today.slice(0, 4)), month: Number(today.slice(5, 7)), today };
}

function rowFrom(staff: AdminStaffMonthlySummary, month: number): ReportRow {
  return {
    id: staff.id || staff.staffId,
    staffId: staff.staffId,
    fullName: staff.fullName || staff.staffId,
    officeName: staff.officeName,
    summary: staff.months.find((item) => item.month === month) ?? null,
  };
}

/**
 * The monthly report: one row per active staff member, with the server's
 * figures for one month. Paged and searched on the server.
 */
export function useReports() {
  const snackbar = useSnackbar();
  const now = currentYearMonth();
  const { filters, setFilters, resetFilters } = useQueryFilters({
    year: now.year,
    month: now.month,
    q: "",
    page: 1,
  });

  // The current year only has months up to this one - the backend returns
  // nothing for the future, so the picker does not offer it.
  const year = Math.min(Math.max(filters.year, now.year - PAST_YEARS), now.year);
  const lastMonth = year === now.year ? now.month : 12;
  const month = Math.min(Math.max(filters.month, 1), lastMonth);

  // The input updates at once; the request waits until typing pauses.
  const [query, setQueryInput] = useState(filters.q);
  useEffect(() => {
    if (query === filters.q) return;
    const id = window.setTimeout(() => setFilters({ q: query, page: 1 }), SEARCH_DELAY_MS);
    return () => window.clearTimeout(id);
  }, [filters.q, query, setFilters]);

  const requestKey = `${year}|${month}|${filters.q}|${filters.page}`;
  const [loaded, setLoaded] = useState<{
    key: string;
    rows: ReportRow[];
    count: number;
    error: string | null;
  }>({ key: "", rows: [], count: 0, error: null });

  useEffect(() => {
    let active = true;
    api.admin
      .monthlySummary({
        year,
        months: [month],
        search: filters.q,
        page: filters.page,
        pageSize: REPORT_PAGE_SIZE,
      })
      .then((result) => {
        if (!active) return;
        if (result.kind !== "success") {
          const notice = adminFailureNotice(result);
          setLoaded({ key: requestKey, rows: [], count: 0, error: notice.title });
          return;
        }
        setLoaded({
          key: requestKey,
          rows: result.page.results.map((staff) => rowFrom(staff, month)),
          count: result.page.count,
          error: null,
        });
      });
    return () => {
      active = false;
    };
  }, [filters.page, filters.q, month, requestKey, year]);

  const pageCount = Math.max(1, Math.ceil(loaded.count / REPORT_PAGE_SIZE));
  const page = Math.min(filters.page, pageCount);

  /** The raw records for the month, from the backend's own CSV report. */
  async function exportCsv() {
    const startDate = `${year}-${String(month).padStart(2, "0")}-01`;
    const end = monthEnd(year, month);
    const result = await api.admin.exportAttendance({
      format: "csv",
      startDate,
      endDate: end < now.today ? end : now.today,
    });
    if (result.kind !== "success") {
      const notice = adminFailureNotice(result);
      snackbar({ tone: "error", title: notice.title, description: notice.description });
      return;
    }
    const url = URL.createObjectURL(result.blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = result.filename;
    link.click();
    URL.revokeObjectURL(url);
    snackbar({ tone: "success", title: "CSV downloaded." });
  }

  return {
    year,
    month,
    periodLabel: `${monthName(month)} ${year}${year === now.year && month === now.month ? ", so far" : ""}`,
    yearOptions: Array.from({ length: PAST_YEARS + 1 }, (_, index) => String(now.year - index)),
    monthOptions: Array.from({ length: lastMonth }, (_, index) => ({
      value: String(index + 1),
      label: monthName(index + 1),
    })),
    query,
    loading: loaded.key !== requestKey,
    error: loaded.key === requestKey ? loaded.error : null,
    rows: loaded.key === requestKey ? loaded.rows : [],
    count: loaded.count,
    page,
    pageCount,
    setYear: (value: string) => setFilters({ year: Number(value), page: 1 }),
    setMonth: (value: string) => setFilters({ month: Number(value), page: 1 }),
    setQuery: setQueryInput,
    setPage: (next: number) => setFilters({ page: next }),
    reset: () => {
      setQueryInput("");
      resetFilters();
    },
    exportCsv,
  };
}
