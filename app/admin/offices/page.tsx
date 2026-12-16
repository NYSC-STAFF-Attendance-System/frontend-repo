import type { Metadata } from "next"

import { OfficesPanel } from "./_components/offices-panel"

export const metadata: Metadata = {
  title: "Offices | NYSC Portal",
  description: "Every office, its sign-in area, and whether it is open.",
}

export default function OfficesPage() {
  return <OfficesPanel />
}
