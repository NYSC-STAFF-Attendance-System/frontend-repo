"use client"

import { RefreshCw } from "lucide-react"

import { Button } from "@/components/ui/button"
import { useStaff } from "@/hooks/use-staff"
import { formatLongDate, lagosToday } from "@/lib/admin/dates"
import { useDashboard } from "../_hooks/use-dashboard"
import { QuickActions } from "./quick-actions"
import { RecentActivity } from "./recent-activity"
import { StatCards } from "./stat-cards"
import { WeeklyTrend } from "./weekly-trend"

export function Dashboard() {
  const staff = useStaff()
  const { state, reload } = useDashboard()
  const firstName = staff.fullName.split(" ")[0]
  const today = state.name === "ready" ? state.today : lagosToday()

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-[26px] leading-tight font-semibold tracking-tight text-ink sm:text-[28px] md:text-[32px]">
          Welcome back{firstName ? `, ${firstName}` : ""}
        </h1>
        <p className="mt-1.5 text-sm text-olive-muted">
          Here&apos;s the attendance overview for today, {formatLongDate(today)}.
        </p>
      </div>

      {state.name === "loading" ? (
        <p className="rounded-2xl border border-line/80 bg-white px-5 py-10 text-center text-sm text-slate">
          Loading today&apos;s attendance…
        </p>
      ) : null}

      {state.name === "error" ? (
        <div className="flex flex-col items-center gap-3 rounded-2xl border border-line/80 bg-white px-5 py-10 text-center">
          <p className="text-sm font-semibold text-ink">{state.title}</p>
          {state.description ? <p className="text-sm text-slate">{state.description}</p> : null}
          <Button type="button" variant="outline" onClick={reload} className="rounded-full">
            <RefreshCw data-icon="inline-start" className="size-4" />
            Try again
          </Button>
        </div>
      ) : null}

      {state.name === "ready" ? (
        <>
          {!state.complete ? (
            <p className="rounded-xl bg-danger-soft px-4 py-2.5 text-sm text-danger">
              There were too many records to load them all, so these counts are lower than the real
              figures. The attendance page has the full list.
            </p>
          ) : null}

          <StatCards stats={state.stats} />

          <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
            <WeeklyTrend days={state.trend} activeStaff={state.stats.activeStaff} />
            <QuickActions />
          </div>

          <RecentActivity
            events={state.recent}
            total={state.eventCount}
            today={state.today}
            onRefresh={reload}
          />
        </>
      ) : null}
    </div>
  )
}
