import type { Metadata } from "next";
import { createDemoEventState } from "@/lib/demo-data";
import { AttendeeApp } from "@/components/public/attendee-app";

export const metadata: Metadata = {
  title: "Live Demo",
  description:
    "Try Campi's interactive Barcamp attendee experience: vote on sessions, propose topics, browse the live schedule, and submit session feedback.",
  alternates: {
    canonical: "/demo",
  },
};

export default function DemoPage() {
  return <AttendeeApp initialState={createDemoEventState()} demoMode />;
}
