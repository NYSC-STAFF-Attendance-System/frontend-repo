"use client"

import { ConfirmDialog } from "@/app/admin/_components/confirm-dialog"
import { LoadingState } from "@/components/states"
import { Button } from "@/components/ui/button"
import { formatDayLabel } from "@/lib/format"
import { cn } from "@/lib/utils"
import { useAdmins } from "../_hooks/use-admins"
import { InviteAdminPanel } from "./invite-admin"

const INVITE_TONE: Record<string, string> = {
  pending: "bg-amber-50 text-amber-700",
  accepted: "bg-emerald-50 text-nysc",
  revoked: "bg-zinc-100 text-zinc-500",
  expired: "bg-zinc-100 text-zinc-500",
}

function day(iso: string | null) {
  return iso ? formatDayLabel(iso.slice(0, 10)) : "—"
}

function roleLabel(role: string) {
  return role.replaceAll("_", " ")
}

export function AdminsPanel() {
  const admins = useAdmins()

  if (!admins.isSuperAdmin) {
    return (
      <p className="rounded-2xl border border-zinc-200/80 bg-white p-6 text-sm text-zinc-500">
        Only superusers manage admins.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-[26px] leading-tight font-bold tracking-tight text-zinc-900 sm:text-[32px]">
          Admins
        </h1>
        <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
          Invite office admins, see who accepted, and remove access.
        </p>
      </div>

      <InviteAdminPanel onSent={admins.reload} />

      {admins.loading ? (
        <LoadingState label="Loading admins" />
      ) : admins.loadError ? (
        <p className="rounded-2xl border border-zinc-200/80 bg-white p-6 text-sm text-zinc-500">
          {admins.loadError}
        </p>
      ) : (
        <>
          <section className="overflow-hidden rounded-[20px] border border-zinc-200/80 bg-white">
            <h2 className="px-5 pt-5 text-lg font-bold text-zinc-900">Office admins</h2>
            <div className="overflow-x-auto">
              <table className="mt-3 w-full min-w-160 text-left text-sm">
                <thead>
                  <tr className="border-y border-zinc-100 text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                    <th className="px-5 py-3">Name</th>
                    <th className="px-5 py-3">Office</th>
                    <th className="px-5 py-3">Role</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.admins.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-5 py-10 text-center text-zinc-400">
                        No office admins yet. Invite one above.
                      </td>
                    </tr>
                  ) : (
                    admins.admins.map((admin) => (
                      <tr key={admin.id} className="border-b border-zinc-100 last:border-b-0">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-zinc-800">{admin.fullName || admin.email}</p>
                          <p className="text-xs text-zinc-400">{admin.email}</p>
                        </td>
                        <td className="px-5 py-3 text-zinc-600">{admin.officeName || "—"}</td>
                        <td className="px-5 py-3 text-zinc-600 capitalize">{roleLabel(admin.role)}</td>
                        <td className="px-5 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-xs font-medium",
                              admin.isActive ? "bg-emerald-50 text-nysc" : "bg-zinc-100 text-zinc-500",
                            )}
                          >
                            {admin.isActive ? "Active" : "Deactivated"}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {admin.isActive ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => admins.setPending({ kind: "deactivate", admin })}
                              className="rounded-lg border-red-200 text-red-600 hover:bg-red-50"
                            >
                              Deactivate
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="overflow-hidden rounded-[20px] border border-zinc-200/80 bg-white">
            <h2 className="px-5 pt-5 text-lg font-bold text-zinc-900">Invitations</h2>
            <div className="overflow-x-auto">
              <table className="mt-3 w-full min-w-160 text-left text-sm">
                <thead>
                  <tr className="border-y border-zinc-100 text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                    <th className="px-5 py-3">Invitee</th>
                    <th className="px-5 py-3">Office</th>
                    <th className="px-5 py-3">Sent</th>
                    <th className="px-5 py-3">Expires</th>
                    <th className="px-5 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {admins.invites.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-5 py-10 text-center text-zinc-400">
                        No invitations sent yet.
                      </td>
                    </tr>
                  ) : (
                    admins.invites.map((invite) => (
                      <tr key={invite.id} className="border-b border-zinc-100 last:border-b-0">
                        <td className="px-5 py-3">
                          <p className="font-semibold text-zinc-800">{invite.fullName || invite.email}</p>
                          <p className="text-xs text-zinc-400">{invite.email}</p>
                        </td>
                        <td className="px-5 py-3 text-zinc-600">{invite.officeName || "—"}</td>
                        <td className="px-5 py-3 text-zinc-600">{day(invite.createdAt)}</td>
                        <td className="px-5 py-3 text-zinc-600">{day(invite.expiresAt)}</td>
                        <td className="px-5 py-3">
                          <span
                            className={cn(
                              "rounded-full px-2.5 py-1 text-xs font-medium capitalize",
                              INVITE_TONE[invite.status] ?? "bg-zinc-100 text-zinc-500",
                            )}
                          >
                            {invite.status}
                          </span>
                        </td>
                        <td className="px-5 py-3 text-right">
                          {invite.status === "pending" ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              onClick={() => admins.setPending({ kind: "revoke", invite })}
                              className="rounded-lg border-zinc-200"
                            >
                              Revoke
                            </Button>
                          ) : null}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}

      {admins.pending ? (
        admins.pending.kind === "revoke" ? (
          <ConfirmDialog
            title="Revoke this invitation?"
            message={`The link sent to ${admins.pending.invite.email} will stop working. You can send a new one later.`}
            confirmLabel="Revoke"
            busyLabel="Revoking..."
            busy={admins.running}
            onCancel={() => admins.setPending(null)}
            onConfirm={() => void admins.confirmPending()}
          />
        ) : (
          <ConfirmDialog
            title="Deactivate this admin?"
            message={`${admins.pending.admin.fullName || admins.pending.admin.email} will no longer be able to sign in to the dashboard.`}
            confirmLabel="Deactivate"
            busyLabel="Deactivating..."
            danger
            busy={admins.running}
            onCancel={() => admins.setPending(null)}
            onConfirm={() => void admins.confirmPending()}
          />
        )
      ) : null}
    </div>
  )
}
