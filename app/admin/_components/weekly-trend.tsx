import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { cn } from "@/lib/utils"
import type { TrendDay } from "../_hooks/use-dashboard"

const PLOT_HEIGHT = 184

/**
 * Sign-ins per weekday over the last seven days. Bars are scaled against the
 * active headcount when it is known, so a full office reaches the top.
 */
export function WeeklyTrend({ days, activeStaff }: { days: TrendDay[]; activeStaff: number }) {
  const scaleMax = Math.max(activeStaff, ...days.map((day) => day.value), 1)

  return (
    <section className="rounded-[20px] border border-line/80 bg-white px-4 pt-5 pb-10 sm:px-6 sm:pt-6 sm:pb-16">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-[20px] leading-none font-bold tracking-tight text-ink">
            Sign-ins This Week
          </h2>
          <p className="mt-2 text-[13px] text-olive">
            Staff who signed in each weekday, last 7 days
          </p>
        </div>
        <Link
          href="/admin/reports"
          className="inline-flex shrink-0 items-center gap-1 pt-0.5 text-[14px] font-medium text-nysc-green hover:underline"
        >
          Monthly report
          <ArrowRight className="size-3.5" strokeWidth={2.2} />
        </Link>
      </div>

      <div className="relative mt-6 overflow-hidden rounded-[14px] bg-surface-50 px-4 pt-5 sm:px-8">
        <div className="pointer-events-none absolute inset-x-0 top-5 bottom-0 flex flex-col justify-between">
          {Array.from({ length: 5 }).map((_, index) => (
            <div key={index} className="border-t border-surface-300" />
          ))}
        </div>

        <div className="relative flex h-49 items-end">
          {days.map((day) => (
            <div key={day.date} className="flex min-w-0 flex-1 flex-col items-center">
              <span className="mb-2 text-[13px] font-medium tabular-nums text-slate">
                {day.value}
              </span>
              <div
                className={cn(
                  "w-15 rounded-t-2 sm:w-18",
                  day.isToday ? "bg-nysc-mid" : "bg-nysc-green"
                )}
                style={{ height: `${(day.value / scaleMax) * PLOT_HEIGHT}px` }}
              />
            </div>
          ))}
        </div>
      </div>

      <div className="mt-3.5 flex px-4 sm:px-8">
        {days.map((day) => (
          <p
            key={day.date}
            className={cn(
              "min-w-0 flex-1 text-center text-[11px] whitespace-nowrap sm:text-[13px]",
              day.isToday ? "font-semibold text-nysc-mid" : "font-medium text-slate"
            )}
          >
            {day.isToday ? "Today" : day.label}
          </p>
        ))}
      </div>
    </section>
  )
}
