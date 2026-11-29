import { notFound, redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/auth";
import { loadHostEventDetail } from "@/lib/event-queries";
import { EventConsole } from "@/components/host/event-console";

export const dynamic = "force-dynamic";

interface EventConsolePageProps {
  params: Promise<{ eventId: string }>;
}

export default async function EventConsolePage({
  params,
}: EventConsolePageProps) {
  const { eventId } = await params;
  const host = await getCurrentHost();
  if (!host) {
    redirect(
      `/auth/signin?redirectTo=${encodeURIComponent(`/dashboard/events/${eventId}`)}`
    );
  }

  const event = await loadHostEventDetail(eventId, host.id, host.email);
  if (!event) {
    notFound();
  }

  return <EventConsole initialEvent={event} />;
}
