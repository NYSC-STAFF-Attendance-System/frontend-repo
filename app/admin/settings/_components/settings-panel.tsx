"use client";

import Link from "next/link";
import { Building2, Clock, Crosshair, ExternalLink, Globe, MapPin, QrCode, RotateCcw, Save } from "lucide-react";

import { LoadingState } from "@/components/states";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RADIUS_LIMITS, useSettings } from "../_hooks/use-settings";

export function SettingsPanel() {
  const settings = useSettings();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <h1 className="text-[26px] leading-tight font-bold tracking-tight text-zinc-900 sm:text-[32px]">
            Settings
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-6 text-zinc-500">
            Where staff may sign in from, and when a sign-in counts as late.
          </p>
        </div>
        {!settings.isSuperAdmin && settings.office ? (
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="ghost"
              disabled={!settings.dirty || settings.saving}
              onClick={settings.reset}
              className="h-11 rounded-xl text-zinc-500 hover:text-zinc-800"
            >
              <RotateCcw data-icon="inline-start" className="size-4" />
              Undo changes
            </Button>
            <Button
              type="button"
              disabled={!settings.dirty || settings.saving}
              onClick={() => void settings.save()}
              className="h-11 rounded-xl bg-nysc px-4 text-white hover:bg-nysc/90"
            >
              <Save data-icon="inline-start" className="size-4" />
              {settings.saving ? "Saving..." : "Save changes"}
            </Button>
          </div>
        ) : null}
      </div>

      {settings.isSuperAdmin ? <SuperuserNote /> : <OfficeSettings settings={settings} />}

      <div className="grid gap-4 md:grid-cols-2">
        <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5">
          <SectionTitle icon={QrCode} title="Office QR code" />
          <p className="mt-3 text-sm text-zinc-500">
            Print the poster staff scan to sign in, or issue a new code if the old one leaked.
          </p>
          <Button
            render={<Link href="/admin/settings/office-qr" />}
            nativeButton={false}
            variant="outline"
            className="mt-4 h-11 w-full rounded-xl border-line"
          >
            <QrCode data-icon="inline-start" className="size-4" />
            Manage office QR code
          </Button>
        </section>

        <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5">
          <SectionTitle icon={Globe} title="Timezone" />
          <p className="mt-3 text-base font-semibold text-zinc-900">
            Africa/Lagos (WAT)
            <span className="ml-2 text-sm font-medium text-zinc-400">GMT +1</span>
          </p>
          <p className="mt-2 text-sm text-zinc-500">
            Every attendance day, time and lateness check uses this timezone.
          </p>
        </section>
      </div>
    </div>
  );
}

function SuperuserNote() {
  return (
    <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5">
      <SectionTitle icon={Building2} title="Office settings" />
      <p className="mt-3 max-w-2xl text-sm leading-6 text-zinc-500">
        Each office&apos;s location, sign-in radius and resumption time are set by that
        office&apos;s admin. You set them once when creating an office, and can open or
        close offices from the Offices page.
      </p>
      <Button
        render={<Link href="/admin/offices" />}
        nativeButton={false}
        className="mt-4 h-11 rounded-xl bg-nysc px-4 text-white hover:bg-nysc/90"
      >
        <Building2 data-icon="inline-start" className="size-4" />
        Go to Offices
      </Button>
    </section>
  );
}

