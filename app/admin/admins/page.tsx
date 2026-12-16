import type { Metadata } from "next"

import { AdminsPanel } from "./_components/admins-panel"

export const metadata: Metadata = {
  title: "Admins | NYSC Portal",
  description: "Office admins and their invitations.",
}

export default function AdminsPage() {
  return <AdminsPanel />
}
