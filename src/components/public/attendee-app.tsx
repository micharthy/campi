"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  CalendarDays,
  Check,
  Clock,
  Coffee,
  Download,
  Edit3,
  ExternalLink,
  Heart,
  KeyRound,
  Lightbulb,
  Loader2,
  Mail,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Star,
  Trash2,
  User,
  Users,
  Video,
  Vote,
  X,
} from "lucide-react";
import type {
  EventPhase,
  PublicEventStateDTO,
  RoomDTO,
  ScheduleEntryDTO,
  TimeSlotDTO,
  TopicDTO,
} from "@/lib/api-types";
import { BrandLogo } from "@/components/ui/brand-logo";
import { CountdownBadge } from "@/components/ui/countdown-badge";

const ROOM_EQUIPMENT_OPTIONS = ["Projector", "Whiteboard", "Audio"];

const PHASE_META: Record<
  EventPhase,
  { label: string; className: string; dotClass: string }
> = {
  setup: {
    label: "Coming Soon",
    className: "bg-zinc-100 text-zinc-700 border-zinc-200",
    dotClass: "bg-zinc-400",
  },
  submissions: {
    label: "Submissions Open",
    className: "bg-sky-50 text-sky-800 border-sky-200",
    dotClass: "bg-sky-600",
  },
  submissions_and_voting: {
    label: "Submit & Vote",
    className: "bg-zinc-100 text-zinc-950 border-zinc-200",
    dotClass: "bg-blue-600",
  },
  voting: {
    label: "Voting Open",
    className: "bg-zinc-100 text-zinc-950 border-zinc-200",
    dotClass: "bg-blue-600",
  },
  scheduling: {
    label: "Building Schedule",
    className: "bg-amber-50 text-amber-900 border-amber-200",
    dotClass: "bg-amber-500",
  },
  published: {
    label: "Schedule Live",
    className: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dotClass: "bg-emerald-600",
  },
};

function safeExternalUrl(raw: string | undefined | null): string | null {
  const trimmed = (raw ?? "").trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z][a-z0-9+.-]*:/i.test(trimmed)) return null;
  return `https://${trimmed}`;
}

