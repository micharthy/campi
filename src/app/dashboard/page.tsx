import { redirect } from "next/navigation";
import { getCurrentHost } from "@/lib/auth";
import { loadHostEventSummaries } from "@/lib/event-queries";
import { DashboardClient } from "@/components/host/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const host = await getCurrentHost();
  if (!host) {
    redirect("/auth/signin?redirectTo=/dashboard");
  }

  const initialEvents = await loadHostEventSummaries(host.id, host.email);

  return (
    <DashboardClient
      host={{
        id: host.id,
        email: host.email,
        name: host.name,
      }}
      initialEvents={initialEvents}
    />
  );
}
