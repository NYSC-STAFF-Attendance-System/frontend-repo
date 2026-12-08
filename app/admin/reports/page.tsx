import type { Metadata } from "next"

import { ReportsPanel } from "./_components/reports-panel"

export const metadata: Metadata = {
  title: "Monthly Report | NYSC Portal",
  description: "Monthly attendance and lateness for each active staff member.",
}

export default function ReportsPage() {
  return <ReportsPanel />
}
