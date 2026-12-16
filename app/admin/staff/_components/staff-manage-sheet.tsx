"use client"

import { ArrowRightLeft, Save } from "lucide-react"

import { ConfirmDialog } from "@/app/admin/_components/confirm-dialog"
import { FilterSelect } from "@/app/admin/_components/filter-select"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { cn } from "@/lib/utils"
import type { AdminStaffMember } from "@/types"
import { STAFF_DEPARTMENTS } from "../_logic/staff-seed"
import { ACTION_COPY, actionsFor, useStaffManage, type StaffForm } from "../_hooks/use-staff-manage"

/**
 * Details and actions for one staff record. Keyed by the record in the parent,
 * so opening another person starts from a fresh form.
 */
export function StaffManageSheet({
  member,
  statusLabel,
  onClose,
  onChanged,
}: {
  member: AdminStaffMember
  statusLabel: string
  onClose: () => void
  onChanged: () => void
}) {
  const manage = useStaffManage(member, () => {
    onChanged()
    onClose()
  })
  // Ban, reactivate, delete and device reset are office-admin only on the API.
  const actions = manage.isSuperAdmin ? [] : actionsFor(member.status)
  const editable = member.status !== "deleted"

  return (
    <Sheet open onOpenChange={(open) => (open ? undefined : onClose())}>
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>{member.fullName || member.staffId}</SheetTitle>
          <SheetDescription>
            {member.staffId} · {statusLabel}
          </SheetDescription>
        </SheetHeader>

        <div className="flex flex-col gap-6 px-4 pb-8">
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-sm">
            <dt className="text-zinc-400">Email</dt>
            <dd className="break-all text-zinc-800">{member.email || "—"}</dd>
            <dt className="text-zinc-400">Phone</dt>
            <dd className="text-zinc-800">{member.phone || "—"}</dd>
            <dt className="text-zinc-400">Office</dt>
            <dd className="text-zinc-800">{member.officeName || "—"}</dd>
          </dl>

          {editable && !manage.isSuperAdmin && manage.form ? (
            <EditDetails manage={manage} form={manage.form} />
          ) : null}

          {editable && manage.isSuperAdmin ? (
            <section className="flex flex-col gap-3">
              <h3 className="text-sm font-bold text-zinc-900">Move to another office</h3>
              <p className="text-xs leading-5 text-zinc-500">
                Superusers can transfer staff between offices. Their office admin edits
                everything else.
              </p>
              <FilterSelect
                aria-label="Office"
                value={manage.officeId}
                onChange={manage.setOfficeId}
                options={manage.offices.map((office) => ({ value: office.id, label: office.name }))}
                className="h-10 rounded-xl"
              />
              <Button
                type="button"
                disabled={manage.saving || !manage.officeId || manage.officeId === member.officeId}
                onClick={() => void manage.transfer()}
                className="h-10 rounded-xl bg-nysc text-white hover:bg-nysc/90"
              >
                <ArrowRightLeft data-icon="inline-start" className="size-4" />
                {manage.saving ? "Moving..." : "Move staff"}
              </Button>
            </section>
          ) : null}

          {actions.length > 0 ? (
            <section className="flex flex-col gap-3 border-t border-zinc-100 pt-5">
              <h3 className="text-sm font-bold text-zinc-900">Account</h3>
              <div className="flex flex-wrap gap-2">
                {actions.map((action) => (
                  <Button
                    key={action}
                    type="button"
                    variant="outline"
                    onClick={() => manage.setPending(action)}
                    className={cn(
                      "h-10 rounded-xl",
                      ACTION_COPY[action].danger
                        ? "border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700"
                        : "border-line",
                    )}
                  >
                    {ACTION_COPY[action].label}
                  </Button>
                ))}
              </div>
              {member.status === "active" ? (
                <p className="text-xs leading-5 text-zinc-500">
                  Reset device when someone changes phone, clears their browser data, or
                  can&apos;t sign in with &quot;Unauthorized device&quot;.
                </p>
              ) : null}
            </section>
          ) : (
            <p className="border-t border-zinc-100 pt-5 text-sm text-zinc-500">
              {member.status === "deleted"
                ? "This record was deleted. Nothing more can be changed."
                : "Reset device, ban, reactivate and delete are done by this staff member's office admin."}
            </p>
          )}
        </div>

        {manage.pending ? (
          <ConfirmDialog
            title={ACTION_COPY[manage.pending].title}
            message={ACTION_COPY[manage.pending].message}
            confirmLabel={ACTION_COPY[manage.pending].label}
            busyLabel={ACTION_COPY[manage.pending].busy}
            danger={ACTION_COPY[manage.pending].danger}
            busy={manage.running}
            onCancel={() => manage.setPending(null)}
            onConfirm={() => void manage.runPending()}
          />
        ) : null}
      </SheetContent>
    </Sheet>
  )
}

function EditDetails({
  manage,
  form,
}: {
  manage: ReturnType<typeof useStaffManage>
  form: StaffForm
}) {
  const errors = manage.fieldErrors
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        void manage.saveDetails()
      }}
      noValidate
    >
      <h3 className="text-sm font-bold text-zinc-900">Details</h3>
      <SmallField label="Surname" value={form.surname} error={errors.surname} onChange={(surname) => manage.patch({ surname })} />
      <SmallField label="First name" value={form.firstName} error={errors.firstName} onChange={(firstName) => manage.patch({ firstName })} />
      <SmallField label="Middle name" value={form.middleName} error={errors.middlename} onChange={(middleName) => manage.patch({ middleName })} />
      <SmallField label="Phone" value={form.phone} error={errors.phone} onChange={(phone) => manage.patch({ phone })} inputMode="tel" />
      <SmallField
        label="Grade level"
        value={form.gradeLevel}
        error={errors.gradeLevel}
        onChange={(gradeLevel) => manage.patch({ gradeLevel: gradeLevel.replace(/[^\d]/g, "") })}
        inputMode="numeric"
      />
      <div>
        <Label className="text-xs font-semibold text-zinc-600">Department</Label>
        <FilterSelect
          aria-label="Department"
          value={form.department || "none"}
          onChange={(value) => manage.patch({ department: value === "none" ? "" : value })}
          options={[
            { value: "none", label: "No department" },
            ...STAFF_DEPARTMENTS.map(([value, label]) => ({ value, label })),
          ]}
          className="mt-1.5 h-10 rounded-xl"
        />
        {errors.department ? <p className="mt-1 text-xs text-destructive">{errors.department}</p> : null}
      </div>
      <Button type="submit" disabled={manage.saving} className="mt-1 h-10 rounded-xl bg-nysc text-white hover:bg-nysc/90">
        <Save data-icon="inline-start" className="size-4" />
        {manage.saving ? "Saving..." : "Save details"}
      </Button>
    </form>
  )
}

function SmallField({
  label,
  value,
  error,
  onChange,
  inputMode,
}: {
  label: string
  value: string
  error?: string
  onChange: (value: string) => void
  inputMode?: "tel" | "numeric"
}) {
  const id = `staff-${label.toLowerCase().replaceAll(" ", "-")}`
  return (
    <div>
      <Label htmlFor={id} className="text-xs font-semibold text-zinc-600">
        {label}
      </Label>
      <Input
        id={id}
        value={value}
        inputMode={inputMode}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className="mt-1.5 h-10 rounded-xl"
      />
      {error ? <p className="mt-1 text-xs text-destructive">{error}</p> : null}
    </div>
  )
}
