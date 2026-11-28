"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, Check, Loader2, Save, Trash2 } from "lucide-react";
import type { HostEventDetailDTO } from "@/lib/api-types";
import type { EventSettings } from "@/lib/settings";

interface SettingsTabProps {
  event: HostEventDetailDTO;
  onEventChange: (event: HostEventDetailDTO) => void;
}

const ACCENT_PRESETS = [
  { name: "Terracotta", hex: "#D94E28" },
  { name: "Forest", hex: "#1E5631" },
  { name: "Cobalt", hex: "#1D4ED8" },
  { name: "Ink", hex: "#161614" },
  { name: "Plum", hex: "#9333EA" },
  { name: "Teal", hex: "#0F766E" },
] as const;

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

export function SettingsTab({ event, onEventChange }: SettingsTabProps) {
  const router = useRouter();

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

  // Danger zone
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  function selectAccentColor(hex: string) {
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
      setError("Accent color must be a valid 6-digit hex code (e.g. #D94E28).");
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
    "mt-1 w-full rounded-lg border border-[#E5E2DC] bg-white px-3 py-2 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15";

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-800">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-lg border border-[#D2E0CC] bg-[#F2F6F0] px-4 py-2.5 text-sm font-medium text-[#264E36]">
          <Check className="h-4 w-4" />
          Event settings saved.
        </div>
      )}

      {/* Event Basics */}
      <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#161614]">Event Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
              Public URL Slug
            </label>
            <div className="mt-1 flex items-center rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] px-3 focus-within:border-[#D94E28] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#D94E28]/15">
              <span className="font-mono text-xs text-stone-400">/e/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full bg-transparent py-2 pl-1 font-mono text-sm text-[#161614] focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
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

      {/* Branding & White-Label */}
      <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-[#161614]">
            Branding &amp; White-Label
          </h2>
          <span className="font-mono text-[11px] text-stone-500">
            Applies to public page &amp; projector
          </span>
        </div>

        <div className="mt-4 space-y-5">
          {/* Accent Color */}
          <div>
            <label className="block text-xs font-semibold text-stone-700">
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
                    onClick={() => selectAccentColor(preset.hex)}
                    title={`${preset.name} (${preset.hex})`}
                    className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      isSelected
                        ? "border-[#161614] bg-[#FAF9F5] text-[#161614]"
                        : "border-[#E5E2DC] bg-white text-stone-600 hover:border-stone-400"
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

              <div className="flex items-center gap-2 rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] px-2 py-1">
                <input
                  type="color"
                  aria-label="Pick custom accent color"
                  value={
                    HEX_COLOR_RE.test(settings.brandAccentColor)
                      ? settings.brandAccentColor
                      : "#D94E28"
                  }
                  onChange={(e) => selectAccentColor(e.target.value)}
                  className="h-6 w-7 cursor-pointer rounded border-0 bg-transparent p-0"
                />
                <input
                  type="text"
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
                  placeholder="#D94E28"
                  className="w-20 bg-transparent font-mono text-xs uppercase text-[#161614] focus:outline-none"
                />
              </div>
            </div>
          </div>

          {/* Event Logo URL */}
          <div>
            <label
              htmlFor="brand-logo-url"
              className="block text-xs font-semibold text-stone-700"
            >
              Event Logo URL{" "}
              <span className="font-normal text-stone-400">(optional)</span>
            </label>
            <input
              id="brand-logo-url"
              type="url"
              value={settings.brandLogoUrl ?? ""}
              onChange={(e) => {
                setLogoPreviewError(false);
                setSettings({
                  ...settings,
                  brandLogoUrl: e.target.value ? e.target.value : null,
                });
              }}
              placeholder="https://example.org/logo.svg"
              className={inputClassName}
            />

            {settings.brandLogoUrl?.trim() && (
              <div className="mt-2.5 flex items-center gap-3 rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] px-3.5 py-2.5">
                {logoPreviewError ? (
                  <p className="text-xs text-stone-500">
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
                    <span className="font-mono text-[11px] text-stone-500">
                      Logo preview
                    </span>
                  </>
                )}
              </div>
            )}
          </div>

          {/* Hide Campi Branding */}
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              checked={settings.hideCampiBranding}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  hideCampiBranding: e.target.checked,
                })
              }
              className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#D94E28]"
            />
            <span>
              <span className="block text-sm font-semibold text-[#161614]">
                Hide Campi branding
              </span>
              <span className="block text-xs text-stone-500">
                Hide Campi logo and footer attribution on the public attendee
                page and projector display.
              </span>
            </span>
          </label>
        </div>
      </section>

      {/* Submissions Settings */}
      <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#161614]">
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
              className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#D94E28]"
            />
            <span>
              <span className="block text-sm font-semibold text-[#161614]">
                Allow attendee topic submissions
              </span>
              <span className="block text-xs text-stone-500">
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
              className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#D94E28]"
            />
            <span>
              <span className="block text-sm font-semibold text-[#161614]">
                Require host approval before topics go public
              </span>
              <span className="block text-xs text-stone-500">
                New proposals land in the Pending Moderation queue until you
                approve them.
              </span>
            </span>
          </label>

          <div className="grid gap-4 pt-1 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-stone-700">
                Max Topics per Attendee{" "}
                <span className="font-normal text-stone-400">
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
              <label className="block text-xs font-semibold text-stone-700">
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
      <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#161614]">Voting Rules</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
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
              <label className="block text-xs font-semibold text-stone-700">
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

        <label className="mt-4 flex items-start gap-3">
          <input
            type="checkbox"
            checked={settings.showVoteCountsDuringVoting}
            onChange={(e) =>
              setSettings({
                ...settings,
                showVoteCountsDuringVoting: e.target.checked,
              })
            }
            className="mt-1 h-4 w-4 rounded border-stone-300 accent-[#D94E28]"
          />
          <span>
            <span className="block text-sm font-semibold text-[#161614]">
              Show live vote counts to attendees during voting
            </span>
            <span className="block text-xs text-stone-500">
              Keep unchecked to prevent bandwagon bias while voting is open.
            </span>
          </span>
        </label>
      </section>

      {/* Attendee Identity & Access */}
      <section className="rounded-xl border border-[#E5E2DC] bg-white p-5 sm:p-6">
        <h2 className="text-base font-semibold text-[#161614]">
          Attendee Identity &amp; Access
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-stone-700">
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
            <label className="block text-xs font-semibold text-stone-700">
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
          className="inline-flex items-center gap-2 rounded-lg bg-[#161614] px-6 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800 disabled:opacity-60"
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
              Permanently delete this Barcamp, including all topics, votes,
              rooms, and schedule entries.
            </p>
          </div>

          {confirmDelete ? (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2 text-xs font-medium text-stone-700 transition hover:border-stone-400"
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
          )}
        </div>
      </section>
    </form>
  );
}
