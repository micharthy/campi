"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  Globe,
  Loader2,
  Lock,
  Mail,
  Save,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
} from "lucide-react";
import type { EventCohostDTO, HostEventDetailDTO } from "@/lib/api-types";
import type { EventSettings } from "@/lib/settings";

interface SettingsTabProps {
  event: HostEventDetailDTO;
  onEventChange: (event: HostEventDetailDTO) => void;
}

const ACCENT_PRESETS = [
  { name: "Cobalt", hex: "#2563EB" },
  { name: "Terracotta", hex: "#D94E28" },
  { name: "Forest", hex: "#1E5631" },
  { name: "Ink", hex: "#18181B" },
  { name: "Plum", hex: "#9333EA" },
  { name: "Teal", hex: "#0F766E" },
] as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function SettingsTab({ event, onEventChange }: SettingsTabProps) {
  const router = useRouter();
  const isPro = event.hostIsPro;

  // Event basics
  const [title, setTitle] = useState(event.title);
  const [slug, setSlug] = useState(event.slug);
  const [eventDate, setEventDate] = useState(event.eventDate);
  const [location, setLocation] = useState(event.location);
  const [description, setDescription] = useState(event.description);

  // EventSettings
  const [settings, setSettings] = useState<EventSettings>(event.settings);
  const [tagsText, setTagsText] = useState(
    event.settings.availableTags.join(", ")
  );
  const [accentHexInput, setAccentHexInput] = useState(
    event.settings.brandAccentColor
  );
  const [logoPreviewError, setLogoPreviewError] = useState(false);

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Co-hosts
  const [cohostEmail, setCohostEmail] = useState("");
  const [invitingCohost, setInvitingCohost] = useState(false);
  const [removingCohostId, setRemovingCohostId] = useState<string | null>(null);
  const [cohostError, setCohostError] = useState<string | null>(null);
  const [cohostSuccess, setCohostSuccess] = useState<string | null>(null);
  const [cohostDevPreviewUrl, setCohostDevPreviewUrl] = useState<string | null>(
    null
  );

  // Danger zone
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleInviteCohost() {
    const trimmed = cohostEmail.trim();
    if (!trimmed) return;
    setInvitingCohost(true);
    setCohostError(null);
    setCohostSuccess(null);
    setCohostDevPreviewUrl(null);

    try {
      const res = await fetch(`/api/events/${event.id}/cohosts`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmed }),
      });
      const data = (await res.json()) as {
        cohosts?: EventCohostDTO[];
        devPreviewUrl?: string;
        message?: string;
        error?: string;
      };
      if (!res.ok) {
        setCohostError(data.error || "Could not send co-host invite.");
        return;
      }
      if (data.cohosts) {
        onEventChange({ ...event, cohosts: data.cohosts });
      }
      setCohostEmail("");
      setCohostSuccess(data.message || `Invite sent to ${trimmed}.`);
      setCohostDevPreviewUrl(data.devPreviewUrl ?? null);
    } catch {
      setCohostError("Network error while inviting co-host.");
    } finally {
      setInvitingCohost(false);
    }
  }

  async function handleRemoveCohost(cohostId: string) {
    setRemovingCohostId(cohostId);
    setCohostError(null);
    setCohostSuccess(null);
    setCohostDevPreviewUrl(null);

    try {
      const res = await fetch(`/api/events/${event.id}/cohosts`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: cohostId }),
      });
      const data = (await res.json()) as {
        cohosts?: EventCohostDTO[];
        error?: string;
      };
      if (!res.ok) {
        setCohostError(data.error || "Could not remove co-host.");
        return;
      }
      if (data.cohosts) {
        onEventChange({ ...event, cohosts: data.cohosts });
      }
    } catch {
      setCohostError("Network error while removing co-host.");
    } finally {
      setRemovingCohostId(null);
    }
  }

  function selectAccentColor(hex: string) {
    if (!isPro) return;
    const normalized = hex.toUpperCase();
    setAccentHexInput(normalized);
    if (HEX_COLOR_RE.test(normalized)) {
      setSettings((prev) => ({ ...prev, brandAccentColor: normalized }));
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    const trimmedHex = accentHexInput.trim();
    if (!HEX_COLOR_RE.test(trimmedHex)) {
      setError("Accent color must be a valid 6-digit hex code (e.g. #2563EB).");
      setSaving(false);
      return;
    }

    try {
      const availableTags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const trimmedLogo = settings.brandLogoUrl?.trim() ?? "";

      const nextSettings: EventSettings = {
        ...settings,
        availableTags,
        joinCode: settings.joinCode?.trim() ? settings.joinCode.trim() : null,
        brandAccentColor: trimmedHex,
        brandLogoUrl: trimmedLogo ? trimmedLogo : null,
      };

      const res = await fetch(`/api/events/${event.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          slug: slug.trim(),
          eventDate: eventDate.trim(),
          location: location.trim(),
          description: description.trim(),
          settings: nextSettings,
        }),
      });

      const data = (await res.json()) as {
        event?: HostEventDetailDTO;
        error?: string;
      };
      if (!res.ok || !data.event) {
        setError(data.error || "Could not save settings.");
        return;
      }

      onEventChange(data.event);
      setSettings(data.event.settings);
      setAccentHexInput(data.event.settings.brandAccentColor);
      setTagsText(data.event.settings.availableTags.join(", "));
      setSaved(true);
      window.setTimeout(() => setSaved(false), 2500);
    } catch {
      setError("Network error while saving settings.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not delete Barcamp.");
        return;
      }
      router.push("/dashboard");
      router.refresh();
    } catch {
      setError("Network error while deleting Barcamp.");
    } finally {
      setDeleting(false);
    }
  }

  const inputClassName =
    "mt-1 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15";

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-800">
          <Check className="h-4 w-4" />
          Event settings saved.
        </div>
      )}

      {/* Event Basics */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">Event Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Event Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className={inputClassName}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Public URL Slug
            </label>
            <div className="mt-1 flex items-center rounded-lg border border-zinc-200 bg-zinc-50 px-3 focus-within:border-blue-600 focus-within:bg-white focus-within:ring-2 focus-within:ring-blue-600/15">
              <span className="font-mono text-xs text-zinc-400">/e/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full bg-transparent py-2 pl-1 font-mono text-sm text-zinc-950 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Event Date
            </label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className={`${inputClassName} font-mono`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Location / Venue
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Venue address or online link"
              className={inputClassName}
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-zinc-700">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClassName}
            />
          </div>
        </div>
      </section>

      {/* Event Format */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">Event Format</h2>
        <p className="mt-1 text-xs text-zinc-500">
          Choose whether sessions happen in physical rooms, online meeting
          rooms, or both.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(
            [
              {
                value: "in_person",
                title: "In-Person",
                desc: "Physical venue with session rooms.",
              },
              {
                value: "virtual",
                title: "Virtual",
                desc: "Online meeting rooms (Zoom, Meet, Jitsi, Teams) with Join links on the schedule.",
              },
              {
                value: "hybrid",
                title: "Hybrid",
                desc: "Physical rooms paired with optional online meeting links.",
              },
            ] as const
          ).map((opt) => {
            const active = settings.eventFormat === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, eventFormat: opt.value }))
                }
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20"
                    : "border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-950">
                    {opt.title}
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Event Visibility */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">
          Event Visibility
        </h2>
        <p className="mt-1 text-xs text-zinc-500">
          Control who can see your event page and whether it can appear in the
          upcoming Barcamps directory on campi.fyi.
        </p>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {(
            [
              {
                value: "draft",
                title: "Draft",
                desc: "Host-only while you configure rooms and slots. Visitors see a coming-soon screen.",
              },
              {
                value: "unlisted",
                title: "Unlisted",
                desc: "Anyone with the QR code or link can join. Hidden from search engines and the homepage.",
              },
              {
                value: "public",
                title: "Public",
                desc: "Accessible via link and eligible for the Upcoming Barcamps directory on campi.fyi.",
              },
            ] as const
          ).map((opt) => {
            const active = settings.visibility === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() =>
                  setSettings((prev) => ({ ...prev, visibility: opt.value }))
                }
                className={`rounded-xl border p-3.5 text-left transition ${
                  active
                    ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600/20"
                    : "border-zinc-200 bg-zinc-50/50 hover:border-zinc-300 hover:bg-white"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-zinc-950">
                    {opt.title}
                  </span>
                  {active && (
                    <span className="h-2 w-2 rounded-full bg-blue-600" />
                  )}
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-zinc-600">
                  {opt.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* Branding & White-Label */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-950">
              Branding &amp; White-Label
            </h2>
            {isPro ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                <Check className="h-3 w-3" />
                Pro active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-inset ring-blue-200">
                <Sparkles className="h-3 w-3" />
                PRO
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            Applies to public page &amp; projector
          </span>
        </div>

        {!isPro && (
          <div className="mt-4 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-2.5">
              <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
              <p className="text-xs leading-relaxed text-zinc-700">
                Custom branding, white-labeling, and custom domains are
                available on Campi Pro. Contact us to unlock Pro for your
                account.
              </p>
            </div>
            <a
              href="mailto:contact@campi.fyi?subject=Campi%20Pro%20Inquiry"
              className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
            >
              Request Pro access &rarr;
            </a>
          </div>
        )}

        <div className={`mt-4 space-y-5 ${!isPro ? "opacity-60" : ""}`}>
          {/* Accent Color */}
          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Accent Color
            </label>
            <div className="mt-2 flex flex-wrap items-center gap-2.5">
              {ACCENT_PRESETS.map((preset) => {
                const isSelected =
                  settings.brandAccentColor.toLowerCase() ===
                  preset.hex.toLowerCase();
                return (
                  <button
                    key={preset.hex}
                    type="button"
                    disabled={!isPro}
                    onClick={() => selectAccentColor(preset.hex)}
                    title={`${preset.name} (${preset.hex})`}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition disabled:cursor-not-allowed ${
                      isSelected
                        ? "border-zinc-950 bg-zinc-50 text-zinc-950"
                        : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                    }`}
                  >
                    <span
                      className="h-3.5 w-3.5 rounded-full border border-black/10"
                      style={{ backgroundColor: preset.hex }}
                    />
                    {preset.name}
                  </button>
                );
              })}

              <div className="flex items-center gap-2 rounded-lg border border-zinc-200 bg-zinc-50 px-2 py-1">
                <input
                  type="color"
                  disabled={!isPro}
                  aria-label="Pick custom accent color"
                  value={
                    HEX_COLOR_RE.test(settings.brandAccentColor)
                      ? settings.brandAccentColor
                      : "#2563EB"
                  }
                  onChange={(e) => selectAccentColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0 disabled:cursor-not-allowed"
                />
                <input
                  type="text"
                  disabled={!isPro}
                  aria-label="Accent color hex code"
                  maxLength={7}
                  value={accentHexInput}
                  onChange={(e) => {
                    const next = e.target.value;
                    setAccentHexInput(next);
                    if (HEX_COLOR_RE.test(next.trim())) {
                      setSettings((prev) => ({
                        ...prev,
                        brandAccentColor: next.trim(),
                      }));
                    }
                  }}
                  placeholder="#2563EB"
                  className="w-20 bg-transparent font-mono text-xs uppercase text-zinc-950 focus:outline-none disabled:cursor-not-allowed"
                />
              </div>
            </div>
          </div>

          {/* Event Logo URL */}
          <div>
            <label
              htmlFor="brand-logo-url"
              className="block text-xs font-semibold text-zinc-700"
            >
              Event Logo URL{" "}
              <span className="font-normal text-zinc-400">(optional)</span>
            </label>
            <input
              id="brand-logo-url"
              type="url"
              disabled={!isPro}
              value={settings.brandLogoUrl ?? ""}
              onChange={(e) => {
                setLogoPreviewError(false);
                setSettings({
                  ...settings,
                  brandLogoUrl: e.target.value ? e.target.value : null,
                });
              }}
              placeholder="https://example.org/logo.svg"
              className={`${inputClassName} disabled:cursor-not-allowed disabled:bg-zinc-50`}
            />

            {settings.brandLogoUrl?.trim() && (
              <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5">
                {logoPreviewError ? (
                  <p className="text-xs text-zinc-500">
                    Could not load image preview from this URL.
                  </p>
                ) : (
                  <>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={settings.brandLogoUrl.trim()}
                      alt="Event logo preview"
                      onError={() => setLogoPreviewError(true)}
                      className="max-h-9 max-w-[160px] object-contain"
                    />
                    <span className="font-mono text-[11px] text-zinc-500">
                      Logo preview
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Hide Campi Branding */}
          <label
            className={`flex items-start gap-3 ${!isPro ? "cursor-not-allowed" : ""}`}
          >
            <input
              type="checkbox"
              disabled={!isPro}
              checked={settings.hideCampiBranding}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  hideCampiBranding: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-zinc-300 accent-blue-600 disabled:cursor-not-allowed"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-950">
                Hide Campi branding
              </span>
              <span className="block text-xs text-zinc-500">
                Hide Campi logo and footer attribution on the public attendee
                page and projector display.
              </span>
            </span>
          </label>
        </div>

        {/* Custom Domain */}
        <div className="mt-5 border-t border-zinc-100 pt-5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="custom-domain-preview"
              className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700"
            >
              <Globe className="h-3.5 w-3.5 text-zinc-400" />
              Custom Domain
            </label>
            <span className="inline-flex items-center rounded-full bg-blue-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-inset ring-blue-200">
              PRO
            </span>
          </div>
          <div className="mt-1.5 flex flex-col gap-2 sm:flex-row sm:items-center">
            <input
              id="custom-domain-preview"
              type="text"
              disabled
              value=""
              placeholder="schedule.yourdomain.com"
              className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 font-mono text-sm text-zinc-500 placeholder:text-zinc-400 disabled:cursor-not-allowed"
            />
            <a
              href="mailto:contact@campi.fyi?subject=Campi%20Custom%20Domain%20Setup"
              className="inline-flex shrink-0 items-center justify-center gap-1 rounded-lg border border-zinc-200 bg-white px-3 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-950"
            >
              contact@campi.fyi
              <ArrowUpRight className="h-3.5 w-3.5 text-zinc-400" />
            </a>
          </div>
          <p className="mt-1.5 text-xs text-zinc-500">
            Point your own domain to your Barcamp &mdash; email{" "}
            <a
              href="mailto:contact@campi.fyi?subject=Campi%20Custom%20Domain%20Setup"
              className="font-medium text-blue-600 hover:underline"
            >
              contact@campi.fyi
            </a>{" "}
            to set up.
          </p>
        </div>
      </section>

      {/* Co-Hosts */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-950">Co-Hosts</h2>
            {isPro ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold text-emerald-700 ring-1 ring-inset ring-emerald-200">
                <Check className="h-3 w-3" />
                Pro active
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-semibold uppercase tracking-wide text-blue-700 ring-1 ring-inset ring-blue-200">
                <Sparkles className="h-3 w-3" />
                PRO
              </span>
            )}
          </div>
          <span className="font-mono text-[11px] text-zinc-500">
            {event.cohosts.length}{" "}
            {event.cohosts.length === 1 ? "co-host" : "co-hosts"}
          </span>
        </div>

        {event.role === "cohost" ? (
          <div className="mt-4 space-y-4">
            <p className="rounded-lg border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-xs text-zinc-600">
              You are a co-host on this event. Only the event owner can
              invite/remove co-hosts or delete the event.
            </p>
            {event.cohosts.length > 0 ? (
              <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {event.cohosts.map((cohost) => (
                  <li
                    key={cohost.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span className="flex items-center gap-2 font-mono text-xs text-zinc-800">
                      <Users className="h-3.5 w-3.5 text-zinc-400" />
                      {cohost.email}
                    </span>
                    <span className="rounded-md bg-zinc-100 px-2 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-inset ring-zinc-200">
                      Co-host
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-500">No co-hosts listed.</p>
            )}
          </div>
        ) : !isPro ? (
          <>
            <div className="mt-4 flex flex-col gap-3 rounded-lg border border-blue-200 bg-blue-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
                <p className="text-xs leading-relaxed text-zinc-700">
                  Invite co-organizers to moderate topics, run voting timers,
                  and edit the schedule with you on Campi Pro.
                </p>
              </div>
              <a
                href="mailto:contact@campi.fyi?subject=Campi%20Pro%20Inquiry"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-blue-700"
              >
                Request Pro access &rarr;
              </a>
            </div>

            <div className="mt-4 opacity-60">
              <label
                htmlFor="cohost-email-disabled"
                className="block text-xs font-semibold text-zinc-700"
              >
                Invite Co-Host by Email
              </label>
              <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                <input
                  id="cohost-email-disabled"
                  type="email"
                  disabled
                  value=""
                  placeholder="cohost@organization.org"
                  className="w-full rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-2 text-sm text-zinc-500 placeholder:text-zinc-400 disabled:cursor-not-allowed"
                />
                <button
                  type="button"
                  disabled
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white disabled:cursor-not-allowed"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Send Invite
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="mt-4 space-y-4">
            <div>
              <label
                htmlFor="cohost-email"
                className="block text-xs font-semibold text-zinc-700"
              >
                Invite Co-Host by Email
              </label>
              <p className="mt-0.5 text-xs text-zinc-500">
                Co-hosts can moderate topics, manage voting timers, edit the
                schedule, and update event settings.
              </p>
              <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                <input
                  id="cohost-email"
                  type="email"
                  value={cohostEmail}
                  onChange={(e) => setCohostEmail(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void handleInviteCohost();
                    }
                  }}
                  placeholder="cohost@organization.org"
                  className="w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <button
                  type="button"
                  disabled={invitingCohost || !cohostEmail.trim()}
                  onClick={() => void handleInviteCohost()}
                  className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
                >
                  {invitingCohost ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <UserPlus className="h-3.5 w-3.5" />
                  )}
                  Send Invite
                </button>
              </div>
            </div>

            {cohostError && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {cohostError}
              </div>
            )}

            {cohostSuccess && (
              <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
                <div className="flex items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0" />
                  <span>{cohostSuccess}</span>
                </div>
                {cohostDevPreviewUrl && (
                  <p className="mt-1.5 break-all font-mono text-[11px] text-emerald-900">
                    Dev invite link:{" "}
                    <a
                      href={cohostDevPreviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-blue-700"
                    >
                      {cohostDevPreviewUrl}
                    </a>
                  </p>
                )}
              </div>
            )}

            {event.cohosts.length > 0 ? (
              <ul className="divide-y divide-zinc-100 rounded-lg border border-zinc-200">
                {event.cohosts.map((cohost) => (
                  <li
                    key={cohost.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span className="flex items-center gap-2 font-mono text-xs text-zinc-800">
                      <Mail className="h-3.5 w-3.5 text-zinc-400" />
                      {cohost.email}
                    </span>
                    <button
                      type="button"
                      disabled={removingCohostId === cohost.id}
                      onClick={() => void handleRemoveCohost(cohost.id)}
                      className="inline-flex items-center gap-1 rounded-md border border-zinc-200 bg-white px-2.5 py-1 text-xs font-medium text-zinc-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-60"
                    >
                      {removingCohostId === cohost.id && (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      )}
                      Remove
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-zinc-500">
                No co-hosts added yet. Enter an email above to invite a
                co-organizer.
              </p>
            )}
          </div>
        )}
      </section>

      {/* Submissions Settings */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">
          Topic Submissions &amp; Moderation
        </h2>
        <div className="mt-4 space-y-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={settings.allowAttendeeSubmissions}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  allowAttendeeSubmissions: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-zinc-300 accent-blue-600"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-950">
                Allow attendee topic submissions
              </span>
              <span className="block text-xs text-zinc-500">
                Disable if you only want host-curated topics on the ballot.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={settings.requireTopicApproval}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  requireTopicApproval: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-zinc-300 accent-blue-600"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-950">
                Require host approval before topics go public
              </span>
              <span className="block text-xs text-zinc-500">
                New proposals land in the Pending Moderation queue until you
                approve them.
              </span>
            </span>
          </label>

          <div className="grid gap-4 pt-1 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Max Topics per Attendee{" "}
                <span className="font-normal text-zinc-400">
                  (leave blank for unlimited)
                </span>
              </label>
              <input
                type="number"
                min={1}
                max={20}
                value={settings.maxTopicsPerAttendee ?? ""}
                onChange={(e) => {
                  const val = e.target.value.trim();
                  setSettings({
                    ...settings,
                    maxTopicsPerAttendee: val
                      ? Math.max(1, Math.min(20, Number(val) || 1))
                      : null,
                  });
                }}
                placeholder="Unlimited"
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Available Topic Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Talk, Workshop, Discussion, Lightning"
                className={inputClassName}
              />
            </div>
          </div>
        </div>
      </section>

      {/* Voting Settings */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">Voting Rules</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              When is voting available?
            </label>
            <select
              value={settings.votingAvailability}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  votingAvailability: e.target
                    .value as EventSettings["votingAvailability"],
                })
              }
              className={inputClassName}
            >
              <option value="after_submissions">
                After submissions close (classic Barcamp)
              </option>
              <option value="always_open">
                Always open alongside submissions
              </option>
              <option value="manual">Manual host control only</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Default Voting Timer (minutes)
            </label>
            <input
              type="number"
              min={1}
              max={1440}
              value={settings.defaultVotingDurationMinutes}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  defaultVotingDurationMinutes: Math.max(
                    1,
                    Number(e.target.value) || 20
                  ),
                })
              }
              className={`${inputClassName} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Vote Limit Mode
            </label>
            <select
              value={settings.voteLimitMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  voteLimitMode: e.target
                    .value as EventSettings["voteLimitMode"],
                })
              }
              className={inputClassName}
            >
              <option value="unlimited">
                Unlimited (vote for every session you&apos;d attend)
              </option>
              <option value="fixed">Fixed max votes per attendee</option>
            </select>
          </div>

          {settings.voteLimitMode === "fixed" && (
            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Max Votes per Attendee
              </label>
              <input
                type="number"
                min={1}
                max={50}
                value={settings.maxVotesPerVoter}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maxVotesPerVoter: Math.max(
                      1,
                      Math.min(50, Number(e.target.value) || 5)
                    ),
                  })
                }
                className={`${inputClassName} font-mono tabular-nums`}
              />
            </div>
          )}
        </div>

        <div className="mt-4 space-y-4">
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={settings.showVoteCountsDuringVoting}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  showVoteCountsDuringVoting: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-zinc-300 accent-blue-600"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-950">
                Show live vote counts to attendees during voting
              </span>
              <span className="block text-xs text-zinc-500">
                Keep unchecked to prevent bandwagon bias while voting is open.
              </span>
            </span>
          </label>

          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={settings.allowSessionFeedback}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  allowSessionFeedback: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-zinc-300 accent-blue-600"
            />
            <span>
              <span className="block text-sm font-semibold text-zinc-950">
                Attendee Session Feedback
              </span>
              <span className="block text-xs text-zinc-500">
                Allow attendees to rate sessions and send private feedback to
                hosts once the schedule is published.
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* Attendee Identity & Access */}
      <section className="rounded-xl border border-zinc-200 bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-zinc-950">
          Attendee Identity &amp; Access
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Voter Authentication
            </label>
            <select
              value={settings.voterAuthMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  voterAuthMode: e.target
                    .value as EventSettings["voterAuthMode"],
                })
              }
              className={inputClassName}
            >
              <option value="anonymous">
                Anonymous (zero-signup cookie, fastest for live rooms)
              </option>
              <option value="email_magic_link">
                Email Magic Link (verified attendees only)
              </option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-700">
              Optional Venue Join Code
            </label>
            <input
              type="text"
              maxLength={16}
              value={settings.joinCode ?? ""}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  joinCode: e.target.value || null,
                })
              }
              placeholder="Leave blank for open access"
              className={`${inputClassName} font-mono`}
            />
          </div>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-6 py-2.5 text-sm font-medium text-white transition hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Save Settings
        </button>
      </div>

      {/* Danger Zone */}
      <section className="rounded-xl border border-rose-200 bg-rose-50/40 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-semibold text-rose-800">
              <AlertTriangle className="h-4 w-4" />
              Danger Zone
            </h3>
            <p className="mt-1 text-xs text-rose-700/80">
              {event.role === "owner"
                ? "Permanently delete this Barcamp, including all topics, votes, rooms, and schedule entries."
                : "Only the event owner can delete this Barcamp."}
            </p>
            <p className="mt-2 text-xs text-zinc-500">
              Past events are automatically deleted 90 days after the event date
              (or 90 days of inactivity) to release event URLs.
            </p>
          </div>

          {event.role === "owner" &&
            (confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="rounded-lg border border-zinc-200 bg-white px-3.5 py-2 text-xs font-medium text-zinc-700 transition hover:border-zinc-300 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-700 px-4 py-2 text-xs font-medium text-white transition hover:bg-rose-800 disabled:opacity-60"
                >
                  {deleting ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  Yes, Delete Barcamp
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-4 py-2 text-xs font-medium text-rose-700 transition hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Barcamp
              </button>
            ))}
        </div>
      </section>
    </form>
  );
}
