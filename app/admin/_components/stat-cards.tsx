import Link from "next/link"
import {
  ArrowUpRight,
  CheckCircle2,
  Clock,
  Hourglass,
  LogOut,
  UserPlus,
  UserX,
} from "lucide-react"

import { cn } from "@/lib/utils"
import type { DashboardStats } from "../_hooks/use-dashboard"

/**
 * Today's counts. Every figure is a count of records the server returned;
 * none is a rate or a judgement the backend has not made.
 */
export function StatCards({ stats }: { stats: DashboardStats }) {
  const cards = [
    {
      label: "Active Staff",
      value: stats.activeStaff,
      hint: "Registered and active",
      icon: UserPlus,
      iconClass: "bg-mint text-nysc-green",
      valueClass: "text-ink",
    },
    {
      label: "Signed In",
      value: stats.signedInToday,
      hint: "Today",
      icon: CheckCircle2,
      iconClass: "bg-mint text-nysc-green",
      valueClass: "text-nysc-green",
    },
    {
      label: "Late Arrivals",
      value: stats.lateToday,
      hint: "After resumption time",
      icon: Clock,
      iconClass: "bg-danger-wash text-danger-muted",
      valueClass: "text-danger-muted",
    },
    {
      label: "Not Signed In",
      value: stats.notSignedIn,
      hint: "Active staff, no record today",
      icon: UserX,
      iconClass: "bg-danger-soft text-danger",
      valueClass: "text-danger",
    },
    {
      label: "Signed Out",
      value: stats.signedOutToday,
      hint: "Completed today",
      icon: LogOut,
      iconClass: "bg-surface-50 text-slate",
      valueClass: "text-ink",
    },
    {
      label: "Awaiting Registration",
      value: stats.awaitingRegistration,
      hint: (
        <Link
          href="/admin/staff"
          className="inline-flex items-center gap-1 font-medium text-nysc-green hover:underline"
        >
          View staff
          <ArrowUpRight className="size-3.5" />
        </Link>
      ),
      icon: Hourglass,
      iconClass: "bg-mint text-nysc-green",
      valueClass: "text-nysc-green",
    },
  ]

  return (
    <section className="grid grid-cols-2 gap-3 md:grid-cols-3 2xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <article
            key={card.label}
            className="rounded-2xl border border-line/80 bg-white p-3 shadow-[0_1px_2px_rgba(16,24,40,0.03)] sm:p-4"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <p className="min-w-0 text-[11px] leading-4 font-semibold tracking-[0.08em] text-olive-muted uppercase">
                {card.label}
              </p>
              <span
                className={cn(
                  "flex size-8 shrink-0 items-center justify-center rounded-lg",
                  card.iconClass
                )}
              >
                <Icon className="size-4" strokeWidth={1.85} />
              </span>
            </div>
            <p
              className={cn(
                "text-[26px] leading-none font-semibold tracking-tight tabular-nums sm:text-[32px]",
                card.valueClass
              )}
            >
              {card.value}
            </p>
            <div className="mt-2 text-xs text-slate">{card.hint}</div>
          </article>
        )
      })}
    </section>
  )
}
