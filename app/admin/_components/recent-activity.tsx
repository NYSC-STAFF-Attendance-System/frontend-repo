import Link from "next/link"
import { RefreshCw } from "lucide-react"

import { formatDayLabel, timeFromIso } from "@/lib/format"
import { cn } from "@/lib/utils"
import type { ActivityEvent } from "../_hooks/use-dashboard"

const kindLabel: Record<ActivityEvent["kind"], string> = {
  sign_in: "Signed in",
  late: "Signed in late",
  sign_out: "Signed out",
}

const kindTone: Record<ActivityEvent["kind"], { text: string; dot: string }> = {
  sign_in: { text: "text-nysc-green", dot: "bg-nysc-green" },
  late: { text: "text-danger-muted", dot: "bg-danger-rose" },
  sign_out: { text: "text-slate", dot: "bg-slate" },
}

function initials(name: string) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("")
}

export function RecentActivity({
  events,
  total,
  today,
  onRefresh,
}: {
  events: ActivityEvent[]
  total: number
  today: string
  onRefresh: () => void
}) {
  return (
    <section className="overflow-hidden rounded-2xl border border-line/80 bg-white shadow-[0_1px_2px_rgba(16,24,40,0.03)]">
      <div className="flex items-center justify-between gap-3 px-4 pt-5 pb-4 sm:px-5">
        <h2 className="text-base font-semibold tracking-tight text-ink">Recent Activity</h2>
        <button
          type="button"
          onClick={onRefresh}
          className="rounded-full p-1.5 text-slate hover:bg-surface-50 hover:text-ink"
          aria-label="Refresh activity"
        >
          <RefreshCw className="size-4" />
        </button>
      </div>

      {events.length === 0 ? (
        <p className="border-t border-surface-200 px-5 py-10 text-center text-sm text-slate">
          No sign-ins in the last 7 days.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left">
            <thead>
              <tr className="border-y border-surface-200 text-xs font-medium text-olive-muted">
                <th className="px-5 py-3 font-medium">Staff Member</th>
                <th className="px-5 py-3 font-medium">Time</th>
                <th className="px-5 py-3 font-medium">Office</th>
                <th className="px-5 py-3 font-medium">Event</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event.id} className="border-b border-surface-200 last:border-b-0">
                  <td className="px-5 py-3.5">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-mint text-xs font-semibold text-nysc-green">
                        {initials(event.staffName)}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-ink">{event.staffName}</p>
                        <p className="truncate text-xs text-slate">ID: {event.staffId}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-sm text-olive tabular-nums">
                    {event.date === today ? "Today" : formatDayLabel(event.date)},{" "}
                    {timeFromIso(event.at)}
                  </td>
                  <td className="px-5 py-3.5 text-sm text-olive">{event.place}</td>
                  <td className="px-5 py-3.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1.5 text-sm font-medium",
                        kindTone[event.kind].text
                      )}
                    >
                      <span className={cn("size-1.5 rounded-full", kindTone[event.kind].dot)} />
                      {kindLabel[event.kind]}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-surface-200 px-5 py-4 text-sm">
        <p className="text-slate">
          Showing {events.length} of {total} events in the last 7 days
        </p>
        <Link href="/admin/attendance" className="font-medium text-nysc-green hover:underline">
          All attendance records →
        </Link>
      </div>
    </section>
  )
}
