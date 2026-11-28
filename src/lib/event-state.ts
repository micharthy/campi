import type { EventPhase } from "@/lib/api-types";
import type { EventSettings } from "@/lib/settings";

export interface EventStateInput {
  settings: EventSettings;
  submissionsOpen: boolean;
  submissionsCloseAt: Date | string | null;
  votingOpen: boolean;
  votingClosesAt: Date | string | null;
  schedulePublished: boolean;
}

function isExpired(closeAt: Date | string | null, now: Date): boolean {
  if (!closeAt) return false;
  const target = closeAt instanceof Date ? closeAt : new Date(closeAt);
  if (Number.isNaN(target.getTime())) return false;
  return target.getTime() <= now.getTime();
}

export function isSubmissionsEffectivelyOpen(
  event: EventStateInput,
  now: Date = new Date()
): boolean {
  if (!event.settings.allowAttendeeSubmissions || !event.submissionsOpen) {
    return false;
  }
  if (isExpired(event.submissionsCloseAt, now)) {
    return false;
  }
  return true;
}

export function isVotingEffectivelyOpen(
  event: EventStateInput,
  now: Date = new Date()
): boolean {
  if (isExpired(event.votingClosesAt, now)) {
    return false;
  }

  const availability = event.settings.votingAvailability;
  if (availability === "always_open") {
    return event.votingOpen || isSubmissionsEffectivelyOpen(event, now);
  }

  if (availability === "after_submissions") {
    if (isSubmissionsEffectivelyOpen(event, now)) {
      return false;
    }
    return event.votingOpen;
  }

  // "manual"
  return event.votingOpen;
}

export function getEventPhase(
  event: EventStateInput,
  now: Date = new Date()
): EventPhase {
  if (event.schedulePublished) {
    return "published";
  }

  const subOpen = isSubmissionsEffectivelyOpen(event, now);
  const voteOpen = isVotingEffectivelyOpen(event, now);

  if (subOpen && voteOpen) {
    return "submissions_and_voting";
  }
  if (subOpen) {
    return "submissions";
  }
  if (voteOpen) {
    return "voting";
  }
  return "scheduling";
}

export function computeEventEffectiveState(
  event: EventStateInput,
  now: Date = new Date()
): { phase: EventPhase; submissionsOpen: boolean; votingOpen: boolean } {
  const submissionsOpen = isSubmissionsEffectivelyOpen(event, now);
  const votingOpen = isVotingEffectivelyOpen(event, now);
  const phase = getEventPhase(event, now);
  return { phase, submissionsOpen, votingOpen };
}