function OfficeSettings({ settings }: { settings: ReturnType<typeof useSettings> }) {
  const { office, loadError, draft, errors, locating, accuracy, patch } = settings;

  if (loadError) {
    return (
      <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5 text-sm text-zinc-500">
        {loadError}
      </section>
    );
  }
  if (!office) {
    return (
      <section className="rounded-[20px] border border-zinc-200/80 bg-white p-10">
        <LoadingState label="Loading your office" />
      </section>
    );
  }

  const mapHref =
    draft.latitude && draft.longitude
      ? `https://www.google.com/maps?q=${encodeURIComponent(`${draft.latitude},${draft.longitude}`)}`
      : null;

  return (
    <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
      <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5">
        <SectionTitle
          icon={MapPin}
          title="Sign-in location"
          hint={`${office.name}${office.location ? ` · ${office.location}` : ""}`}
        />
        <p className="mt-3 text-sm leading-6 text-zinc-500">
          Staff can only sign in when their phone is within the radius of this point. The
          easiest way to set it is to stand in the office and use your current location.
        </p>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            disabled={locating}
            onClick={() => void settings.fillFromCurrentLocation()}
            className="h-10 rounded-xl border-line"
          >
            <Crosshair data-icon="inline-start" className="size-4" />
            {locating ? "Finding you..." : "Use my current location"}
          </Button>
          {mapHref ? (
            <Button
              render={<a href={mapHref} target="_blank" rel="noreferrer" />}
              nativeButton={false}
              variant="ghost"
              className="h-10 rounded-xl text-zinc-600"
            >
              <ExternalLink data-icon="inline-start" className="size-4" />
              Check on a map
            </Button>
          ) : null}
        </div>
        {accuracy !== null ? (
          <p className="mt-2 text-xs text-zinc-500">
            Accurate to about {Math.round(accuracy)} m.
            {accuracy > 50 ? " That is rough - try again near a window or outside before saving." : ""}
          </p>
        ) : null}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <TextField
            label="Latitude"
            value={draft.latitude}
            onChange={(value) => patch({ latitude: value })}
            error={errors.latitude}
            hint="Between 4 and 14, e.g. 9.057900"
          />
          <TextField
            label="Longitude"
            value={draft.longitude}
            onChange={(value) => patch({ longitude: value })}
            error={errors.longitude}
            hint="Between 2 and 15, e.g. 7.495100"
          />
        </div>

        <div className="mt-6">
          <div className="flex items-center justify-between gap-3">
            <Label htmlFor="radius" className="text-sm font-semibold text-zinc-800">
              Sign-in radius
            </Label>
            <span className="text-sm font-semibold text-nysc">{draft.radius || "—"} m</span>
          </div>
          <input
            type="range"
            min={RADIUS_LIMITS.min}
            max={500}
            step={5}
            value={Math.min(Number(draft.radius) || RADIUS_LIMITS.min, 500)}
            onChange={(event) => patch({ radius: event.target.value })}
            className="mt-3 w-full accent-nysc"
            aria-label="Sign-in radius slider"
          />
          <div className="mt-3 flex items-center gap-2">
            <Input
              id="radius"
              inputMode="numeric"
              value={draft.radius}
              onChange={(event) => patch({ radius: event.target.value.replace(/[^\d]/g, "") })}
              className="h-10 w-28 rounded-xl"
              aria-invalid={Boolean(errors.radius)}
            />
            <span className="text-sm text-zinc-500">metres</span>
          </div>
          <p className={errors.radius ? "mt-2 text-xs text-destructive" : "mt-2 text-xs text-zinc-400"}>
            {errors.radius ??
              "Most offices work well between 50 and 150 m. Too small and staff indoors get refused; too large and people can sign in from outside."}
          </p>
        </div>
      </section>

      <section className="rounded-[20px] border border-zinc-200/80 bg-white p-5">
        <SectionTitle icon={Clock} title="Resumption time" />
        <p className="mt-3 text-sm leading-6 text-zinc-500">
          Sign-ins after this time are marked late on the dashboard, in reports and in each
          staff member&apos;s history.
        </p>
        <Input
          type="time"
          value={draft.resumption}
          onChange={(event) => patch({ resumption: event.target.value })}
          aria-label="Resumption time"
          aria-invalid={Boolean(errors.resumption)}
          className="mt-4 h-12 rounded-xl text-lg font-semibold"
        />
        <p className={errors.resumption ? "mt-2 text-xs text-destructive" : "mt-2 text-xs text-zinc-400"}>
          {errors.resumption ?? (draft.resumption ? "Africa/Lagos time." : "Not set - nobody is marked late.")}
        </p>
      </section>
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  error,
  hint,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  hint: string;
}) {
  const id = label.toLowerCase();
  return (
    <div>
      <Label htmlFor={id} className="text-sm font-semibold text-zinc-800">
        {label}
      </Label>
      <Input
        id={id}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        aria-invalid={Boolean(error)}
        className="mt-2 h-10 rounded-xl"
      />
      <p className={error ? "mt-1.5 text-xs text-destructive" : "mt-1.5 text-xs text-zinc-400"}>
        {error ?? hint}
      </p>
    </div>
  );
}

function SectionTitle({
  icon: Icon,
  title,
  hint,
}: {
  icon: typeof MapPin;
  title: string;
  hint?: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-nysc-muted text-nysc">
        <Icon className="size-4" />
      </span>
      <div>
        <h2 className="text-lg font-bold text-zinc-900">{title}</h2>
        {hint ? <p className="mt-0.5 text-sm text-zinc-400">{hint}</p> : null}
      </div>
    </div>
  );
}