function formatEventDate(dateStr: string): string {
  if (!dateStr) return "";
  const parsed = new Date(`${dateStr}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  }).format(parsed);
}

interface AttendeeAppProps {
  initialState: PublicEventStateDTO;
  initialOpenPropose?: boolean;
  demoMode?: boolean;
}

export function AttendeeApp({
  initialState,
  initialOpenPropose = false,
  demoMode = false,
}: AttendeeAppProps) {
  const [state, setState] = useState<PublicEventStateDTO>(initialState);
  const versionRef = useRef<number>(initialState.version);
  const prevPublishedRef = useRef<boolean>(initialState.event.schedulePublished);
  const gateRef = useRef<HTMLDivElement | null>(null);

  const [activeTab, setActiveTab] = useState<"topics" | "schedule">(
    demoMode
      ? "topics"
      : initialState.event.schedulePublished
      ? "schedule"
      : "topics"
  );
  const [scheduleFilter, setScheduleFilter] = useState<"all" | "mine">("all");

  // Topic filtering
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedTag, setSelectedTag] = useState<string | null>(null);
  const [onlyMyVotes, setOnlyMyVotes] = useState(false);

  // Access gate states
  const [joinCodeInput, setJoinCodeInput] = useState("");
  const [joinCodeLoading, setJoinCodeLoading] = useState(false);
  const [joinCodeError, setJoinCodeError] = useState<string | null>(null);

  const [emailInput, setEmailInput] = useState("");
  const [displayNameInput, setDisplayNameInput] = useState("");
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [emailSentInfo, setEmailSentInfo] = useState<{
    deliveredVia?: string;
    devPreviewUrl?: string;
  } | null>(null);

  // Topic modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<TopicDTO | null>(null);
  const [formTitle, setFormTitle] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSpeakerName, setFormSpeakerName] = useState("");
  const [formSpeakerEmail, setFormSpeakerEmail] = useState("");
  const [formSpeakerTagline, setFormSpeakerTagline] = useState("");
  const [formSpeakerUrl, setFormSpeakerUrl] = useState("");
  const [formTags, setFormTags] = useState<string[]>([]);
  const [formRoomTags, setFormRoomTags] = useState<string[]>([]);
  const [formSubmitting, setFormSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Session feedback modal state
  const [feedbackTopic, setFeedbackTopic] = useState<TopicDTO | null>(null);
  const [feedbackRating, setFeedbackRating] = useState<number>(0);
  const [feedbackHoverRating, setFeedbackHoverRating] = useState<number>(0);
  const [feedbackComment, setFeedbackComment] = useState("");
  const [feedbackSubmitting, setFeedbackSubmitting] = useState(false);
  const [feedbackError, setFeedbackError] = useState<string | null>(null);

  // Voting & toast feedback
  const [pendingVoteIds, setPendingVoteIds] = useState<Set<string>>(new Set());
  const [deletingTopicId, setDeletingTopicId] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    tone: "info" | "success" | "error";
  } | null>(null);

  const showToast = useCallback(
    (message: string, tone: "info" | "success" | "error" = "info") => {
      setToast({ message, tone });
    },
    []
  );

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3500);
    return () => clearTimeout(t);
  }, [toast]);

  const { event, effective, voter, rooms, timeSlots, topics, schedule } = state;
  const slug = event.slug;

  const needsJoinCode = event.settings.requiresJoinCode && !voter.joinCodeVerified;
  const needsEmailAuth =
    event.settings.voterAuthMode === "email_magic_link" && !voter.authenticated;
  const isGated = needsJoinCode || needsEmailAuth;

  const canPropose =
    effective.submissionsOpen && event.settings.allowAttendeeSubmissions;
  const reachedTopicLimit =
    event.settings.maxTopicsPerAttendee !== null &&
    voter.submittedTopicCount >= event.settings.maxTopicsPerAttendee;

  // Keep versionRef synced
  useEffect(() => {
    versionRef.current = state.version;
  }, [state.version]);

  // Auto-switch to Schedule tab when schedule transitions from unpublished -> published
  useEffect(() => {
    if (!prevPublishedRef.current && event.schedulePublished) {
      setActiveTab("schedule");
      showToast("The schedule is now live!", "success");
    }
    prevPublishedRef.current = event.schedulePublished;
  }, [event.schedulePublished, showToast]);

  // Auto-open propose modal if ?propose=1
  const didAutoOpenRef = useRef(false);
  useEffect(() => {
    if (
      initialOpenPropose &&
      !didAutoOpenRef.current &&
      canPropose &&
      !isGated &&
      !reachedTopicLimit
    ) {
      didAutoOpenRef.current = true;
      setEditingTopic(null);
      setFormTitle("");
      setFormDescription("");
      setFormSpeakerName(voter.displayName || "");
      setFormSpeakerEmail(voter.email || "");
      setFormSpeakerTagline("");
      setFormSpeakerUrl("");
      setFormTags([]);
      setFormRoomTags([]);
      setFormError(null);
      setModalOpen(true);
    }
  }, [
    initialOpenPropose,
    canPropose,
    isGated,
    reachedTopicLimit,
    voter.displayName,
    voter.email,
  ]);

  // Force refresh full state (used after mutations)
  const refreshState = useCallback(async () => {
    if (demoMode) return;
    try {
      const res = await fetch(`/api/public/${encodeURIComponent(slug)}/state`, {
        cache: "no-store",
      });
      if (!res.ok) return;
      const data = (await res.json()) as PublicEventStateDTO;
      if (!data.unchanged) {
        versionRef.current = data.version;
        setState(data);
      }
    } catch {
      // ignore transient network errors
    }
  }, [slug, demoMode]);

  // Gentle live polling every 6 seconds while tab is visible
  useEffect(() => {
    if (demoMode) return;
    let active = true;

    const poll = async () => {
      if (!active) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") {
        return;
      }
      try {
        const res = await fetch(
          `/api/public/${encodeURIComponent(slug)}/state?sinceVersion=${versionRef.current}`,
          { cache: "no-store" }
        );
        if (!res.ok) return;
        const data = (await res.json()) as PublicEventStateDTO;
        if (!active || data.unchanged) return;
        versionRef.current = data.version;
        setState(data);
      } catch {
        // ignore transient polling errors
      }
    };

    const interval = setInterval(poll, 6000);
    const onVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        void poll();
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);

    return () => {
      active = false;
      clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibilityChange);
    };
  }, [slug]);

  // Close modals on Escape
  useEffect(() => {
    if (!modalOpen && !feedbackTopic) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setModalOpen(false);
        setFeedbackTopic(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [modalOpen, feedbackTopic]);

  const scrollToGate = () => {
    gateRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    showToast(
      needsJoinCode
        ? "Enter the room Join PIN first to participate."
        : "Sign in with your email first to participate.",
      "info"
    );
  };

  // Join Code submit
  const handleJoinCodeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCodeInput.trim();
    if (!code) return;
    setJoinCodeLoading(true);
    setJoinCodeError(null);
    try {
      const res = await fetch(`/api/public/${encodeURIComponent(slug)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ joinCode: code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setJoinCodeError(data.error || "Invalid join code. Please try again.");
        return;
      }
      setJoinCodeInput("");
      await refreshState();
      showToast("Room PIN verified! You're all set.", "success");
    } catch {
      setJoinCodeError("Network error. Please try again.");
    } finally {
      setJoinCodeLoading(false);
    }
  };

  // Email Magic Link submit
  const handleEmailJoinSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const email = emailInput.trim();
    if (!email) return;
    setEmailLoading(true);
    setEmailError(null);
    try {
      const res = await fetch(`/api/public/${encodeURIComponent(slug)}/join`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          displayName: displayNameInput.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setEmailError(data.error || "Could not send sign-in link.");
        return;
      }
      setEmailSentInfo({
        deliveredVia: data.deliveredVia,
        devPreviewUrl: data.devPreviewUrl,
      });
      showToast("Magic sign-in link sent!", "success");
    } catch {
      setEmailError("Network error. Please try again.");
    } finally {
      setEmailLoading(false);
    }
  };

  // Open create topic modal
  const openCreateModal = () => {
    if (isGated) {
      scrollToGate();
      return;
    }
    setEditingTopic(null);
    setFormTitle("");
    setFormDescription("");
    setFormSpeakerName(voter.displayName || "");
    setFormSpeakerEmail(voter.email || "");
    setFormSpeakerTagline("");
    setFormSpeakerUrl("");
    setFormTags([]);
    setFormRoomTags([]);
    setFormError(null);
    setModalOpen(true);
  };

  // Open edit topic modal
  const openEditModal = (topic: TopicDTO) => {
    setEditingTopic(topic);
    setFormTitle(topic.title);
    setFormDescription(topic.description || "");
    setFormSpeakerName(topic.speakerName || "");
    setFormSpeakerEmail(topic.speakerEmail || "");
    setFormSpeakerTagline(topic.speakerTagline || "");
    setFormSpeakerUrl(topic.speakerUrl || "");
    setFormTags(topic.tags || []);
    setFormRoomTags(topic.requiredRoomTags || []);
    setFormError(null);
    setModalOpen(true);
  };

  // Open session feedback modal
  const openFeedbackModal = (topic: TopicDTO) => {
    if (isGated) {
      scrollToGate();
      return;
    }
    const existing = voter.feedbackByTopicId?.[topic.id];
    setFeedbackTopic(topic);
    setFeedbackRating(existing?.rating ?? 0);
    setFeedbackHoverRating(0);
    setFeedbackComment(existing?.comment ?? "");
    setFeedbackError(null);
  };

  // Submit session feedback
  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackTopic) return;
    if (feedbackRating < 1 || feedbackRating > 5) {
      setFeedbackError("Please pick a rating from 1 to 5 stars.");
      return;
    }
    setFeedbackSubmitting(true);
    setFeedbackError(null);

    const trimmedComment = feedbackComment.trim();
    const targetTopicId = feedbackTopic.id;

    if (demoMode) {
      setState((prev) => ({
        ...prev,
        voter: {
          ...prev.voter,
          feedbackByTopicId: {
            ...(prev.voter.feedbackByTopicId ?? {}),
            [targetTopicId]: {
              rating: feedbackRating,
              comment: trimmedComment,
            },
          },
        },
      }));
      setFeedbackTopic(null);
      setFeedbackSubmitting(false);
      showToast("Demo mode — feedback saved locally!", "success");
      return;
    }

    try {
      const res = await fetch(
        `/api/public/${encodeURIComponent(slug)}/feedback`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            topicId: targetTopicId,
            rating: feedbackRating,
            comment: trimmedComment,
          }),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setFeedbackError(data.error || "Could not send feedback.");
        return;
      }

      setState((prev) => ({
        ...prev,
        voter: {
          ...prev.voter,
          feedbackByTopicId: {
            ...(prev.voter.feedbackByTopicId ?? {}),
            [targetTopicId]: {
              rating: feedbackRating,
              comment: trimmedComment,
            },
          },
        },
      }));
      setFeedbackTopic(null);
      showToast("Thanks! Feedback sent to the host.", "success");
    } catch {
      setFeedbackError("Network error. Please try again.");
    } finally {
      setFeedbackSubmitting(false);
    }
  };

  const toggleFormTag = (tag: string) => {
    setFormTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const toggleFormRoomTag = (tag: string) => {
    setFormRoomTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  // Create or update topic
  const handleTopicSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = formTitle.trim();
    if (!title) {
      setFormError("Please enter a topic title.");
      return;
    }
    setFormSubmitting(true);
    setFormError(null);

    if (demoMode) {
      if (editingTopic) {
        setState((prev) => ({
          ...prev,
          topics: prev.topics.map((t) =>
            t.id === editingTopic.id
              ? {
                  ...t,
                  title,
                  description: formDescription.trim(),
                  speakerName: formSpeakerName.trim() || "Demo Speaker",
                  speakerTagline: formSpeakerTagline.trim(),
                  speakerUrl: formSpeakerUrl.trim(),
                  tags: formTags,
                }
              : t
          ),
        }));
        setModalOpen(false);
        setFormSubmitting(false);
        showToast("Demo mode — topic updated locally.", "success");
      } else {
        const newTopic: TopicDTO = {
          id: `demo-custom-${Date.now()}`,
          title,
          description: formDescription.trim(),
          speakerName: formSpeakerName.trim() || "Demo Attendee",
          speakerTagline: formSpeakerTagline.trim(),
          speakerUrl: formSpeakerUrl.trim(),
          tags: formTags.length > 0 ? formTags : ["Talk"],
          requiredRoomTags: formRoomTags,
          status: "approved",
          voteCount: 1,
          isMine: true,
          hasVoted: true,
          createdAt: new Date().toISOString(),
        };
        setState((prev) => ({
          ...prev,
          topics: [newTopic, ...prev.topics],
          voter: {
            ...prev.voter,
            votedTopicIds: [...prev.voter.votedTopicIds, newTopic.id],
            submittedTopicCount: prev.voter.submittedTopicCount + 1,
          },
        }));
        setModalOpen(false);
        setFormSubmitting(false);
        showToast("Demo mode — topic added to your local board!", "success");
      }
      return;
    }

    try {
      if (editingTopic) {
        const res = await fetch(
          `/api/public/${encodeURIComponent(slug)}/topics/${encodeURIComponent(editingTopic.id)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              title,
              description: formDescription.trim(),
              speakerName: formSpeakerName.trim(),
              speakerTagline: formSpeakerTagline.trim(),
              speakerUrl: formSpeakerUrl.trim(),
              tags: formTags,
            }),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to update topic.");
          return;
        }
        setModalOpen(false);
        await refreshState();
        showToast("Topic updated.", "success");
      } else {
        const res = await fetch(`/api/public/${encodeURIComponent(slug)}/topics`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title,
            description: formDescription.trim() || undefined,
            speakerName: formSpeakerName.trim() || undefined,
            speakerEmail: formSpeakerEmail.trim() || undefined,
            speakerTagline: formSpeakerTagline.trim() || undefined,
            speakerUrl: formSpeakerUrl.trim() || undefined,
            tags: formTags,
            requiredRoomTags: formRoomTags,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          setFormError(data.error || "Failed to submit topic.");
          return;
        }
        setModalOpen(false);
        await refreshState();
        showToast(
          event.settings.requireTopicApproval
            ? "Topic submitted! Waiting for host approval."
            : "Topic added to the board!",
          "success"
        );
      }
    } catch {
      setFormError("Network error. Please try again.");
    } finally {
      setFormSubmitting(false);
    }
  };

  // Withdraw (delete) own topic
  const handleWithdrawTopic = async (topic: TopicDTO) => {
    if (!window.confirm(`Withdraw "${topic.title}"? This cannot be undone.`)) {
      return;
    }
    setDeletingTopicId(topic.id);
    if (demoMode) {
      setState((prev) => ({
        ...prev,
        topics: prev.topics.filter((t) => t.id !== topic.id),
        voter: {
          ...prev.voter,
          votedTopicIds: prev.voter.votedTopicIds.filter((id) => id !== topic.id),
          submittedTopicCount: Math.max(0, prev.voter.submittedTopicCount - 1),
        },
      }));
      setDeletingTopicId(null);
      showToast("Demo mode — topic withdrawn.", "info");
      return;
    }
    try {
      const res = await fetch(
        `/api/public/${encodeURIComponent(slug)}/topics/${encodeURIComponent(topic.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        showToast(data.error || "Could not withdraw topic.", "error");
        return;
      }
      await refreshState();
      showToast("Topic withdrawn.", "info");
    } catch {
      showToast("Network error while withdrawing topic.", "error");
    } finally {
      setDeletingTopicId(null);
    }
  };

  // Optimistic Vote Toggle
  const handleToggleVote = async (topic: TopicDTO) => {
    if (!effective.votingOpen) return;
    if (isGated) {
      scrollToGate();
      return;
    }
    if (pendingVoteIds.has(topic.id)) return;

    const currentlyVoted =
      topic.hasVoted ?? voter.votedTopicIds.includes(topic.id);

    if (
      !currentlyVoted &&
      event.settings.voteLimitMode === "fixed" &&
      voter.votesRemaining !== null &&
      voter.votesRemaining <= 0
    ) {
      showToast(
        `You've used all ${event.settings.maxVotesPerVoter} votes. Unvote another topic first.`,
        "error"
      );
      return;
    }

    const previousState = state;
    const nextVoted = !currentlyVoted;

    // Optimistic update
    setPendingVoteIds((prev) => new Set(prev).add(topic.id));
    setState((prev) => {
      const nextVotedIds = nextVoted
        ? Array.from(new Set([...prev.voter.votedTopicIds, topic.id]))
        : prev.voter.votedTopicIds.filter((id) => id !== topic.id);

      const nextVotesRemaining =
        prev.voter.votesRemaining !== null
          ? Math.max(0, prev.voter.votesRemaining + (nextVoted ? -1 : 1))
          : null;

      return {
        ...prev,
        voter: {
          ...prev.voter,
          votedTopicIds: nextVotedIds,
          votesRemaining: nextVotesRemaining,
        },
        topics: prev.topics.map((t) => {
          if (t.id !== topic.id) return t;
          return {
            ...t,
            hasVoted: nextVoted,
            voteCount:
              t.voteCount !== null
                ? Math.max(0, t.voteCount + (nextVoted ? 1 : -1))
                : null,
          };
        }),
      };
    });

    if (demoMode) {
      setPendingVoteIds((prev) => {
        const next = new Set(prev);
        next.delete(topic.id);
        return next;
      });
      return;
    }

    try {
      const res = await fetch(`/api/public/${encodeURIComponent(slug)}/votes`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topicId: topic.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        setState(previousState);
        showToast(data.error || "Could not update vote.", "error");
        return;
      }

      // Reconcile with server response
      const serverVotedIds: string[] = Array.isArray(data.votedTopicIds)
        ? data.votedTopicIds
        : state.voter.votedTopicIds;

      setState((prev) => ({
        ...prev,
        voter: {
          ...prev.voter,
          votedTopicIds: serverVotedIds,
          votesRemaining:
            typeof data.votesRemaining === "number" || data.votesRemaining === null
              ? data.votesRemaining
              : prev.voter.votesRemaining,
        },
        topics: prev.topics.map((t) => {
          if (t.id !== topic.id) {
            return {
              ...t,
              hasVoted: serverVotedIds.includes(t.id),
            };
          }
          return {
            ...t,
            hasVoted: Boolean(data.voted),
            voteCount:
              typeof data.voteCount === "number" || data.voteCount === null
                ? data.voteCount
                : t.voteCount,
          };
        }),
      }));
    } catch {
      setState(previousState);
      showToast("Network error. Vote was not saved.", "error");
    } finally {
      setPendingVoteIds((prev) => {
        const next = new Set(prev);
        next.delete(topic.id);
        return next;
      });
    }
  };

  // All available filter tags
  const allFilterTags = useMemo(() => {
    const tagSet = new Set<string>(event.settings.availableTags);
    for (const t of topics) {
      for (const tag of t.tags) tagSet.add(tag);
    }
    return Array.from(tagSet);
  }, [event.settings.availableTags, topics]);

  // Filtered topics
  const filteredTopics = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const votedSet = new Set(voter.votedTopicIds);

    return topics.filter((topic) => {
      if (onlyMyVotes && !(topic.hasVoted || votedSet.has(topic.id))) {
        return false;
      }
      if (selectedTag && !topic.tags.includes(selectedTag)) {
        return false;
      }
      if (q) {
        const hay = `${topic.title} ${topic.description} ${topic.speakerName} ${topic.speakerTagline || ""} ${topic.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topics, searchQuery, selectedTag, onlyMyVotes, voter.votedTopicIds]);

  // Schedule lookup maps
  const topicById = useMemo(() => {
    const map = new Map<string, TopicDTO>();
    for (const t of topics) map.set(t.id, t);
    return map;
  }, [topics]);

  const roomById = useMemo(() => {
    const map = new Map<string, RoomDTO>();
    for (const r of rooms) map.set(r.id, r);
    return map;
  }, [rooms]);

  const sortedRooms = useMemo(
    () => [...rooms].sort((a, b) => a.sortOrder - b.sortOrder),
    [rooms]
  );

  const sortedSlots = useMemo(
    () =>
      [...timeSlots].sort((a, b) => {
        if (a.dayNumber !== b.dayNumber) return a.dayNumber - b.dayNumber;
        if (a.sortOrder !== b.sortOrder) return a.sortOrder - b.sortOrder;
        return a.startTime.localeCompare(b.startTime);
      }),
    [timeSlots]
  );

  const slotsByDay = useMemo(() => {
    const groups: Array<{ dayNumber: number; dayLabel: string; slots: TimeSlotDTO[] }> = [];
    for (const slot of sortedSlots) {
      let group = groups.find((g) => g.dayNumber === slot.dayNumber);
      if (!group) {
        group = { dayNumber: slot.dayNumber, dayLabel: slot.dayLabel, slots: [] };
        groups.push(group);
      }
      group.slots.push(slot);
    }
    return groups;
  }, [sortedSlots]);

  const entryByCell = useMemo(() => {
    const map = new Map<string, ScheduleEntryDTO>();
    for (const entry of schedule) {
      map.set(`${entry.timeSlotId}:${entry.roomId}`, entry);
    }
    return map;
  }, [schedule]);

  const entriesBySlot = useMemo(() => {
    const map = new Map<string, ScheduleEntryDTO[]>();
    for (const entry of schedule) {
      const list = map.get(entry.timeSlotId) ?? [];
      list.push(entry);
      map.set(entry.timeSlotId, list);
    }
    return map;
  }, [schedule]);

  const votedTopicIdSet = useMemo(
    () => new Set(voter.votedTopicIds),
    [voter.votedTopicIds]
  );

  const myScheduledCount = useMemo(
    () => schedule.filter((e) => votedTopicIdSet.has(e.topicId)).length,
    [schedule, votedTopicIdSet]
  );

  const accent = event.settings.brandAccentColor || "#2563EB";
  const logoUrl = event.settings.brandLogoUrl;
  const hideBranding = event.settings.hideCampiBranding;

  const phaseMeta = PHASE_META[effective.phase];
  const isAccentPhase =
    effective.phase === "submissions_and_voting" ||
    effective.phase === "voting";
  const formattedDate = formatEventDate(event.eventDate);

  // Smart countdown selection
  const activeCountdown = useMemo(() => {
    if (effective.votingOpen && event.votingClosesAt) {
      return {
        targetIso: event.votingClosesAt,
        label: "Voting closes in",
        expiredLabel: "Voting closed",
      };
    }
    if (effective.submissionsOpen && event.submissionsCloseAt) {
      return {
        targetIso: event.submissionsCloseAt,
        label: "Submissions close in",
        expiredLabel: "Submissions closed",
      };
    }
    return null;
  }, [
    effective.votingOpen,
    effective.submissionsOpen,
    event.votingClosesAt,
    event.submissionsCloseAt,
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 text-zinc-950">
      {demoMode && (
        <div className="border-b border-blue-200 bg-blue-50 px-4 py-2 text-xs text-blue-950">
          <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 sm:px-2">
            <span className="font-medium">
              Interactive demo · Try voting, proposing a topic, browsing the
              schedule, or leaving feedback (stays local in your browser).
            </span>
            <div className="flex items-center gap-3">
              <Link
                href="/demo/display"
                className="font-semibold text-blue-700 underline-offset-2 hover:underline"
              >
                Projector view
              </Link>
              <Link
                href="/dashboard"
                className="rounded-md bg-blue-600 px-2.5 py-1 font-semibold text-white transition hover:bg-blue-700"
              >
                Create your own &rarr;
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Sticky Event Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/95 backdrop-blur-md">
        <div className="mx-auto max-w-5xl px-4 pt-3 pb-2.5 sm:px-6">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="mb-1 flex flex-wrap items-center gap-2">
                {logoUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={logoUrl}
                    alt={event.title}
                    className="h-7 w-auto max-w-[140px] object-contain"
                  />
                ) : !hideBranding ? (
                  <BrandLogo size="sm" />
                ) : null}
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${phaseMeta.className}`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${phaseMeta.dotClass}`}
                    style={isAccentPhase ? { backgroundColor: accent } : undefined}
                  />
                  {phaseMeta.label}
                </span>
              </div>
              <h1 className="truncate text-lg font-extrabold tracking-tight text-zinc-950 sm:text-xl">
                {event.title}
              </h1>
              {(formattedDate ||
                event.location ||
                event.settings.eventFormat === "virtual" ||
                event.settings.eventFormat === "hybrid") && (
                <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-500">
                  {formattedDate && (
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="h-3.5 w-3.5 text-zinc-400" />
                      {formattedDate}
                    </span>
                  )}
                  {event.location && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3.5 w-3.5 text-zinc-400" />
                      {event.location}
                    </span>
                  )}
                  {(event.settings.eventFormat === "virtual" ||
                    event.settings.eventFormat === "hybrid") && (
                    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-700">
                      <Video className="h-3 w-3" />
                      {event.settings.eventFormat === "virtual"
                        ? "Online"
                        : "Hybrid"}
                    </span>
                  )}
                </div>
              )}
            </div>

            <div className="flex shrink-0 flex-col items-end gap-1.5">
              {activeCountdown && (
                <CountdownBadge
                  targetIso={activeCountdown.targetIso}
                  label={activeCountdown.label}
                  expiredLabel={activeCountdown.expiredLabel}
                  variant="light"
                />
              )}
              {event.settings.voteLimitMode === "fixed" && effective.votingOpen && (
                <div
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold shadow-xs ${
                    (voter.votesRemaining ?? 0) > 0
                      ? "text-white"
                      : "border border-amber-200 bg-amber-50 text-amber-900"
                  }`}
                  style={
                    (voter.votesRemaining ?? 0) > 0
                      ? { backgroundColor: accent }
                      : undefined
                  }
                >
                  <Vote className="h-3.5 w-3.5" />
                  <span className="font-mono tabular-nums">
                    {voter.votesRemaining ?? 0}
                  </span>{" "}
                  votes left
                </div>
              )}
            </div>
          </div>

          {/* Primary Navigation Tabs */}
          <div className="mt-3 flex items-center gap-2">
            {event.schedulePublished && (
              <button
                type="button"
                onClick={() => setActiveTab("schedule")}
                className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-initial ${
                  activeTab === "schedule"
                    ? "text-white shadow-xs"
                    : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
                }`}
                style={
                  activeTab === "schedule"
                    ? { backgroundColor: accent }
                    : undefined
                }
              >
                <CalendarDays className="h-4 w-4" />
                Schedule
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    activeTab === "schedule"
                      ? "bg-white/20 text-white"
                      : "bg-emerald-100 text-emerald-800"
                  }`}
                >
                  Live
                </span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("topics")}
              className={`inline-flex min-h-[40px] flex-1 items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition sm:flex-initial ${
                activeTab === "topics"
                  ? "text-white shadow-xs"
                  : "border border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100"
              }`}
              style={
                activeTab === "topics" ? { backgroundColor: accent } : undefined
              }
            >
              <Lightbulb className="h-4 w-4" />
              Topics & Voting
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[11px] font-bold tabular-nums ${
                  activeTab === "topics"
                    ? "bg-white/20 text-white"
                    : "bg-zinc-100 text-zinc-700"
                }`}
              >
                {topics.length}
              </span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-4 pb-16 sm:px-6">
        {/* Event Description (compact) */}
        {event.description && (
          <p className="mb-4 text-sm leading-relaxed text-zinc-600">
            {event.description}
          </p>
        )}

        {/* Access Gate Cards (only when required) */}
        {isGated && (
          <div ref={gateRef} className="mb-5 space-y-3">
            {needsJoinCode && (
              <div
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5"
                style={{ borderLeftWidth: "3px", borderLeftColor: accent }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                    style={{ backgroundColor: accent }}
                  >
                    <KeyRound className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold text-zinc-950">
                      Enter Room Join PIN
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-600">
                      This Barcamp requires the room PIN shared on screen to propose
                      topics and vote.
                    </p>
                    <form
                      onSubmit={handleJoinCodeSubmit}
                      className="mt-3 flex flex-col gap-2 sm:flex-row"
                    >
                      <input
                        type="text"
                        value={joinCodeInput}
                        onChange={(e) => setJoinCodeInput(e.target.value)}
                        placeholder="e.g. CAMP24"
                        autoCapitalize="characters"
                        autoComplete="off"
                        className="min-h-[44px] flex-1 rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 font-mono text-base font-semibold tracking-wider text-zinc-950 placeholder:font-sans placeholder:font-normal placeholder:tracking-normal placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={joinCodeLoading || !joinCodeInput.trim()}
                        className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-50"
                        style={{ backgroundColor: accent }}
                      >
                        {joinCodeLoading && (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        )}
                        Unlock Event
                      </button>
                    </form>
                    {joinCodeError && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {joinCodeError}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}

            {needsEmailAuth && (
              <div
                className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs sm:p-5"
                style={{ borderLeftWidth: "3px", borderLeftColor: accent }}
              >
                <div className="flex items-start gap-3">
                  <div
                    className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border bg-zinc-50"
                    style={{ borderColor: accent, color: accent }}
                  >
                    <Mail className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h2 className="text-base font-bold text-zinc-950">
                      Sign in with a Magic Link
                    </h2>
                    <p className="mt-0.5 text-sm text-zinc-600">
                      Enter your email to verify your attendee pass for proposing
                      sessions and casting votes.
                    </p>

                    {emailSentInfo ? (
                      <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900">
                        <p className="font-semibold">
                          Check your inbox for your sign-in link!
                        </p>
                        <p className="mt-0.5 text-xs text-emerald-700">
                          Once you click the link, you&apos;ll be signed in right back
                          here.
                        </p>
                        {emailSentInfo.devPreviewUrl && (
                          <a
                            href={emailSentInfo.devPreviewUrl}
                            className="mt-2.5 inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-emerald-700"
                          >
                            <Sparkles className="h-3.5 w-3.5" />
                            Open Dev Magic Link
                          </a>
                        )}
                      </div>
                    ) : (
                      <form
                        onSubmit={handleEmailJoinSubmit}
                        className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-12"
                      >
                        <input
                          type="email"
                          required
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@example.com"
                          className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none sm:col-span-5"
                        />
                        <input
                          type="text"
                          value={displayNameInput}
                          onChange={(e) => setDisplayNameInput(e.target.value)}
                          placeholder="Your name (optional)"
                          className="min-h-[44px] rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none sm:col-span-4"
                        />
                        <button
                          type="submit"
                          disabled={emailLoading || !emailInput.trim()}
                          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold text-white shadow-xs transition hover:opacity-90 disabled:opacity-50 sm:col-span-3"
                          style={{ backgroundColor: accent }}
                        >
                          {emailLoading && (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          )}
                          Send Link
                        </button>
                      </form>
                    )}

                    {emailError && (
                      <p className="mt-2 text-xs font-medium text-rose-600">
                        {emailError}
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TOPICS & VOTING TAB */}
        {activeTab === "topics" && (
          <section aria-label="Topics and Voting" className="space-y-4">
            {/* Top Action Row: Propose + Search */}
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-zinc-400" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search topics, speakers, tags..."
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-white pr-9 pl-10 text-sm text-zinc-950 shadow-xs placeholder:text-zinc-400 focus:border-zinc-950 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2.5 flex h-7 w-7 -translate-y-1/2 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>

              {canPropose && (
                <button
                  type="button"
                  onClick={openCreateModal}
                  disabled={reachedTopicLimit}
                  className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-zinc-300 disabled:text-zinc-600"
                  style={
                    !reachedTopicLimit ? { backgroundColor: accent } : undefined
                  }
                >
                  <Plus className="h-4 w-4" />
                  {reachedTopicLimit
                    ? `Limit reached (${event.settings.maxTopicsPerAttendee})`
                    : "Propose a Topic"}
                </button>
              )}
            </div>

            {/* Tag Filters + My Votes Toggle */}
            <div className="-mx-4 flex items-center gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
              <button
                type="button"
                onClick={() => setOnlyMyVotes((v) => !v)}
                className={`inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-full border px-3.5 text-xs font-semibold transition ${
                  onlyMyVotes
                    ? "text-white shadow-xs"
                    : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                }`}
                style={
                  onlyMyVotes
                    ? { backgroundColor: accent, borderColor: accent }
                    : undefined
                }
              >
                <Heart
                  className={`h-3.5 w-3.5 ${onlyMyVotes ? "fill-current" : ""}`}
                />
                My Votes{" "}
                <span className="font-mono tabular-nums">
                  ({voter.votedTopicIds.length})
                </span>
              </button>

              <span className="h-5 w-px shrink-0 bg-zinc-200" />

              <button
                type="button"
                onClick={() => setSelectedTag(null)}
                className={`min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
                  selectedTag === null
                    ? "border-zinc-950 bg-zinc-950 text-white"
                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                }`}
              >
                All
              </button>

              {allFilterTags.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() =>
                    setSelectedTag((prev) => (prev === tag ? null : tag))
                  }
                  className={`min-h-[36px] shrink-0 rounded-full border px-3.5 text-xs font-semibold transition ${
                    selectedTag === tag
                      ? "bg-white"
                      : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300"
                  }`}
                  style={
                    selectedTag === tag
                      ? { borderColor: accent, color: accent }
                      : undefined
                  }
                >
                  {tag}
                </button>
              ))}
            </div>

            {/* Phase Info Banner when voting is not open yet */}
            {!effective.votingOpen && !event.schedulePublished && (
              <div className="flex items-center gap-2.5 rounded-xl border border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-600">
                <Clock className="h-4 w-4 shrink-0" style={{ color: accent }} />
                {effective.phase === "submissions" ? (
                  <span>
                    Submissions are open! Voting will begin once the host opens
                    the voting window.
                  </span>
                ) : effective.phase === "scheduling" ? (
                  <span>
                    Voting has closed. The host is finalizing the session
                    schedule — stay tuned!
                  </span>
                ) : (
                  <span>
                    This Barcamp is getting ready. Check back soon to propose
                    topics and vote.
                  </span>
                )}
              </div>
            )}

            {/* Topic Cards List */}
            {filteredTopics.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
                <Lightbulb className="mx-auto h-9 w-9 text-zinc-300" />
                <h3 className="mt-3 text-base font-bold text-zinc-950">
                  {topics.length === 0
                    ? "No topics proposed yet"
                    : "No matching topics"}
                </h3>
                <p className="mt-1 text-sm text-zinc-500">
                  {topics.length === 0
                    ? canPropose
                      ? "Be the first to pitch a talk, workshop, or discussion!"
                      : "Topics will appear here as soon as they are added."
                    : "Try clearing your search or filter selections."}
                </p>
                {topics.length === 0 && canPropose && !reachedTopicLimit ? (
                  <button
                    type="button"
                    onClick={openCreateModal}
                    className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-xs transition hover:opacity-90"
                    style={{ backgroundColor: accent }}
                  >
                    <Plus className="h-4 w-4" />
                    Propose a Topic
                  </button>
                ) : (
                  (searchQuery || selectedTag || onlyMyVotes) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedTag(null);
                        setOnlyMyVotes(false);
                      }}
                      className="mt-4 inline-flex min-h-[40px] items-center rounded-xl border border-zinc-200 bg-zinc-50 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-100"
                    >
                      Clear Filters
                    </button>
                  )
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {filteredTopics.map((topic) => {
                  const hasVoted =
                    topic.hasVoted ?? votedTopicIdSet.has(topic.id);
                  const isPendingVote = pendingVoteIds.has(topic.id);
                  const isPendingApproval = topic.status === "pending";
                  const canVoteOnTopic =
                    effective.votingOpen && topic.status === "approved";

                  return (
                    <article
                      key={topic.id}
                      className="flex flex-col justify-between rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs transition sm:p-5"
                      style={hasVoted ? { borderColor: accent } : undefined}
                    >
                      <div>
                        {/* Badges row */}
                        <div className="mb-2 flex flex-wrap items-center gap-1.5">
                          {isPendingApproval && (
                            <span className="inline-flex items-center rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-900">
                              Pending approval
                            </span>
                          )}
                          {topic.isMine && (
                            <span className="inline-flex items-center rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800">
                              Your proposal
                            </span>
                          )}
                          {topic.tags.map((tag) => (
                            <span
                              key={tag}
                              className="inline-flex items-center rounded-full bg-zinc-100 px-2.5 py-0.5 text-[11px] font-medium text-zinc-700"
                            >
                              {tag}
                            </span>
                          ))}
                        </div>

                        <h3 className="text-base font-bold leading-snug text-zinc-950">
                          {topic.title}
                        </h3>

                        {topic.description && (
                          <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
                            {topic.description}
                          </p>
                        )}

                        {(topic.speakerName ||
                          topic.speakerTagline ||
                          safeExternalUrl(topic.speakerUrl)) && (() => {
                          const speakerHref = safeExternalUrl(topic.speakerUrl);
                          return (
                            <div className="mt-3 space-y-0.5">
                              <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-600">
                                <User className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                {speakerHref ? (
                                  <a
                                    href={speakerHref}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 font-semibold text-zinc-700 underline decoration-zinc-300 underline-offset-2 transition hover:text-zinc-950 hover:decoration-zinc-950"
                                  >
                                    <span>{topic.speakerName || "Speaker profile"}</span>
                                    <ExternalLink className="h-3 w-3 shrink-0 text-zinc-400" />
                                  </a>
                                ) : topic.speakerName ? (
                                  <span>{topic.speakerName}</span>
                                ) : null}
                              </div>
                              {topic.speakerTagline && (
                                <p className="pl-5 text-xs text-zinc-500">
                                  {topic.speakerTagline}
                                </p>
                              )}
                            </div>
                          );
                        })()}
                      </div>

                      {/* Card Footer: Owner actions + Vote button */}
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3">
                        <div className="flex items-center gap-2">
                          {topic.isMine && effective.submissionsOpen && (
                            <>
                              <button
                                type="button"
                                onClick={() => openEditModal(topic)}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-zinc-200 bg-white px-2.5 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={() => handleWithdrawTopic(topic)}
                                disabled={deletingTopicId === topic.id}
                                className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 px-2.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:opacity-50"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                                Withdraw
                              </button>
                            </>
                          )}

                          {!canVoteOnTopic && topic.voteCount !== null && (
                            <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-3 py-1 text-xs font-semibold text-zinc-700">
                              <Vote
                                className="h-3.5 w-3.5"
                                style={{ color: accent }}
                              />
                              <span className="font-mono tabular-nums">
                                {topic.voteCount}
                              </span>{" "}
                              {topic.voteCount === 1 ? "vote" : "votes"}
                            </span>
                          )}
                        </div>

                        {canVoteOnTopic && (
                          <button
                            type="button"
                            onClick={() => handleToggleVote(topic)}
                            disabled={isPendingVote}
                            aria-pressed={hasVoted}
                            className={`inline-flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-xl px-4 text-sm font-bold transition active:scale-[0.98] sm:flex-initial ${
                              hasVoted
                                ? "text-white shadow-sm hover:opacity-90"
                                : "border border-zinc-200 bg-zinc-50 text-zinc-950 hover:border-zinc-300 hover:bg-zinc-100"
                            }`}
                            style={
                              hasVoted ? { backgroundColor: accent } : undefined
                            }
                          >
                            {hasVoted ? (
                              <>
                                <Check className="h-4 w-4 stroke-[2.5]" />
                                Voted
                              </>
                            ) : (
                              <>
                                <Heart className="h-4 w-4" />
                                Interested
                              </>
                            )}
                            {topic.voteCount !== null && (
                              <span
                                className={`ml-0.5 rounded-full px-2 py-0.5 font-mono text-xs font-bold tabular-nums ${
                                  hasVoted
                                    ? "bg-white/20 text-white"
                                    : "bg-white text-zinc-700 ring-1 ring-zinc-200"
                                }`}
                              >
                                {topic.voteCount}
                              </span>
                            )}
                          </button>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* SCHEDULE TAB */}
        {activeTab === "schedule" && event.schedulePublished && (
          <section aria-label="Event Schedule" className="space-y-4">
            {/* Schedule Controls */}
            <div className="flex flex-col gap-3 rounded-2xl border border-zinc-200 bg-white p-3.5 shadow-xs sm:flex-row sm:items-center sm:justify-between">
              {/* All Sessions vs My Agenda toggle */}
              <div className="inline-flex rounded-xl bg-zinc-100 p-1">
                <button
                  type="button"
                  onClick={() => setScheduleFilter("all")}
                  className={`min-h-[38px] flex-1 rounded-lg px-3.5 text-xs font-bold transition sm:flex-initial ${
                    scheduleFilter === "all"
                      ? "bg-white text-zinc-950 shadow-xs"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                >
                  All Sessions{" "}
                  <span className="font-mono tabular-nums">
                    ({schedule.length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setScheduleFilter("mine")}
                  className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition sm:flex-initial ${
                    scheduleFilter === "mine"
                      ? "text-white shadow-xs"
                      : "text-zinc-600 hover:text-zinc-950"
                  }`}
                  style={
                    scheduleFilter === "mine"
                      ? { backgroundColor: accent }
                      : undefined
                  }
                >
                  <Star className="h-3.5 w-3.5" />
                  My Agenda{" "}
                  <span className="font-mono tabular-nums">
                    ({myScheduledCount})
                  </span>
                </button>
              </div>

              {/* .ics Download Buttons (or Projector Demo link in demo mode) */}
              {demoMode ? (
                <Link
                  href="/demo/display"
                  className="inline-flex min-h-[38px] items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Open Projector Display
                </Link>
              ) : (
                <div className="flex flex-wrap items-center gap-2">
                  <a
                    href={`/api/public/${encodeURIComponent(slug)}/calendar.ics`}
                    download
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border border-zinc-200 bg-zinc-50 px-3 text-xs font-semibold text-zinc-700 transition hover:bg-zinc-100 sm:flex-initial"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download Full .ics
                  </a>
                  <a
                    href={`/api/public/${encodeURIComponent(slug)}/calendar.ics?mine=1`}
                    download
                    className="inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-xl border bg-white px-3 text-xs font-semibold transition hover:opacity-85 sm:flex-initial"
                    style={{ borderColor: accent, color: accent }}
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download My Agenda .ics
                  </a>
                </div>
              )}
            </div>

            {scheduleFilter === "mine" && myScheduledCount === 0 ? (
              <div className="rounded-2xl border border-dashed border-zinc-300 bg-white px-6 py-12 text-center">
                <Star className="mx-auto h-9 w-9 text-zinc-300" />
                <h3 className="mt-3 text-base font-bold text-zinc-950">
                  Your personal agenda is empty
                </h3>
                <p className="mt-1 text-sm text-zinc-500">
                  Sessions you voted for appear here automatically. Switch to
                  &ldquo;All Sessions&rdquo; to browse the full Barcamp grid.
                </p>
                <button
                  type="button"
                  onClick={() => setScheduleFilter("all")}
                  className="mt-4 inline-flex min-h-[40px] items-center rounded-xl bg-zinc-950 px-4 text-sm font-semibold text-white hover:bg-zinc-800"
                >
                  View All Sessions
                </button>
              </div>
            ) : (
              <>
                {/* DESKTOP GRID (Time Slots x Rooms) */}
                <div className="hidden space-y-6 md:block">
                  {slotsByDay.map((dayGroup) => (
                    <div
                      key={dayGroup.dayNumber}
                      className="overflow-hidden rounded-2xl border border-zinc-200 bg-white shadow-xs"
                    >
                      {slotsByDay.length > 1 && (
                        <div className="border-b border-zinc-200 bg-zinc-100 px-4 py-2.5 text-sm font-bold text-zinc-950">
                          {dayGroup.dayLabel}
                        </div>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-left">
                          <thead>
                            <tr className="border-b border-zinc-200 bg-zinc-50">
                              <th className="w-32 px-4 py-3 text-xs font-bold uppercase tracking-wider text-zinc-500">
                                Time
                              </th>
                              {sortedRooms.map((room) => (
                                <th
                                  key={room.id}
                                  className="min-w-[200px] border-l border-zinc-200 px-4 py-3"
                                >
                                  <div className="text-sm font-bold text-zinc-950">
                                    {room.name}
                                  </div>
                                  <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs font-normal text-zinc-500">
                                    {room.locationNote && (
                                      <span>{room.locationNote}</span>
                                    )}
                                    <span className="inline-flex items-center gap-0.5 font-mono tabular-nums">
                                      <Users className="h-3 w-3" />
                                      {room.capacity}
                                    </span>
                                    {safeExternalUrl(room.meetingUrl) && (
                                      <span className="inline-flex items-center gap-1 font-medium text-blue-600">
                                        <Video className="h-3 w-3" />
                                        Online room
                                      </span>
                                    )}
                                  </div>
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-zinc-200">
                            {dayGroup.slots.map((slot) => {
                              if (slot.isBreak) {
                                return (
                                  <tr key={slot.id} className="bg-amber-50/70">
                                    <td className="px-4 py-3 font-mono text-xs font-bold whitespace-nowrap tabular-nums text-amber-900">
                                      {slot.startTime} – {slot.endTime}
                                    </td>
                                    <td
                                      colSpan={Math.max(1, sortedRooms.length)}
                                      className="border-l border-amber-200/70 px-4 py-3"
                                    >
                                      <div className="flex items-center gap-2 text-sm font-semibold text-amber-900">
                                        <Coffee className="h-4 w-4 text-amber-700" />
                                        {slot.label || "Break"}
                                      </div>
                                    </td>
                                  </tr>
                                );
                              }

                              return (
                                <tr key={slot.id} className="align-top">
                                  <td className="bg-zinc-50/70 px-4 py-3.5 whitespace-nowrap text-zinc-700">
                                    <div className="font-mono text-xs font-bold tabular-nums">
                                      {slot.startTime} – {slot.endTime}
                                    </div>
                                    {slot.label && (
                                      <div className="mt-0.5 text-xs font-normal text-zinc-400">
                                        {slot.label}
                                      </div>
                                    )}
                                  </td>
                                  {sortedRooms.map((room) => {
                                    const entry = entryByCell.get(
                                      `${slot.id}:${room.id}`
                                    );
                                    const topic = entry
                                      ? topicById.get(entry.topicId)
                                      : undefined;
                                    const isVoted = topic
                                      ? votedTopicIdSet.has(topic.id)
                                      : false;

                                    if (
                                      !topic ||
                                      (scheduleFilter === "mine" && !isVoted)
                                    ) {
                                      return (
                                        <td
                                          key={room.id}
                                          className="border-l border-zinc-200 px-3 py-3.5 text-xs text-zinc-300"
                                        >
                                          —
                                        </td>
                                      );
                                    }

                                      return (
                                        <td
                                          key={room.id}
                                          className={`border-l border-zinc-200 p-3 transition ${
                                            isVoted ? "bg-zinc-50" : "bg-white"
                                          }`}
                                          style={
                                            isVoted
                                              ? {
                                                  boxShadow: `inset 3px 0 0 0 ${accent}`,
                                                }
                                              : undefined
                                          }
                                        >
                                          <div className="flex flex-col gap-1.5">
                                            {isVoted && (
                                              <span
                                                className="inline-flex w-fit items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
                                                style={{ backgroundColor: accent }}
                                              >
                                                <Star className="h-2.5 w-2.5 fill-current" />
                                                Voted
                                              </span>
                                            )}
                                            <div className="text-sm font-bold leading-snug text-zinc-950">
                                              {topic.title}
                                            </div>
                                            {(topic.speakerName ||
                                              topic.speakerTagline ||
                                              safeExternalUrl(topic.speakerUrl)) && (() => {
                                              const speakerHref = safeExternalUrl(
                                                topic.speakerUrl
                                              );
                                              return (
                                                <div className="space-y-0.5">
                                                  <div className="flex flex-wrap items-center gap-1 text-xs text-zinc-600">
                                                    <User className="h-3 w-3 shrink-0 text-zinc-400" />
                                                    {speakerHref ? (
                                                      <a
                                                        href={speakerHref}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                        className="inline-flex items-center gap-1 font-medium text-zinc-700 underline decoration-zinc-300 underline-offset-2 transition hover:text-zinc-950 hover:decoration-zinc-950"
                                                      >
                                                        <span>
                                                          {topic.speakerName ||
                                                            "Speaker profile"}
                                                        </span>
                                                        <ExternalLink className="h-2.5 w-2.5 shrink-0 text-zinc-400" />
                                                      </a>
                                                    ) : topic.speakerName ? (
                                                      <span>{topic.speakerName}</span>
                                                    ) : null}
                                                  </div>
                                                  {topic.speakerTagline && (
                                                    <div className="pl-4 text-[11px] leading-snug text-zinc-400">
                                                      {topic.speakerTagline}
                                                    </div>
                                                  )}
                                                </div>
                                              );
                                            })()}
                                            {topic.tags.length > 0 && (
                                              <div className="mt-0.5 flex flex-wrap gap-1">
                                                {topic.tags.map((tag) => (
                                                  <span
                                                    key={tag}
                                                    className="rounded-full bg-zinc-100 px-2 py-0.5 text-[10px] font-medium text-zinc-700"
                                                  >
                                                    {tag}
                                                  </span>
                                                ))}
                                              </div>
                                            )}
                                            {(() => {
                                              const joinHref = safeExternalUrl(
                                                room.meetingUrl
                                              );
                                              const showFeedback =
                                                event.settings.allowSessionFeedback;
                                              if (!joinHref && !showFeedback) {
                                                return null;
                                              }
                                              const fb =
                                                voter.feedbackByTopicId?.[topic.id];
                                              return (
                                                <div className="mt-1 flex flex-wrap items-center gap-1.5 pt-1">
                                                  {joinHref && (
                                                    <a
                                                      href={joinHref}
                                                      target="_blank"
                                                      rel="noopener noreferrer"
                                                      className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white shadow-xs transition hover:opacity-90"
                                                      style={{
                                                        backgroundColor: accent,
                                                      }}
                                                    >
                                                      <Video className="h-3 w-3" />
                                                      <span>Join Room</span>
                                                      <ExternalLink className="h-2.5 w-2.5 opacity-80" />
                                                    </a>
                                                  )}
                                                  {showFeedback && (
                                                    <button
                                                      type="button"
                                                      onClick={() =>
                                                        openFeedbackModal(topic)
                                                      }
                                                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold transition ${
                                                        fb
                                                          ? "border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100/80"
                                                          : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
                                                      }`}
                                                    >
                                                      {fb ? (
                                                        <>
                                                          <span
                                                            aria-hidden="true"
                                                            className="text-amber-500"
                                                          >
                                                            ★
                                                          </span>
                                                          <span>
                                                            {fb.rating} · Edit
                                                            feedback
                                                          </span>
                                                        </>
                                                      ) : (
                                                        <>
                                                          <Star className="h-3 w-3 text-zinc-400" />
                                                          <span>
                                                            Give feedback
                                                          </span>
                                                        </>
                                                      )}
                                                    </button>
                                                  )}
                                                </div>
                                              );
                                            })()}
                                          </div>
                                        </td>
                                      );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>

                {/* MOBILE TIMELINE */}
                <div className="space-y-6 md:hidden">
                  {slotsByDay.map((dayGroup) => (
                    <div key={dayGroup.dayNumber} className="space-y-4">
                      {slotsByDay.length > 1 && (
                        <h2 className="text-sm font-extrabold uppercase tracking-wider text-zinc-500">
                          {dayGroup.dayLabel}
                        </h2>
                      )}
                      {dayGroup.slots.map((slot) => {
                        if (slot.isBreak) {
                          return (
                            <div
                              key={slot.id}
                              className="flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3"
                            >
                              <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                                <Coffee className="h-4 w-4 text-amber-700" />
                                {slot.label || "Break"}
                              </div>
                              <span className="font-mono text-xs font-semibold tabular-nums text-amber-900">
                                {slot.startTime} – {slot.endTime}
                              </span>
                            </div>
                          );
                        }

                        const slotEntries = (entriesBySlot.get(slot.id) ?? [])
                          .map((entry) => ({
                            entry,
                            topic: topicById.get(entry.topicId),
                            room: roomById.get(entry.roomId),
                          }))
                          .filter(
                            (
                              item
                            ): item is {
                              entry: ScheduleEntryDTO;
                              topic: TopicDTO;
                              room: RoomDTO;
                            } => Boolean(item.topic && item.room)
                          )
                          .sort((a, b) => a.room.sortOrder - b.room.sortOrder)
                          .filter(
                            (item) =>
                              scheduleFilter === "all" ||
                              votedTopicIdSet.has(item.topic.id)
                          );

                        if (scheduleFilter === "mine" && slotEntries.length === 0) {
                          return null;
                        }

                        return (
                          <div key={slot.id} className="space-y-2.5">
                            <div className="flex items-center gap-2">
                              <span className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-950 px-2.5 py-1 font-mono text-xs font-bold tabular-nums text-white">
                                <Clock className="h-3.5 w-3.5" />
                                {slot.startTime} – {slot.endTime}
                              </span>
                              {slot.label && (
                                <span className="text-xs font-medium text-zinc-500">
                                  {slot.label}
                                </span>
                              )}
                            </div>

                            {slotEntries.length === 0 ? (
                              <div className="rounded-xl border border-dashed border-zinc-200 bg-white px-4 py-3 text-xs text-zinc-400">
                                No sessions scheduled in this slot.
                              </div>
                            ) : (
                              <div className="space-y-2.5">
                                {slotEntries.map(({ topic, room }) => {
                                  const isVoted = votedTopicIdSet.has(topic.id);
                                  return (
                                    <div
                                      key={topic.id}
                                      className="rounded-2xl border border-zinc-200 bg-white p-4 shadow-xs"
                                      style={
                                        isVoted
                                          ? {
                                              borderColor: accent,
                                              borderLeftWidth: "3px",
                                            }
                                          : undefined
                                      }
                                    >
                                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                                        <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-xs font-bold text-zinc-950">
                                          <MapPin
                                            className="h-3 w-3"
                                            style={{ color: accent }}
                                          />
                                          {room.name}
                                          {room.locationNote && (
                                            <span className="font-normal text-zinc-500">
                                              · {room.locationNote}
                                            </span>
                                          )}
                                        </span>
                                        {isVoted && (
                                          <span
                                            className="inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                                            style={{ backgroundColor: accent }}
                                          >
                                            <Star className="h-3 w-3 fill-current" />
                                            Voted
                                          </span>
                                        )}
                                      </div>
                                      <h3 className="text-base font-bold leading-snug text-zinc-950">
                                        {topic.title}
                                      </h3>
                                      {(topic.speakerName ||
                                        topic.speakerTagline ||
                                        safeExternalUrl(topic.speakerUrl)) && (() => {
                                        const speakerHref = safeExternalUrl(
                                          topic.speakerUrl
                                        );
                                        return (
                                          <div className="mt-1.5 space-y-0.5">
                                            <div className="flex flex-wrap items-center gap-1.5 text-xs font-medium text-zinc-600">
                                              <User className="h-3.5 w-3.5 shrink-0 text-zinc-400" />
                                              {speakerHref ? (
                                                <a
                                                  href={speakerHref}
                                                  target="_blank"
                                                  rel="noopener noreferrer"
                                                  className="inline-flex items-center gap-1 font-semibold text-zinc-700 underline decoration-zinc-300 underline-offset-2 transition hover:text-zinc-950 hover:decoration-zinc-950"
                                                >
                                                  <span>
                                                    {topic.speakerName ||
                                                      "Speaker profile"}
                                                  </span>
                                                  <ExternalLink className="h-3 w-3 shrink-0 text-zinc-400" />
                                                </a>
                                              ) : topic.speakerName ? (
                                                <span>{topic.speakerName}</span>
                                              ) : null}
                                            </div>
                                            {topic.speakerTagline && (
                                              <p className="pl-5 text-xs text-zinc-500">
                                                {topic.speakerTagline}
                                              </p>
                                            )}
                                          </div>
                                        );
                                      })()}
                                      {topic.tags.length > 0 && (
                                        <div className="mt-2.5 flex flex-wrap gap-1.5">
                                          {topic.tags.map((tag) => (
                                            <span
                                              key={tag}
                                              className="rounded-full bg-zinc-50 px-2.5 py-0.5 text-[11px] font-medium text-zinc-600 ring-1 ring-zinc-200"
                                            >
                                              {tag}
                                            </span>
                                          ))}
                                        </div>
                                      )}
                                      {(() => {
                                        const joinHref = safeExternalUrl(
                                          room.meetingUrl
                                        );
                                        const showFeedback =
                                          event.settings.allowSessionFeedback;
                                        if (!joinHref && !showFeedback) {
                                          return null;
                                        }
                                        const fb =
                                          voter.feedbackByTopicId?.[topic.id];
                                        return (
                                          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-zinc-100 pt-2.5">
                                            {joinHref && (
                                              <a
                                                href={joinHref}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg px-3 py-1 text-xs font-semibold text-white shadow-xs transition hover:opacity-90"
                                                style={{
                                                  backgroundColor: accent,
                                                }}
                                              >
                                                <Video className="h-3.5 w-3.5" />
                                                <span>Join Room</span>
                                                <ExternalLink className="h-3 w-3 opacity-80" />
                                              </a>
                                            )}
                                            {showFeedback && (
                                              <button
                                                type="button"
                                                onClick={() =>
                                                  openFeedbackModal(topic)
                                                }
                                                className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold transition ${
                                                  fb
                                                    ? "border-amber-200 bg-amber-50/80 text-amber-900 hover:bg-amber-100/80"
                                                    : "border-zinc-200 bg-white text-zinc-600 hover:border-zinc-300 hover:bg-zinc-50 hover:text-zinc-900"
                                                }`}
                                              >
                                                {fb ? (
                                                  <>
                                                    <span
                                                      aria-hidden="true"
                                                      className="text-amber-500"
                                                    >
                                                      ★
                                                    </span>
                                                    <span>
                                                      {fb.rating} · Edit
                                                      feedback
                                                    </span>
                                                  </>
                                                ) : (
                                                  <>
                                                    <Star className="h-3.5 w-3.5 text-zinc-400" />
                                                    <span>Give feedback</span>
                                                  </>
                                                )}
                                              </button>
                                            )}
                                          </div>
                                        );
                                      })()}
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>
        )}
      </main>

      {/* Quiet Footer (omitted when hideCampiBranding is enabled) */}
      {!hideBranding && (
        <footer className="border-t border-zinc-200 py-6 text-center text-xs text-zinc-500">
          Powered by{" "}
          <a
            href="https://www.campi.fyi"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-zinc-950 underline decoration-zinc-300 underline-offset-4 transition hover:decoration-zinc-950"
          >
            campi.fyi
          </a>
        </footer>
      )}

      {/* Topic Submission & Edit Modal / Mobile Bottom Sheet */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="topic-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalOpen(false);
          }}
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:max-w-lg sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-center justify-between">
              <h2
                id="topic-modal-title"
                className="text-lg font-extrabold text-zinc-950"
              >
                {editingTopic ? "Edit Your Topic" : "Propose a Topic"}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close modal"
                className="flex h-9 w-9 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleTopicSubmit} className="space-y-4">
              <div>
                <label
                  htmlFor="topic-title"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                >
                  Topic Title <span className="text-rose-500">*</span>
                </label>
                <input
                  id="topic-title"
                  type="text"
                  required
                  maxLength={140}
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  placeholder="e.g. Building Local-First Apps with SQLite"
                  className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="topic-description"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                >
                  Description
                </label>
                <textarea
                  id="topic-description"
                  rows={3}
                  maxLength={1000}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="What will attendees learn or discuss? Keep it short and inviting."
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="topic-speaker"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                  >
                    Speaker / Host Name
                  </label>
                  <input
                    id="topic-speaker"
                    type="text"
                    maxLength={80}
                    value={formSpeakerName}
                    onChange={(e) => setFormSpeakerName(e.target.value)}
                    placeholder="Your name"
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                  />
                </div>

                {!editingTopic && (
                  <div>
                    <label
                      htmlFor="topic-email"
                      className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                    >
                      Email (optional)
                    </label>
                    <input
                      id="topic-email"
                      type="email"
                      value={formSpeakerEmail}
                      onChange={(e) => setFormSpeakerEmail(e.target.value)}
                      placeholder="Avoids double-booking you"
                      className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                    />
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="topic-speaker-tagline"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                  >
                    Short bio / role (optional)
                  </label>
                  <input
                    id="topic-speaker-tagline"
                    type="text"
                    maxLength={120}
                    value={formSpeakerTagline}
                    onChange={(e) => setFormSpeakerTagline(e.target.value)}
                    placeholder="Staff Engineer · Postgres fan"
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="topic-speaker-url"
                    className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                  >
                    Profile link (optional)
                  </label>
                  <input
                    id="topic-speaker-url"
                    type="text"
                    inputMode="url"
                    maxLength={300}
                    value={formSpeakerUrl}
                    onChange={(e) => setFormSpeakerUrl(e.target.value)}
                    placeholder="https://linkedin.com/in/... or github.com/..."
                    className="min-h-[44px] w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              {event.settings.availableTags.length > 0 && (
                <div>
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zinc-600">
                    Format / Tags
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {event.settings.availableTags.map((tag) => {
                      const active = formTags.includes(tag);
                      return (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => toggleFormTag(tag)}
                          className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition ${
                            active
                              ? "text-white"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                          }`}
                          style={
                            active
                              ? { backgroundColor: accent, borderColor: accent }
                              : undefined
                          }
                        >
                          {tag}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {!editingTopic && (
                <div>
                  <span className="mb-1.5 block text-xs font-bold uppercase tracking-wider text-zinc-600">
                    Room Equipment Needed (optional)
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {ROOM_EQUIPMENT_OPTIONS.map((equip) => {
                      const active = formRoomTags.includes(equip);
                      return (
                        <button
                          key={equip}
                          type="button"
                          onClick={() => toggleFormRoomTag(equip)}
                          className={`min-h-[36px] rounded-full border px-3.5 text-xs font-semibold transition ${
                            active
                              ? "border-zinc-950 bg-zinc-950 text-white"
                              : "border-zinc-200 bg-white text-zinc-700 hover:border-zinc-300"
                          }`}
                        >
                          {equip}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {formError && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {formError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:opacity-50"
                  style={{ backgroundColor: accent }}
                >
                  {formSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  {editingTopic ? "Save Changes" : "Submit Topic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Session Feedback Modal / Mobile Bottom Sheet */}
      {feedbackTopic && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-zinc-950/50 backdrop-blur-xs sm:items-center sm:p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="feedback-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setFeedbackTopic(null);
          }}
        >
          <div className="max-h-[92vh] w-full overflow-y-auto rounded-t-3xl border border-zinc-200 bg-white p-5 shadow-2xl sm:max-w-md sm:rounded-3xl sm:p-6">
            <div className="mb-4 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2
                  id="feedback-modal-title"
                  className="text-lg font-extrabold text-zinc-950"
                >
                  Session Feedback
                </h2>
                <p className="mt-1 text-sm font-semibold leading-snug text-zinc-800">
                  {feedbackTopic.title}
                </p>
                {feedbackTopic.speakerName && (
                  <p className="mt-0.5 flex items-center gap-1 text-xs text-zinc-500">
                    <User className="h-3 w-3 text-zinc-400" />
                    <span>{feedbackTopic.speakerName}</span>
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setFeedbackTopic(null)}
                aria-label="Close feedback modal"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-100 hover:text-zinc-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleFeedbackSubmit} className="space-y-4">
              <div>
                <span className="mb-2 block text-xs font-bold uppercase tracking-wider text-zinc-600">
                  How was this session?
                </span>
                <div
                  className="flex items-center justify-between gap-1.5 rounded-2xl border border-zinc-200 bg-zinc-50 px-3 py-2.5 sm:justify-center sm:gap-2"
                  onMouseLeave={() => setFeedbackHoverRating(0)}
                >
                  {[1, 2, 3, 4, 5].map((starValue) => {
                    const activeValue = feedbackHoverRating || feedbackRating;
                    const isFilled = starValue <= activeValue;
                    return (
                      <button
                        key={starValue}
                        type="button"
                        onClick={() => setFeedbackRating(starValue)}
                        onMouseEnter={() => setFeedbackHoverRating(starValue)}
                        aria-label={`Rate ${starValue} out of 5 stars`}
                        aria-pressed={feedbackRating === starValue}
                        className="flex h-12 w-12 items-center justify-center rounded-xl transition hover:scale-105 hover:bg-amber-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 active:scale-95"
                      >
                        <Star
                          className={`h-8 w-8 transition ${
                            isFilled
                              ? "fill-amber-400 text-amber-400"
                              : "text-zinc-300"
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <p className="mt-1.5 text-center text-xs font-medium text-zinc-500">
                  {feedbackRating > 0
                    ? `${feedbackRating} out of 5 stars`
                    : "Tap a star to rate"}
                </p>
              </div>

              <div>
                <label
                  htmlFor="feedback-comment"
                  className="mb-1 block text-xs font-bold uppercase tracking-wider text-zinc-600"
                >
                  Any notes for the host? (private, optional)
                </label>
                <textarea
                  id="feedback-comment"
                  rows={3}
                  maxLength={600}
                  value={feedbackComment}
                  onChange={(e) => setFeedbackComment(e.target.value)}
                  placeholder="What stood out, or what could be better next time?"
                  className="w-full rounded-xl border border-zinc-200 bg-zinc-50 px-3.5 py-2.5 text-sm text-zinc-950 placeholder:text-zinc-400 focus:border-zinc-950 focus:bg-white focus:outline-none"
                />
                <div className="mt-1 text-right font-mono text-[11px] tabular-nums text-zinc-400">
                  {feedbackComment.length}/600
                </div>
              </div>

              {feedbackError && (
                <p className="rounded-xl bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {feedbackError}
                </p>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setFeedbackTopic(null)}
                  className="min-h-[44px] rounded-xl border border-zinc-200 px-4 text-sm font-semibold text-zinc-700 hover:bg-zinc-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={feedbackSubmitting || feedbackRating < 1}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                  style={{ backgroundColor: accent }}
                >
                  {feedbackSubmitting && (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  )}
                  Send Feedback
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 bottom-5 left-4 z-50 mx-auto max-w-md sm:left-auto"
        >
          <div
            className={`flex items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm font-semibold shadow-lg ${
              toast.tone === "success"
                ? "bg-emerald-700 text-white"
                : toast.tone === "error"
                  ? "bg-rose-700 text-white"
                  : "bg-zinc-950 text-white"
            }`}
          >
            <span>{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss"
              className="rounded-full p-1 opacity-80 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
