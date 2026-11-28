import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { loadPublicEventState } from "@/lib/event-queries";
import { ProjectorDisplay } from "@/components/public/projector-display";

export const dynamic = "force-dynamic";

interface PageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const state = await loadPublicEventState(slug, null);

  if (!state) {
    return { title: "Display Not Found — Campi" };
  }

  return {
    title: `${state.event.title} · Big Screen — Campi`,
    description: `Live projector display for ${state.event.title}.`,
  };
}

export default async function ProjectorDisplayPage({ params }: PageProps) {
  const { slug } = await params;
  const initialState = await loadPublicEventState(slug, null);

  if (!initialState) {
    notFound();
  }

  return <ProjectorDisplay initialState={initialState} />;
}
