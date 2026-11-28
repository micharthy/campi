"use client";

import { useMemo, useState } from "react";
import {
  Check,
  Edit3,
  ExternalLink,
  Loader2,
  Plus,
  Search,
  ShieldAlert,
  ThumbsUp,
  Trash2,
  X,
} from "lucide-react";
import type { HostEventDetailDTO, TopicDTO } from "@/lib/api-types";

function getSafeExternalUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+/i.test(trimmed)) return `https://${trimmed}`;
  return null;
}

function getDisplayUrl(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

interface TopicsTabProps {
  event: HostEventDetailDTO;
  onRefresh: () => Promise<void>;
}

export function TopicsTab({ event, onRefresh }: TopicsTabProps) {
  const [search, setSearch] = useState("");
  const [showAddForm, setShowAddForm] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Add form state
  const [newTitle, setNewTitle] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newSpeakerName, setNewSpeakerName] = useState("");
  const [newSpeakerEmail, setNewSpeakerEmail] = useState("");
  const [newSpeakerTagline, setNewSpeakerTagline] = useState("");
  const [newSpeakerUrl, setNewSpeakerUrl] = useState("");
  const [newTags, setNewTags] = useState<string[]>([]);
  const [newRequiredRoomTags, setNewRequiredRoomTags] = useState<string[]>([]);
  const [creating, setCreating] = useState(false);

  // Inline edit state
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editSpeakerName, setEditSpeakerName] = useState("");
  const [editSpeakerTagline, setEditSpeakerTagline] = useState("");
  const [editSpeakerUrl, setEditSpeakerUrl] = useState("");
  const [editTagsText, setEditTagsText] = useState("");

  const availableRoomTags = useMemo(() => {
    const set = new Set<string>();
    for (const room of event.rooms) {
      for (const t of room.tags) set.add(t);
    }
    return Array.from(set).sort();
  }, [event.rooms]);

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return event.topics;
    return event.topics.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.speakerName.toLowerCase().includes(q) ||
        t.speakerTagline.toLowerCase().includes(q) ||
        t.tags.some((tag) => tag.toLowerCase().includes(q))
    );
  }, [event.topics, search]);

  const pendingTopics = useMemo(
    () => filteredTopics.filter((t) => t.status === "pending"),
    [filteredTopics]
  );

  const approvedTopics = useMemo(
    () =>
      filteredTopics
        .filter((t) => t.status === "approved")
        .sort((a, b) => (b.voteCount ?? 0) - (a.voteCount ?? 0)),
    [filteredTopics]
  );

  const rejectedTopics = useMemo(
    () => filteredTopics.filter((t) => t.status === "rejected"),
    [filteredTopics]
  );

  function toggleTag(list: string[], setList: (v: string[]) => void, tag: string) {
    if (list.includes(tag)) {
      setList(list.filter((t) => t !== tag));
    } else {
      setList([...list, tag]);
    }
  }

  async function handleAddTopic(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}/topics`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: newTitle.trim(),
          description: newDescription.trim() || undefined,
          speakerName: newSpeakerName.trim() || undefined,
          speakerEmail: newSpeakerEmail.trim() || undefined,
          speakerTagline: newSpeakerTagline.trim() || undefined,
          speakerUrl: newSpeakerUrl.trim() || undefined,
          tags: newTags,
          requiredRoomTags: newRequiredRoomTags,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not add topic.");
        return;
      }
      setNewTitle("");
      setNewDescription("");
      setNewSpeakerName("");
      setNewSpeakerEmail("");
      setNewSpeakerTagline("");
      setNewSpeakerUrl("");
      setNewTags([]);
      setNewRequiredRoomTags([]);
      setShowAddForm(false);
      await onRefresh();
    } catch {
      setError("Network error while adding topic.");
    } finally {
      setCreating(false);
    }
  }

  async function updateTopicStatus(
    topicId: string,
    status: "approved" | "rejected" | "pending"
  ) {
    setBusyId(topicId);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}/topics/${topicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not update topic status.");
        return;
      }
      await onRefresh();
    } catch {
      setError("Network error while updating topic.");
    } finally {
      setBusyId(null);
    }
  }

  function startEditing(topic: TopicDTO) {
    setEditingId(topic.id);
    setEditTitle(topic.title);
    setEditDescription(topic.description);
    setEditSpeakerName(topic.speakerName);
    setEditSpeakerTagline(topic.speakerTagline || "");
    setEditSpeakerUrl(topic.speakerUrl || "");
    setEditTagsText(topic.tags.join(", "));
  }

  async function handleSaveEdit(topicId: string) {
    if (!editTitle.trim()) return;
    setBusyId(topicId);
    setError(null);
    try {
      const tags = editTagsText
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      const res = await fetch(`/api/events/${event.id}/topics/${topicId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription.trim(),
          speakerName: editSpeakerName.trim(),
          speakerTagline: editSpeakerTagline.trim(),
          speakerUrl: editSpeakerUrl.trim(),
          tags,
        }),
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not save topic edits.");
        return;
      }
      setEditingId(null);
      await onRefresh();
    } catch {
      setError("Network error while saving topic.");
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(topicId: string) {
    setBusyId(topicId);
    setError(null);
    try {
      const res = await fetch(`/api/events/${event.id}/topics/${topicId}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const data = (await res.json()) as { error?: string };
        setError(data.error || "Could not delete topic.");
        return;
      }
      await onRefresh();
    } catch {
      setError("Network error while deleting topic.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      {/* Pending Moderation Queue */}
      {pendingTopics.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/70 p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            Pending Approval Queue ({pendingTopics.length})
          </div>
          <p className="mt-1 text-xs text-amber-800/80">
            Review attendee-submitted topics before they appear for voting.
          </p>

          <div className="mt-4 space-y-3">
            {pendingTopics.map((topic) => (
              <div
                key={topic.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200/80 bg-white p-4 sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">
                    {topic.title}
                  </p>
                  {(topic.speakerName ||
                    topic.speakerTagline ||
                    topic.speakerUrl) && (
                    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
                      {topic.speakerName && (
                        <span className="font-medium text-zinc-700">
                          Speaker: {topic.speakerName}
                          {topic.speakerEmail ? ` (${topic.speakerEmail})` : ""}
                        </span>
                      )}
                      {topic.speakerTagline && (
                        <span className="text-zinc-500">
                          {topic.speakerName ? "· " : ""}
                          {topic.speakerTagline}
                        </span>
                      )}
                      {(() => {
                        const href = getSafeExternalUrl(topic.speakerUrl);
                        if (!href) return null;
                        return (
                          <a
                            href={href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                          >
                            {getDisplayUrl(topic.speakerUrl)}
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        );
                      })()}
                    </div>
                  )}
                  {topic.description && (
                    <p className="mt-1 text-xs text-slate-600">
                      {topic.description}
                    </p>
                  )}
                  {topic.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {topic.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === topic.id}
                    onClick={() => updateTopicStatus(topic.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-700 disabled:opacity-60"
                  >
                    {busyId === topic.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Check className="h-3.5 w-3.5" />
                    )}
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busyId === topic.id}
                    onClick={() => updateTopicStatus(topic.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-50 disabled:opacity-60"
                  >
                    <X className="h-3.5 w-3.5" />
                    Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter topics, speakers, or tags..."
            className="w-full rounded-xl border border-slate-200 bg-white py-2 pl-9 pr-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-indigo-700"
        >
          {showAddForm ? (
            <>
              <X className="h-3.5 w-3.5" />
              Close Form
            </>
          ) : (
            <>
              <Plus className="h-3.5 w-3.5" />
              Add Topic
            </>
          )}
        </button>
      </div>

      {/* Host Add Topic Form */}
      {showAddForm && (
        <form
          onSubmit={handleAddTopic}
          className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-xs"
        >
          <h3 className="text-sm font-bold text-slate-900">
            Add Host-Curated Session
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Sessions added by hosts are automatically approved.
          </p>

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Session Title *
              </label>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Lightning Talks & Demos"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700">
                Speaker Name
              </label>
              <input
                type="text"
                value={newSpeakerName}
                onChange={(e) => setNewSpeakerName(e.target.value)}
                placeholder="Optional"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Speaker Email
              </label>
              <input
                type="email"
                value={newSpeakerEmail}
                onChange={(e) => setNewSpeakerEmail(e.target.value)}
                placeholder="Optional (used for conflict detection)"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Short role / bio{" "}
                <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <input
                type="text"
                maxLength={120}
                value={newSpeakerTagline}
                onChange={(e) => setNewSpeakerTagline(e.target.value)}
                placeholder="e.g. Staff Engineer at Acme"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-700">
                Speaker link{" "}
                <span className="font-normal text-zinc-400">(optional)</span>
              </label>
              <input
                type="url"
                maxLength={300}
                value={newSpeakerUrl}
                onChange={(e) => setNewSpeakerUrl(e.target.value)}
                placeholder="Speaker link — LinkedIn, GitHub, or website"
                className="mt-1 w-full rounded-lg border border-zinc-200 px-3 py-2 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-slate-700">
                Description
              </label>
              <textarea
                rows={2}
                value={newDescription}
                onChange={(e) => setNewDescription(e.target.value)}
                placeholder="What will attendees learn or discuss?"
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {event.settings.availableTags.length > 0 && (
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Format / Topic Tags
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {event.settings.availableTags.map((tag) => {
                    const active = newTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(newTags, setNewTags, tag)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? "bg-indigo-600 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {availableRoomTags.length > 0 && (
              <div>
                <span className="block text-xs font-semibold text-slate-700">
                  Required Room Equipment
                </span>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {availableRoomTags.map((tag) => {
                    const active = newRequiredRoomTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() =>
                          toggleTag(
                            newRequiredRoomTags,
                            setNewRequiredRoomTags,
                            tag
                          )
                        }
                        className={`rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                          active
                            ? "bg-slate-900 text-white"
                            : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="mt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating || !newTitle.trim()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Save Topic
            </button>
          </div>
        </form>
      )}

      {/* Approved Topics List */}
      <div className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-3.5">
          <h3 className="text-sm font-bold text-slate-900">
            Approved Topics ({approvedTopics.length})
          </h3>
          <span className="text-xs text-slate-500">Sorted by votes</span>
        </div>

        {approvedTopics.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No approved topics yet. Share the proposal link or add a topic
            above.
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {approvedTopics.map((topic) => {
              const isEditing = editingId === topic.id;
              return (
                <li key={topic.id} className="p-4 sm:px-5">
                  {isEditing ? (
                    <div className="space-y-3">
                      <div className="grid gap-3 sm:grid-cols-2">
                        <input
                          type="text"
                          value={editTitle}
                          onChange={(e) => setEditTitle(e.target.value)}
                          placeholder="Title"
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm font-semibold text-zinc-950 focus:border-blue-600 focus:outline-none"
                        />
                        <input
                          type="text"
                          value={editSpeakerName}
                          onChange={(e) => setEditSpeakerName(e.target.value)}
                          placeholder="Speaker name"
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-sm text-zinc-950 focus:border-blue-600 focus:outline-none"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={editSpeakerTagline}
                          onChange={(e) => setEditSpeakerTagline(e.target.value)}
                          placeholder="Short role / bio (optional)"
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-950 focus:border-blue-600 focus:outline-none"
                        />
                        <input
                          type="url"
                          maxLength={300}
                          value={editSpeakerUrl}
                          onChange={(e) => setEditSpeakerUrl(e.target.value)}
                          placeholder="Speaker link — LinkedIn, GitHub, or website"
                          className="rounded-lg border border-zinc-200 px-3 py-1.5 text-xs text-zinc-950 focus:border-blue-600 focus:outline-none"
                        />
                      </div>
                      <textarea
                        rows={2}
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        placeholder="Description"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editTagsText}
                        onChange={(e) => setEditTagsText(e.target.value)}
                        placeholder="Comma-separated tags"
                        className="w-full rounded-lg border border-slate-300 px-3 py-1.5 text-xs focus:border-indigo-500 focus:outline-none"
                      />
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          disabled={busyId === topic.id}
                          onClick={() => handleSaveEdit(topic.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
                        >
                          {busyId === topic.id && (
                            <Loader2 className="h-3 w-3 animate-spin" />
                          )}
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="flex min-w-[52px] flex-col items-center justify-center rounded-xl border border-indigo-100 bg-indigo-50/70 px-2 py-1.5 text-indigo-700">
                          <ThumbsUp className="h-3.5 w-3.5" />
                          <span className="mt-0.5 text-sm font-extrabold tabular-nums">
                            {topic.voteCount ?? 0}
                          </span>
                        </div>

                        <div className="min-w-0">
                          <p className="text-sm font-bold text-slate-900">
                            {topic.title}
                          </p>
                          {(topic.speakerName ||
                            topic.speakerTagline ||
                            topic.speakerUrl) && (
                            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-zinc-500">
                              {topic.speakerName && (
                                <span className="font-medium text-zinc-700">
                                  {topic.speakerName}
                                </span>
                              )}
                              {topic.speakerTagline && (
                                <span className="text-zinc-500">
                                  {topic.speakerName ? "· " : ""}
                                  {topic.speakerTagline}
                                </span>
                              )}
                              {(() => {
                                const href = getSafeExternalUrl(
                                  topic.speakerUrl
                                );
                                if (!href) return null;
                                return (
                                  <a
                                    href={href}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-medium text-blue-600 hover:underline"
                                  >
                                    {getDisplayUrl(topic.speakerUrl)}
                                    <ExternalLink className="h-3 w-3" />
                                  </a>
                                );
                              })()}
                            </div>
                          )}
                          {topic.description && (
                            <p className="mt-1 text-xs text-slate-600">
                              {topic.description}
                            </p>
                          )}
                          {(topic.tags.length > 0 ||
                            topic.requiredRoomTags.length > 0) && (
                            <div className="mt-2 flex flex-wrap gap-1.5">
                              {topic.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                                >
                                  {tag}
                                </span>
                              ))}
                              {topic.requiredRoomTags.map((tag) => (
                                <span
                                  key={`req-${tag}`}
                                  className="rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 ring-1 ring-amber-200/70"
                                >
                                  Needs: {tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          onClick={() => startEditing(topic)}
                          title="Edit topic"
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          disabled={busyId === topic.id}
                          onClick={() => handleDelete(topic.id)}
                          title="Delete topic"
                          className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 disabled:opacity-60"
                        >
                          {busyId === topic.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : (
                            <Trash2 className="h-4 w-4" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {/* Rejected Topics (if any) */}
      {rejectedTopics.length > 0 && (
        <details className="rounded-2xl border border-slate-200 bg-white p-4">
          <summary className="cursor-pointer text-xs font-semibold text-slate-500">
            Rejected Topics ({rejectedTopics.length})
          </summary>
          <div className="mt-3 space-y-2">
            {rejectedTopics.map((topic) => (
              <div
                key={topic.id}
                className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3.5 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-slate-700 line-through">
                    {topic.title}
                  </p>
                  {topic.speakerName && (
                    <p className="text-slate-400">{topic.speakerName}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={busyId === topic.id}
                    onClick={() => updateTopicStatus(topic.id, "approved")}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={busyId === topic.id}
                    onClick={() => handleDelete(topic.id)}
                    className="rounded-lg p-1 text-slate-400 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
