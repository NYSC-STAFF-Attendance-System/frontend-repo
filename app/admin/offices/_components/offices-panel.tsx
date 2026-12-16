"use client"

import { Crosshair, Plus } from "lucide-react"

import { ConfirmDialog } from "@/app/admin/_components/confirm-dialog"
import { FilterSelect } from "@/app/admin/_components/filter-select"
import { LoadingState } from "@/components/states"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { NIGERIAN_STATES } from "@/lib/admin/states"
import { cn } from "@/lib/utils"
import { useOffices, type OfficeDraft } from "../_hooks/use-offices"

export function OfficesPanel() {
  const offices = useOffices()

  if (!offices.isSuperAdmin) {
    return (
      <p className="rounded-2xl border border-zinc-200/80 bg-white p-6 text-sm text-zinc-500">
        Only superusers manage offices. Your own office&apos;s location and times are on the
        Settings page.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-zinc-900 sm:text-[32px]">
            Offices
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
            Every office staff can sign in at. A closed office refuses all scans.
          </p>
        </div>
        <Button
          type="button"
          onClick={offices.openCreate}
          className="h-11 rounded-xl bg-nysc px-4 text-white hover:bg-nysc/90"
        >
          <Plus data-icon="inline-start" className="size-4" />
          New office
        </Button>
      </div>

      <section className="overflow-hidden rounded-[20px] border border-zinc-200/80 bg-white">
        <div className="overflow-x-auto">
          <table className="w-full min-w-180 text-left text-sm">
            <thead>
              <tr className="border-b border-zinc-100 text-[11px] font-semibold tracking-[0.08em] text-zinc-400 uppercase">
                <th className="px-5 py-3">Office</th>
                <th className="px-5 py-3">Centre</th>
                <th className="px-5 py-3">Radius</th>
                <th className="px-5 py-3">Resumption</th>
                <th className="px-5 py-3">Status</th>
                <th className="px-5 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {offices.loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10">
                    <LoadingState label="Loading offices" />
                  </td>
                </tr>
              ) : offices.offices.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-zinc-400">
                    {offices.loadError ?? "No offices yet. Create the first one."}
                  </td>
                </tr>
              ) : (
                offices.offices.map((office) => (
                  <tr key={office.id} className="border-b border-zinc-100 last:border-b-0">
                    <td className="px-5 py-3">
                      <p className="font-semibold text-zinc-800">{office.name}</p>
                      <p className="text-xs text-zinc-400">{office.location || "—"}</p>
                    </td>
                    <td className="px-5 py-3">
                      <a
                        href={`https://www.google.com/maps?q=${encodeURIComponent(`${office.latitude},${office.longitude}`)}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-xs text-nysc underline-offset-4 hover:underline"
                      >
                        {office.latitude}, {office.longitude}
                      </a>
                    </td>
                    <td className="px-5 py-3 text-zinc-600">{office.radiusMeters} m</td>
                    <td className="px-5 py-3 text-zinc-600">{office.resumptionTime ?? "Not set"}</td>
                    <td className="px-5 py-3">
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-1 text-xs font-medium",
                          office.isActive ? "bg-emerald-50 text-nysc" : "bg-zinc-100 text-zinc-500",
                        )}
                      >
                        {office.isActive ? "Open" : "Closed"}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => offices.openEdit(office)}
                        className="mr-2 rounded-lg border-zinc-200"
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => offices.setToggling(office)}
                        className={cn(
                          "rounded-lg",
                          office.isActive ? "border-red-200 text-red-600 hover:bg-red-50" : "border-zinc-200",
                        )}
                      >
                        {office.isActive ? "Close" : "Reopen"}
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {offices.creating ? <CreateOfficeSheet offices={offices} /> : null}
      {offices.editing ? <EditOfficeSheet offices={offices} /> : null}

      {offices.toggling ? (
        <ConfirmDialog
          title={offices.toggling.isActive ? `Close ${offices.toggling.name}?` : `Reopen ${offices.toggling.name}?`}
          message={
            offices.toggling.isActive
              ? "Staff at this office will not be able to sign in or out until it is reopened."
              : "Staff at this office will be able to sign in and out again."
          }
          confirmLabel={offices.toggling.isActive ? "Close office" : "Reopen office"}
          busyLabel="Saving..."
          danger={offices.toggling.isActive}
          busy={offices.busy}
          onCancel={() => offices.setToggling(null)}
          onConfirm={() => void offices.confirmToggle()}
        />
      ) : null}
    </div>
  )
}

function EditOfficeSheet({ offices }: { offices: ReturnType<typeof useOffices> }) {
  const office = offices.editing
  if (!office) return null
  return (
    <Sheet open onOpenChange={(open) => (open ? undefined : offices.setEditing(null))}>
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Edit office</SheetTitle>
          <SheetDescription>
            Rename the office or correct its state. Its location, radius and resumption time
            are set by the office&apos;s admin in Settings.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={(event) => void offices.saveEdit(event)} noValidate className="flex flex-col gap-4 px-4 pb-8">
          <div>
            <Label htmlFor="edit-office-name" className="text-xs font-semibold text-zinc-600">
              Office name
            </Label>
            <Input
              id="edit-office-name"
              value={offices.editName}
              onChange={(event) => offices.setEditName(event.target.value)}
              aria-invalid={Boolean(offices.editError)}
              className="mt-1.5 h-10 rounded-xl"
            />
            {offices.editError ? <p className="mt-1 text-xs text-destructive">{offices.editError}</p> : null}
          </div>
          <div>
            <Label className="text-xs font-semibold text-zinc-600">State</Label>
            <FilterSelect
              aria-label="State"
              value={offices.editState || "none"}
              onChange={(value) => offices.setEditState(value === "none" ? "" : value)}
              options={[
                { value: "none", label: "Choose a state" },
                ...NIGERIAN_STATES.map((state) => ({ value: state, label: state })),
              ]}
              className="mt-1.5 h-10 rounded-xl"
            />
          </div>
          <Button type="submit" disabled={offices.busy} className="mt-2 h-11 rounded-xl bg-nysc text-white hover:bg-nysc/90">
            {offices.busy ? "Saving..." : "Save changes"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function CreateOfficeSheet({ offices }: { offices: ReturnType<typeof useOffices> }) {
  const { draft, errors, patch } = offices
  return (
    <Sheet open onOpenChange={(open) => (open ? undefined : offices.setCreating(false))}>
      <SheetContent side="right" className="overflow-y-auto">
        <SheetHeader>
          <SheetTitle>New office</SheetTitle>
          <SheetDescription>
            After this, the office&apos;s admin can fine-tune its location and times from Settings.
          </SheetDescription>
        </SheetHeader>
        <form onSubmit={(event) => void offices.create(event)} noValidate className="flex flex-col gap-4 px-4 pb-8">
          <DraftField label="Office name" field="name" draft={draft} errors={errors} patch={patch} />
          <div>
            <Label className="text-xs font-semibold text-zinc-600">State</Label>
            <FilterSelect
              aria-label="State"
              value={draft.location || "none"}
              onChange={(value) => patch({ location: value === "none" ? "" : value })}
              options={[
                { value: "none", label: "Choose a state" },
                ...NIGERIAN_STATES.map((state) => ({ value: state, label: state })),
              ]}
              className="mt-1.5 h-10 rounded-xl"
            />
            {errors.location ? <p className="mt-1 text-xs text-destructive">{errors.location}</p> : null}
          </div>
          <Button
            type="button"
            variant="outline"
            disabled={offices.locating}
            onClick={() => void offices.fillFromCurrentLocation()}
            className="h-10 rounded-xl border-line"
          >
            <Crosshair data-icon="inline-start" className="size-4" />
            {offices.locating ? "Finding you..." : "Use my current location"}
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <DraftField label="Latitude" field="latitude" draft={draft} errors={errors} patch={patch} inputMode="decimal" />
            <DraftField label="Longitude" field="longitude" draft={draft} errors={errors} patch={patch} inputMode="decimal" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <DraftField label="Radius (m)" field="radius" draft={draft} errors={errors} patch={patch} inputMode="numeric" />
            <div>
              <Label htmlFor="office-resumption" className="text-xs font-semibold text-zinc-600">
                Resumption time
              </Label>
              <Input
                id="office-resumption"
                type="time"
                value={draft.resumption}
                onChange={(event) => patch({ resumption: event.target.value })}
                className="mt-1.5 h-10 rounded-xl"
              />
            </div>
          </div>
          <Button type="submit" disabled={offices.saving} className="mt-2 h-11 rounded-xl bg-nysc text-white hover:bg-nysc/90">
            {offices.saving ? "Creating..." : "Create office"}
          </Button>
        </form>
      </SheetContent>
    </Sheet>
  )
}

function DraftField({
  label,
  field,
  draft,
  errors,
  patch,
  inputMode,
}: {
  label: string
  field: keyof OfficeDraft
  draft: OfficeDraft
  errors: Partial<Record<keyof OfficeDraft, string>>
  patch: (next: Partial<OfficeDraft>) => void
  inputMode?: "decimal" | "numeric"
}) {
  const id = `office-${field}`
  return (
    <div>
      <Label htmlFor={id} className="text-xs font-semibold text-zinc-600">
        {label}
      </Label>
      <Input
        id={id}
        value={draft[field]}
        inputMode={inputMode}
        onChange={(event) => patch({ [field]: event.target.value })}
        aria-invalid={Boolean(errors[field])}
        className="mt-1.5 h-10 rounded-xl"
      />
      {errors[field] ? <p className="mt-1 text-xs text-destructive">{errors[field]}</p> : null}
    </div>
  )
}
