import { describe, expect, it } from "vitest";
import {
  computeEventEffectiveState,
  getEventPhase,
  isSubmissionsEffectivelyOpen,
  isVotingEffectivelyOpen,
  type EventStateInput,
} from "@/lib/event-state";
import { DEFAULT_EVENT_SETTINGS, type EventSettings } from "@/lib/settings";

function makeEvent(
  overrides: Partial<EventStateInput> = {},
  settingOverrides: Partial<EventSettings> = {}
): EventStateInput {
  return {
    settings: {
      ...DEFAULT_EVENT_SETTINGS,
      ...settingOverrides,
    },
    submissionsOpen: true,
    submissionsCloseAt: null,
    votingOpen: false,
    votingClosesAt: null,
    schedulePublished: false,
    ...overrides,
  };
}

describe("event-state phase engine", () => {
  const now = new Date("2026-06-01T12:00:00.000Z");
  const past = new Date("2026-06-01T11:30:00.000Z");
  const future = new Date("2026-06-01T12:30:00.000Z");

  describe("submissions availability", () => {
    it("closes submissions when allowAttendeeSubmissions is false", () => {
      const event = makeEvent(
        { submissionsOpen: true },
        { allowAttendeeSubmissions: false }
      );
      expect(isSubmissionsEffectivelyOpen(event, now)).toBe(false);
    });

    it("closes submissions when submissionsCloseAt has expired", () => {
      const expired = makeEvent({ submissionsOpen: true, submissionsCloseAt: past });
      const active = makeEvent({ submissionsOpen: true, submissionsCloseAt: future });
      const exactBoundary = makeEvent({
        submissionsOpen: true,
        submissionsCloseAt: now.toISOString(),
      });

      expect(isSubmissionsEffectivelyOpen(expired, now)).toBe(false);
      expect(isSubmissionsEffectivelyOpen(exactBoundary, now)).toBe(false);
      expect(isSubmissionsEffectivelyOpen(active, now)).toBe(true);
    });
  });

  describe("votingAvailability: after_submissions", () => {
    it("blocks voting while submissions are still open", () => {
      const event = makeEvent(
        { submissionsOpen: true, votingOpen: true },
        { votingAvailability: "after_submissions" }
      );

      expect(isSubmissionsEffectivelyOpen(event, now)).toBe(true);
      expect(isVotingEffectivelyOpen(event, now)).toBe(false);
      expect(getEventPhase(event, now)).toBe("submissions");
    });

    it("opens voting once submissionsCloseAt expires and votingOpen is true", () => {
      const event = makeEvent(
        {
          submissionsOpen: true,
          submissionsCloseAt: past,
          votingOpen: true,
          votingClosesAt: future,
        },
        { votingAvailability: "after_submissions" }
      );

      expect(isSubmissionsEffectivelyOpen(event, now)).toBe(false);
      expect(isVotingEffectivelyOpen(event, now)).toBe(true);
      expect(getEventPhase(event, now)).toBe("voting");
    });

    it("transitions to scheduling when voting timer expires", () => {
      const event = makeEvent(
        {
          submissionsOpen: false,
          votingOpen: true,
          votingClosesAt: past,
        },
        { votingAvailability: "after_submissions" }
      );

      expect(isVotingEffectivelyOpen(event, now)).toBe(false);
      expect(getEventPhase(event, now)).toBe("scheduling");
    });
  });

  describe("votingAvailability: always_open", () => {
    it("allows voting while submissions are open even if votingOpen flag is false", () => {
      const event = makeEvent(
        { submissionsOpen: true, votingOpen: false },
        { votingAvailability: "always_open" }
      );

      expect(isSubmissionsEffectivelyOpen(event, now)).toBe(true);
      expect(isVotingEffectivelyOpen(event, now)).toBe(true);
      expect(getEventPhase(event, now)).toBe("submissions_and_voting");
    });

    it("respects expired votingClosesAt even in always_open mode", () => {
      const event = makeEvent(
        {
          submissionsOpen: true,
          votingOpen: true,
          votingClosesAt: past,
        },
        { votingAvailability: "always_open" }
      );

      expect(isSubmissionsEffectivelyOpen(event, now)).toBe(true);
      expect(isVotingEffectivelyOpen(event, now)).toBe(false);
      expect(getEventPhase(event, now)).toBe("submissions");
    });

    it("keeps voting open when submissions are closed and votingOpen is true", () => {
      const event = makeEvent(
        { submissionsOpen: false, votingOpen: true },
        { votingAvailability: "always_open" }
      );

      expect(isVotingEffectivelyOpen(event, now)).toBe(true);
      expect(getEventPhase(event, now)).toBe("voting");
    });
  });

  describe("votingAvailability: manual", () => {
    it("opens both submissions and voting when both flags are true", () => {
      const event = makeEvent(
        { submissionsOpen: true, votingOpen: true },
        { votingAvailability: "manual" }
      );

      const state = computeEventEffectiveState(event, now);
      expect(state).toEqual({
        phase: "submissions_and_voting",
        submissionsOpen: true,
        votingOpen: true,
      });
    });

    it("keeps voting closed when votingOpen is false", () => {
      const event = makeEvent(
        { submissionsOpen: false, votingOpen: false },
        { votingAvailability: "manual" }
      );

      const state = computeEventEffectiveState(event, now);
      expect(state).toEqual({
        phase: "scheduling",
        submissionsOpen: false,
        votingOpen: false,
      });
    });

    it("closes voting when votingClosesAt has expired", () => {
      const event = makeEvent(
        { submissionsOpen: false, votingOpen: true, votingClosesAt: past },
        { votingAvailability: "manual" }
      );

      expect(isVotingEffectivelyOpen(event, now)).toBe(false);
      expect(getEventPhase(event, now)).toBe("scheduling");
    });
  });

  describe("schedulePublished override", () => {
    it("returns published phase regardless of open submission or voting flags", () => {
      const event = makeEvent(
        {
          submissionsOpen: true,
          votingOpen: true,
          schedulePublished: true,
        },
        { votingAvailability: "always_open" }
      );

      const state = computeEventEffectiveState(event, now);
      expect(state.phase).toBe("published");
    });
  });
});
