"use client"

import { useState } from "react"

import {
  BadgeCheck,
  Download,
  MailWarning,
  MapPin,
  UserPlus,
  Users,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react"

import { FilterSelect } from "@/app/admin/_components/filter-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { cn } from "@/lib/utils"
import { LoadingState } from "@/components/states"
import { SeedStaffPanel } from "./seed-staff"
import { StaffManageSheet } from "./staff-manage-sheet"
import { STAFF_STATUSES, useStaffDirectory, type StaffRow } from "../_hooks/use-staff-directory"

const statusTone: Record<string, string> = {
  active: "bg-emerald-50 text-nysc",
  pending_registration: "bg-zinc-100 text-zinc-500",
  pending_email_verification: "bg-amber-50 text-amber-700",
  banned: "bg-red-50 text-red-600",
  deleted: "bg-zinc-100 text-zinc-400",
}

function StatCard({
  label,
  value,
  hint,
  icon: Icon,
  selected,
  onClick,
}: {
  label: string
  value: number
  hint: string
  icon: typeof Users
  selected: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      className={cn(
        "rounded-2xl border bg-white p-5 text-left transition-colors hover:border-nysc/40",
        selected ? "border-nysc ring-1 ring-nysc/30" : "border-zinc-200/80"
      )}
    >
      <div className="flex items-start justify-between">
        <div>
          <p className="text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
            {label}
          </p>
          <p className="mt-3 text-[32px] leading-none font-semibold tracking-tight text-zinc-900 tabular-nums sm:text-[40px]">
            {value}
          </p>
        </div>
        <span className="flex size-11 items-center justify-center rounded-full bg-zinc-100 text-zinc-500">
          <Icon className="size-5" />
        </span>
      </div>
      <p className="mt-4 text-sm text-zinc-400">{hint}</p>
    </button>
  )
}

function ProfileAvatar({ staff }: { staff: StaffRow }) {
  return (
    <span className="flex size-10 items-center justify-center rounded-full bg-emerald-100 text-xs font-semibold text-nysc">
      {staff.initials || "?"}
    </span>
  )
}

/**
 * Every staff record the server returns for this admin's scope. Staff are not
 * approved here: they become active by registering on their phone and
 * verifying their email.
 */
export function StaffDirectory() {
  const {
    loading,
    loadError,
    reload,
    total,
    activeCount,
    unregisteredCount,
    unverifiedCount,
    status,
    setStatus,
    departments,
    offices,
    query,
    department,
    office,
    setQuery,
    setDepartment,
    setOffice,
    setPage,
    visible,
    currentPage,
    pageCount,
    pageItems,
    showingFrom,
    showingTo,
    filtered,
    exportList,
  } = useStaffDirectory()
  const [managing, setManaging] = useState<StaffRow | null>(null)

  return (
    <div className="flex flex-col gap-6">
      <SeedStaffPanel onSeeded={reload} />
      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
        <div className="max-w-2xl">
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-zinc-900 sm:text-[32px]">
            Staff
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
            Everyone on the server for your office. Seeded staff become active once they
            register on their phone and verify their email.
          </p>
        </div>
        <Button
          variant="outline"
          onClick={exportList}
          className="h-10 rounded-xl border-zinc-200 bg-white px-4 text-zinc-700 shadow-none"
        >
          <Download data-icon="inline-start" className="size-4" />
          Export List
        </Button>
      </div>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="All staff"
          value={total}
          hint="Every record on the server"
          icon={Users}
          selected={status === "all"}
          onClick={() => setStatus("all")}
        />
        <StatCard
          label="Active"
          value={activeCount}
          hint="Registered and verified"
          icon={BadgeCheck}
          selected={status === "active"}
          onClick={() => setStatus("active")}
        />
        <StatCard
          label="Not yet registered"
          value={unregisteredCount}
          hint="Seeded, waiting to sign up"
          icon={UserPlus}
          selected={status === "pending_registration"}
          onClick={() => setStatus("pending_registration")}
        />
        <StatCard
          label="Awaiting email"
          value={unverifiedCount}
          hint="Registered, email not verified"
          icon={MailWarning}
          selected={status === "pending_email_verification"}
          onClick={() => setStatus("pending_email_verification")}
        />
      </section>

      <section
        id="staff-table"
        className="overflow-hidden rounded-[20px] border border-zinc-200/80 bg-white"
      >
        <div className="flex flex-col gap-3 px-3 py-4 sm:px-5 lg:flex-row lg:items-center lg:justify-between">
          <label className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-zinc-400" />
            <Input
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
              placeholder="Search by name or ID..."
              className="h-10 rounded-full border-zinc-200 bg-white pl-10 text-sm shadow-none"
            />
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <FilterSelect
              value={status}
              onChange={setStatus}
              aria-label="Filter Status"
              className="w-full min-w-0 rounded-xl sm:w-auto sm:min-w-40"
              options={[
                { value: "all", label: "All statuses" },
                ...STAFF_STATUSES.map((item) => ({ value: item.value, label: item.label })),
              ]}
            />
            <FilterSelect
              value={department}
              onChange={(value) => {
                setDepartment(value)
                setPage(1)
              }}
              aria-label="Filter Department"
              className="w-full min-w-0 rounded-xl sm:w-auto sm:min-w-40"
              options={[
                { value: "all", label: "Filter Department" },
                ...departments.map((value) => ({ value, label: value })),
              ]}
            />
            <FilterSelect
              value={office}
              onChange={(value) => {
                setOffice(value)
                setPage(1)
              }}
              aria-label="Filter Office"
              className="w-full min-w-0 rounded-xl sm:w-auto sm:min-w-40"
              options={[
                { value: "all", label: "Filter Office" },
                ...offices.map((value) => ({ value, label: value })),
              ]}
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-200 text-left">
            <thead>
              <tr className="border-y border-zinc-100 text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                <th className="px-5 py-3 font-semibold">Profile</th>
                <th className="px-5 py-3 font-semibold">Staff Details</th>
                <th className="px-5 py-3 font-semibold">
                  Department &amp; Office
                </th>
                <th className="px-5 py-3 font-semibold">Registered</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 text-right font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10">
                    <LoadingState label="Loading staff" />
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-16 text-center text-sm text-zinc-400"
                  >
                    {loadError ?? "No staff match these filters."}
                  </td>
                </tr>
              ) : (
                visible.map((staff) => (
                  <tr key={staff.id} className="border-b border-zinc-100 last:border-b-0">
                    <td className="px-5 py-4">
                      <ProfileAvatar staff={staff} />
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-sm font-semibold text-zinc-800">
                        {staff.name}
                      </p>
                      <p className="mt-0.5 text-xs text-zinc-400">{staff.staffId}</p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="flex items-center gap-1.5 text-sm text-zinc-600">
                        <span className="size-1.5 rounded-full bg-zinc-300" />
                        {staff.department}
                      </p>
                      <p className="mt-1 flex items-center gap-1.5 text-xs text-zinc-400">
                        <MapPin className="size-3" />
                        {staff.office}
                      </p>
                    </td>
                    <td className="px-5 py-4 text-sm text-zinc-500">
                      <p>{staff.registeredOn}</p>
                      <p className="mt-0.5 text-xs text-zinc-400">
                        {staff.registeredAt}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={cn(
                          "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium",
                          statusTone[staff.statusKey] ?? "bg-zinc-100 text-zinc-500"
                        )}
                      >
                        <span className="size-1.5 rounded-full bg-current opacity-60" />
                        {staff.status}
                      </span>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => setManaging(staff)}
                        className="rounded-lg border-zinc-200"
                      >
                        Manage
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col items-center gap-3 px-4 py-4 sm:flex-row sm:justify-between sm:px-5">
          <p className="text-center text-sm text-zinc-400 sm:text-left">
            Showing {showingFrom} to {showingTo} of {filtered.length} entries
          </p>
          <div className="flex items-center gap-1">
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-zinc-400"
              disabled={currentPage === 1}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
              aria-label="Previous page"
            >
              <ChevronLeft className="size-4" />
            </Button>
            <p className="min-w-16 px-1 text-center text-sm font-semibold text-zinc-700 tabular-nums sm:hidden">
              {currentPage} / {pageCount}
            </p>
            <div className="hidden items-center gap-1 sm:flex">
              {pageItems.map((item, index) =>
                item === "ellipsis" ? (
                  <span
                    key={`ellipsis-${index}`}
                    className="flex size-8 items-center justify-center text-sm text-zinc-400"
                  >
                    ...
                  </span>
                ) : (
                  <Button
                    key={item}
                    size="icon-sm"
                    variant={item === currentPage ? "default" : "ghost"}
                    className={cn(
                      "size-8 text-sm",
                      item === currentPage
                        ? "bg-nysc text-white hover:bg-nysc/90"
                        : "text-zinc-500",
                    )}
                    onClick={() => setPage(item)}
                    aria-label={`Page ${item}`}
                    aria-current={item === currentPage ? "page" : undefined}
                  >
                    {item}
                  </Button>
                ),
              )}
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              className="text-zinc-400"
              disabled={currentPage === pageCount}
              onClick={() => setPage((value) => Math.min(pageCount, value + 1))}
              aria-label="Next page"
            >
              <ChevronRight className="size-4" />
            </Button>
          </div>
        </div>
      </section>

      {managing ? (
        <StaffManageSheet
          key={managing.id}
          member={managing.member}
          statusLabel={managing.status}
          onClose={() => setManaging(null)}
          onChanged={reload}
        />
      ) : null}
    </div>
  )
}
