import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Clock } from "lucide-react";
import { loadPublicEventState } from "@/lib/event-queries";
import { ProjectorDisplay } from "@/components/public/projector-display";
import { BrandLogo } from "@/components/ui/brand-logo";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const state = await loadPublicEventState(slug, null);

  if (!state) {
    return { title: "Display Not Found — Campi", robots: { index: false, follow: false } };
  }

  return {
    title: `${state.event.title} · Big Screen`,
    description: `Live projector display for ${state.event.title}.`,
    robots: { index: false, follow: false },
  };
}

export default async function ProjectorDisplayPage({ params }: PageProps) {
  const { slug } = await params;
  const initialState = await loadPublicEventState(slug, null);

  if (!initialState) {
    notFound();
  }

  if (initialState.event.settings.visibility === "draft") {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-zinc-950 px-6 text-center text-zinc-50">
        {!initialState.event.settings.hideCampiBranding && (
          <div className="mb-8">
            <BrandLogo size="md" variant="dark" />
          </div>
        )}
        <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-900 text-zinc-400">
          <Clock className="h-6 w-6" />
        </div>
        <h1 className="mt-5 text-3xl font-bold tracking-tight">
          {initialState.event.title}
        </h1>
        <p className="mt-3 max-w-md text-base text-zinc-400">
          This event is currently in draft mode. Switch visibility to Unlisted or
          Public in the Host Console to display it here.
        </p>
      </div>
    );
  }

  return <ProjectorDisplay initialState={initialState} />;
}
