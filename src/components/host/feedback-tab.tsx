"use client";

import { MessageSquareText, Star } from "lucide-react";
import type { HostEventDetailDTO } from "@/lib/api-types";

interface FeedbackTabProps {
  event: HostEventDetailDTO;
}

function StarRating({
  rating,
  size = "sm",
}: {
  rating: number;
  size?: "sm" | "md";
}) {
  const filledCount = Math.round(rating);
  const iconClass = size === "md" ? "h-4 w-4" : "h-3.5 w-3.5";

  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`${rating.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((star) => (
        <Star
          key={star}
          className={`${iconClass} ${
            star <= filledCount
              ? "fill-amber-400 text-amber-400"
              : "fill-zinc-100 text-zinc-300"
          }`}
        />
      ))}
    </span>
  );
}

function formatCommentDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

export function FeedbackTab({ event }: FeedbackTabProps) {
  const { totalResponses, averageRating, byTopic } = event.feedbackSummary;
  const sessionsRated = byTopic.length;

  return (
    <div className="space-y-6">
      {/* Summary Strip */}
      <section className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-zinc-500">Total Responses</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-950">
            {totalResponses}
          </p>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-zinc-500">
            Overall Average Rating
          </p>
          <div className="mt-1.5 flex items-center gap-2.5">
            {averageRating !== null ? (
              <>
                <span className="font-mono text-2xl font-bold tabular-nums text-zinc-950">
                  {averageRating.toFixed(1)}{" "}
                  <span className="text-sm font-medium text-zinc-400">
                    / 5.0
                  </span>
                </span>
                <StarRating rating={averageRating} size="md" />
              </>
            ) : (
              <span className="font-mono text-2xl font-bold text-zinc-300">
                &mdash;
              </span>
            )}
          </div>
        </div>

        <div className="rounded-xl border border-zinc-200 bg-white p-4 sm:p-5">
          <p className="text-xs font-medium text-zinc-500">Sessions Rated</p>
          <p className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-zinc-950">
            {sessionsRated}
          </p>
        </div>
      </section>

      {/* Empty State or Session Breakdown */}
      {totalResponses === 0 ? (
        <section className="rounded-xl border border-zinc-200 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-600">
            <MessageSquareText className="h-5 w-5" />
          </div>
          <h2 className="mt-4 text-base font-semibold text-zinc-950">
            No session feedback yet
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-zinc-500">
            Attendees can rate sessions and leave private host feedback on{" "}
            <span className="font-mono text-xs text-zinc-700">
              /e/{event.slug}
            </span>{" "}
            once the schedule is published and{" "}
            <span className="font-medium text-zinc-700">
              Attendee Session Feedback
            </span>{" "}
            is enabled in Settings.
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2 text-xs">
            <span
              className={`inline-flex items-center rounded-md px-2.5 py-1 font-medium ring-1 ring-inset ${
                event.schedulePublished
                  ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                  : "bg-zinc-100 text-zinc-600 ring-zinc-200"
              }`}
            >
              {event.schedulePublished
                ? "Schedule published"
                : "Schedule not published yet"}
            </span>
            <span
              className={`inline-flex items-center rounded-md px-2.5 py-1 font-medium ring-1 ring-inset ${
                event.settings.allowSessionFeedback
                  ? "bg-blue-50 text-blue-700 ring-blue-200"
                  : "bg-zinc-100 text-zinc-600 ring-zinc-200"
              }`}
            >
              {event.settings.allowSessionFeedback
                ? "Feedback enabled"
                : "Feedback disabled in Settings"}
            </span>
          </div>
        </section>
      ) : (
        <section className="space-y-4">
          {byTopic.map((topic) => {
            const writtenComments = topic.comments.filter(
              (c) => c.comment.trim().length > 0
            );

            return (
              <article
                key={topic.topicId}
                className="rounded-xl border border-zinc-200 bg-white p-5"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <h3 className="text-sm font-semibold text-zinc-950 sm:text-base">
                      {topic.topicTitle}
                    </h3>
                    {topic.speakerName && (
                      <p className="mt-0.5 text-xs text-zinc-500">
                        {topic.speakerName}
                      </p>
                    )}
                  </div>

                  <div className="flex shrink-0 items-center gap-2.5 rounded-lg border border-zinc-200 bg-zinc-50 px-3 py-1.5">
                    <StarRating rating={topic.averageRating} />
                    <span className="font-mono text-sm font-bold tabular-nums text-zinc-950">
                      {topic.averageRating.toFixed(1)}
                    </span>
                    <span className="h-3.5 w-px bg-zinc-200" />
                    <span className="font-mono text-xs tabular-nums text-zinc-500">
                      {topic.count}{" "}
                      {topic.count === 1 ? "response" : "responses"}
                    </span>
                  </div>
                </div>

                {writtenComments.length > 0 ? (
                  <ul className="mt-4 space-y-2.5 border-t border-zinc-100 pt-4">
                    {writtenComments.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-lg border border-zinc-200/80 bg-zinc-50/70 px-3.5 py-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <StarRating rating={item.rating} />
                            <span className="font-mono text-xs font-semibold tabular-nums text-zinc-700">
                              {item.rating}.0
                            </span>
                          </div>
                          {item.createdAt && (
                            <span className="font-mono text-[11px] text-zinc-400">
                              {formatCommentDate(item.createdAt)}
                            </span>
                          )}
                        </div>
                        <p className="mt-2 whitespace-pre-wrap text-sm text-zinc-700">
                          {item.comment}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 border-t border-zinc-100 pt-3 text-xs text-zinc-400">
                    Star ratings only — no written comments for this session.
                  </p>
                )}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
