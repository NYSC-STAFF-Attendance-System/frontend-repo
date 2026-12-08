"use client"

import { Download, Printer, RotateCcw, Search } from "lucide-react"

import { FilterSelect } from "@/app/admin/_components/filter-select"
import { Button } from "@/components/ui/button"
import { DataTable, Pagination, type DataTableColumn } from "@/components/ui/data-table"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { REPORT_PAGE_SIZE, useReports, type ReportRow } from "../_hooks/use-reports"

/** The server's percentage, trimmed to one decimal place for display. */
function percent(value: number) {
  return `${Number.isInteger(value) ? value : value.toFixed(1)}%`
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

function figure(row: ReportRow, read: (summary: NonNullable<ReportRow["summary"]>) => string) {
  return row.summary ? read(row.summary) : "—"
}

const columns: DataTableColumn<ReportRow>[] = [
  {
    id: "staff",
    header: "Staff",
    cell: (row) => (
      <div className="flex items-center gap-2.5">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-mint text-[11px] font-semibold text-nysc-green">
          {initials(row.fullName)}
        </span>
        <div>
          <p className="text-sm font-semibold text-ink">{row.fullName}</p>
          <p className="text-xs text-slate">{row.staffId}</p>
        </div>
      </div>
    ),
  },
  {
    id: "office",
    header: "Office",
    className: "text-sm text-olive",
    cell: (row) => row.officeName || "—",
  },
  {
    id: "present",
    header: "Present",
    className: "text-sm tabular-nums text-ink",
    cell: (row) => figure(row, (s) => String(s.daysPresent)),
  },
  {
    id: "absent",
    header: "Absent",
    className: "text-sm tabular-nums text-ink",
    cell: (row) => figure(row, (s) => String(s.daysAbsent)),
  },
  {
    id: "late",
    header: "Late",
    cell: (row) => (
      <span
        className={cn(
          "text-sm tabular-nums",
          row.summary && row.summary.daysLate > 0 ? "text-danger-muted" : "text-ink"
        )}
      >
        {figure(row, (s) => String(s.daysLate))}
      </span>
    ),
  },
  {
    id: "ontime",
    header: "On time",
    className: "text-sm tabular-nums text-nysc-green",
    cell: (row) => figure(row, (s) => percent(s.earlinessPercentage)),
  },
  {
    id: "attendance",
    header: "Attendance",
    cell: (row) =>
      row.summary ? (
        <span
          className={cn(
            "inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums",
            row.summary.attendancePercentage >= 90
              ? "bg-mint text-nysc-dark"
              : "bg-danger-soft text-danger"
          )}
        >
          {percent(row.summary.attendancePercentage)}
        </span>
      ) : (
        "—"
      ),
  },
]

export function ReportsPanel() {
  const report = useReports()
  const from = report.count === 0 ? 0 : (report.page - 1) * REPORT_PAGE_SIZE + 1
  const to = Math.min(report.page * REPORT_PAGE_SIZE, report.count)

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-ink sm:text-[32px]">
            Monthly Report
          </h1>
          <p className="mt-1.5 text-sm text-olive-muted">
            {report.periodLabel}. Active staff only. Attendance counts weekdays; on time is a share
            of days present.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <FilterSelect
            value={String(report.month)}
            options={report.monthOptions}
            aria-label="Month"
            className="min-w-0 flex-1 border-line sm:w-36 sm:flex-none"
            onChange={report.setMonth}
          />
          <FilterSelect
            value={String(report.year)}
            options={report.yearOptions}
            aria-label="Year"
            className="w-24 border-line"
            onChange={report.setYear}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="Print"
            className="rounded-full border-line"
            onClick={() => window.print()}
          >
            <Printer className="size-4" />
          </Button>
          <Button
            type="button"
            size="icon"
            aria-label="Download this month's records as CSV"
            title="Download this month's records as CSV"
            className="rounded-full bg-nysc-green text-white hover:bg-nysc-green/90"
            onClick={() => void report.exportCsv()}
          >
            <Download className="size-4" />
          </Button>
        </div>
      </div>

      <DataTable
        data={report.rows}
        columns={columns}
        getRowId={(row) => row.id}
        paginate={false}
        empty={
          report.loading
            ? "Loading the report…"
            : report.error
              ? report.error
              : report.query
                ? "No active staff match this search."
                : "No active staff in this report."
        }
        minWidthClass="min-w-180"
        toolbar={
          <div className="flex flex-col gap-2 border-b border-surface-200 p-3 sm:flex-row sm:items-center">
            <span className="relative min-w-0 flex-1 sm:max-w-80">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-slate" />
              <Input
                value={report.query}
                onChange={(event) => report.setQuery(event.target.value)}
                placeholder="Search name or staff ID"
                aria-label="Search name or staff ID"
                className="h-10 rounded-full border-line pl-9 text-sm shadow-none"
              />
            </span>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              aria-label="Reset filters"
              className="text-olive-muted"
              onClick={report.reset}
            >
              <RotateCcw className="size-4" />
            </Button>
          </div>
        }
        footer={
          <>
            <p className="text-sm text-olive-muted">
              Showing <span className="font-semibold text-ink">{from}</span> to{" "}
              <span className="font-semibold text-ink">{to}</span> of{" "}
              <span className="font-semibold text-ink">{report.count}</span> staff
            </p>
            <Pagination
              page={report.page}
              pageCount={report.pageCount}
              onPageChange={report.setPage}
            />
          </>
        }
      />
    </div>
  )
}
