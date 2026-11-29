import type { Metadata } from "next";
import { createDemoEventState } from "@/lib/demo-data";
import { generateQrSvg } from "@/lib/qr";
import { ProjectorDisplay } from "@/components/public/projector-display";

export const metadata: Metadata = {
  title: "Projector Display Demo",
  description: "Live big-screen projector view demo for Campi.",
  robots: { index: false, follow: false },
};

export default async function DemoDisplayPage() {
  const baseUrl = (process.env.APP_URL || "https://www.campi.fyi").replace(/\/+$/, "");
  const svg = await generateQrSvg(`${baseUrl}/demo`);
  const qrDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

  return (
    <ProjectorDisplay
      initialState={createDemoEventState()}
      demoMode
      qrDataUrl={qrDataUrl}
    />
  );
}
