import type { Metadata } from "next"

import { StaffDirectory } from "./_components/staff-directory"

export const metadata: Metadata = {
  title: "Staff | NYSC Portal",
  description: "Every staff record on the server, with registration status.",
}

export default function StaffPage() {
  return <StaffDirectory />
}
