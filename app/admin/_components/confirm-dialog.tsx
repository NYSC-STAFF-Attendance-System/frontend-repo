"use client"

import { useId } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

/** A yes/no question before an action that is hard to undo. */
export function ConfirmDialog({
  title,
  message,
  confirmLabel,
  busyLabel,
  busy,
  danger = false,
  onCancel,
  onConfirm,
}: {
  title: string
  message: string
  confirmLabel: string
  busyLabel: string
  busy: boolean
  danger?: boolean
  onCancel: () => void
  onConfirm: () => void
}) {
  const titleId = useId()
  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-zinc-900/30 px-4">
      <div
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="w-full max-w-md rounded-[24px] border border-line bg-white p-6 shadow-[0_24px_80px_rgba(16,24,40,0.18)]"
      >
        <h2 id={titleId} className="text-xl font-bold text-ink">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-6 text-olive-muted">{message}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel} className="h-11 rounded-xl">
            Cancel
          </Button>
          <Button
            type="button"
            disabled={busy}
            onClick={onConfirm}
            className={cn(
              "h-11 rounded-xl px-4 text-white",
              danger ? "bg-red-600 hover:bg-red-600/90" : "bg-nysc hover:bg-nysc/90",
            )}
          >
            {busy ? busyLabel : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  )
}
