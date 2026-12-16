"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { api } from "@/lib/api";
import { downloadCsv } from "@/lib/csv";
import { formatDayLabel, timeFromIso } from "@/lib/format";
import { adminFailureNotice } from "@/lib/messages";
import { DEFAULT_PAGE_SIZE, pageItems, paginate } from "@/lib/pagination";
import { useQueryFilters } from "@/hooks/use-query-filters";
import { useSnackbar } from "@/components/snackbar";
import type { AdminStaffMember } from "@/types";

const FILTERS = {
  q: "",
  department: "all",
  office: "all",
  status: "all",
  page: 1,
};

/** The backend's staff statuses, in the order the filter lists them. */
export const STAFF_STATUSES = [
  { value: "active", label: "Active" },
  { value: "pending_registration", label: "Not yet registered" },
  { value: "pending_email_verification", label: "Awaiting email verification" },
  { value: "banned", label: "Banned" },
  { value: "deleted", label: "Deleted" },
] as const;

export type StaffRow = {
  id: string;
  name: string;
  staffId: string;
  initials: string;
  department: string;
  office: string;
  registeredOn: string;
  registeredAt: string;
  /** Human label for the status. */
  status: string;
  /** The backend's raw status value, for filtering and colour. */
  statusKey: string;
  /** The record as the server sent it, for the Manage panel. */
  member: AdminStaffMember;
};

function labelStatus(status: string) {
  return STAFF_STATUSES.find((item) => item.value === status)?.label ?? status.replaceAll("_", " ");
}

function initialsFor(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function useStaffDirectory() {
  const snackbar = useSnackbar();
  const { filters, setFilters, resetFilters } = useQueryFilters(FILTERS);
  const [rows, setRows] = useState<StaffRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setRevision((current) => current + 1);
  }, []);

  useEffect(() => {
    let active = true;
    api.admin.listStaff().then((result) => {
      if (!active) return;
      setLoading(false);
      if (result.kind !== "success") {
        const notice = adminFailureNotice(result);
        setLoadError(notice.title);
        snackbar({ tone: "error", title: notice.title, description: notice.description });
        return;
      }
      setLoadError(null);
      setRows(
        result.staff.map((staff) => ({
          id: staff.id || staff.staffId,
          name: staff.fullName || staff.staffId,
          staffId: staff.staffId,
          initials: initialsFor(staff.fullName || staff.staffId),
          department: staff.department?.replaceAll("_", " ") || "—",
          office: staff.officeName || "—",
          registeredOn: staff.registeredAt ? formatDayLabel(staff.registeredAt.slice(0, 10)) : "—",
          registeredAt: staff.registeredAt ? timeFromIso(staff.registeredAt) : "",
          status: labelStatus(staff.status || "unknown"),
          statusKey: staff.status || "unknown",
          member: staff,
        })),
      );
    });
    return () => {
      active = false;
    };
  }, [revision, snackbar]);

  const departments = useMemo(
    () => [...new Set(rows.map((row) => row.department))].filter((value) => value !== "—").sort(),
    [rows],
  );
  const offices = useMemo(
    () => [...new Set(rows.map((row) => row.office))].filter((value) => value !== "—").sort(),
    [rows],
  );

  const filtered = useMemo(() => {
    const needle = filters.q.trim().toLowerCase();
    return rows.filter((staff) => {
      const matchesQuery =
        needle.length === 0 ||
        staff.name.toLowerCase().includes(needle) ||
        staff.staffId.toLowerCase().includes(needle);
      const matchesDepartment = filters.department === "all" || staff.department === filters.department;
      const matchesOffice = filters.office === "all" || staff.office === filters.office;
      const matchesStatus = filters.status === "all" || staff.statusKey === filters.status;
      return matchesQuery && matchesDepartment && matchesOffice && matchesStatus;
    });
  }, [filters.department, filters.office, filters.q, filters.status, rows]);

  const page = paginate(filtered, filters.page, DEFAULT_PAGE_SIZE);
  const countOf = (status: string) => rows.filter((row) => row.statusKey === status).length;

  const exportList = useCallback(() => {
    const header = "Name,Staff ID,Department,Office,Status,Registered";
    const body = filtered.map((staff) =>
      [staff.name, staff.staffId, staff.department, staff.office, staff.status, staff.registeredOn]
        .map((value) => `"${value.replaceAll('"', '""')}"`)
        .join(","),
    );
    downloadCsv("staff.csv", [header, ...body].join("\n"));
    snackbar({ tone: "success", title: "Staff list downloaded." });
  }, [filtered, snackbar]);

  return {
    loading,
    loadError,
    reload,
    total: rows.length,
    activeCount: countOf("active"),
    unregisteredCount: countOf("pending_registration"),
    unverifiedCount: countOf("pending_email_verification"),
    departments,
    offices,
    query: filters.q,
    department: filters.department,
    office: filters.office,
    status: filters.status,
    setQuery: (q: string) => setFilters({ q }),
    setDepartment: (department: string) => setFilters({ department }),
    setOffice: (office: string) => setFilters({ office }),
    setStatus: (status: string) => setFilters({ status, page: 1 }),
    setPage: (pageNumber: number | ((current: number) => number)) =>
      setFilters({
        page: typeof pageNumber === "function" ? pageNumber(filters.page) : pageNumber,
      }),
    resetFilters,
    filtered,
    visible: page.rows,
    currentPage: page.currentPage,
    pageCount: page.pageCount,
    pageItems: pageItems(page.currentPage, page.pageCount),
    showingFrom: page.from,
    showingTo: page.to,
    exportList,
  };
}
