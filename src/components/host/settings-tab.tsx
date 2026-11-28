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

  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Danger zone
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSaved(false);

    try {
      const availableTags = tagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);

      const nextSettings: EventSettings = {
        ...settings,
        availableTags,
        joinCode: settings.joinCode?.trim() ? settings.joinCode.trim() : null,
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

  return (
    <form onSubmit={handleSave} className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {saved && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-700">
          <Check className="h-4 w-4" />
          Event settings saved.
        </div>
      )}

      {/* Event Basics */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-slate-900">Event Basics</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Event Title *
            </label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Public URL Slug
            </label>
            <div className="mt-1 flex items-center rounded-xl border border-slate-300 bg-slate-50 px-3 focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-2 focus-within:ring-indigo-500/20">
              <span className="text-xs text-slate-400">/e/</span>
              <input
                type="text"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                className="w-full bg-transparent py-2 pl-1 text-sm text-slate-900 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Event Date
            </label>
            <input
              type="date"
              value={eventDate}
              onChange={(e) => setEventDate(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
              Location / Venue
            </label>
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Venue address or online link"
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700">
              Description
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Submissions Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-slate-900">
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
              className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900">
                Allow attendee topic submissions
              </span>
              <span className="block text-xs text-slate-500">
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
              className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>
              <span className="block text-sm font-semibold text-slate-900">
                Require host approval before topics go public
              </span>
              <span className="block text-xs text-slate-500">
                New proposals land in the Pending Moderation queue until you
                approve them.
              </span>
            </span>
          </label>

          <div className="grid gap-4 pt-1 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Max Topics per Attendee{" "}
                <span className="font-normal text-slate-400">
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
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Available Topic Tags (comma-separated)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="Talk, Workshop, Discussion, Lightning"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Voting Settings */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-slate-900">Voting Rules</h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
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
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
            <label className="block text-xs font-semibold text-slate-700">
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
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700">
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
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="unlimited">
                Unlimited (vote for every session you&apos;d attend)
              </option>
              <option value="fixed">Fixed max votes per attendee</option>
            </select>
          </div>

          {settings.voteLimitMode === "fixed" && (
            <div>
              <label className="block text-xs font-semibold text-slate-700">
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
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums focus:border-indigo-500 focus:outline-none"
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
            className="mt-1 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
          <span>
            <span className="block text-sm font-semibold text-slate-900">
              Show live vote counts to attendees during voting
            </span>
            <span className="block text-xs text-slate-500">
              Keep unchecked to prevent bandwagon bias while voting is open.
            </span>
          </span>
        </label>
      </section>

      {/* Attendee Identity & Access */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <h2 className="text-base font-bold text-slate-900">
          Attendee Identity &amp; Access
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-semibold text-slate-700">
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
              className="mt-1 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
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
            <label className="block text-xs font-semibold text-slate-700">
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
              className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>
      </section>

      {/* Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-60"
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
      <section className="rounded-2xl border border-rose-200 bg-rose-50/40 p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="flex items-center gap-1.5 text-sm font-bold text-rose-800">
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
                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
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
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-300 bg-white px-4 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-50"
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
