import type { Metadata } from "next";
import "./globals.css";

const appUrl = process.env.APP_URL || "https://campi.fyi";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  title: {
    default: "Campi — Open-Source Barcamp Voting & Scheduling",
    template: "%s · Campi",
  },
  description:
    "Run effortless Barcamp unconferences on campi.fyi: collect session proposals weeks ahead or live, let attendees vote via QR code, and auto-build conflict-aware schedules matched to room sizes.",
  keywords: [
    "barcamp",
    "unconference",
    "session voting",
    "schedule generator",
    "open source",
    "campi",
  ],
  openGraph: {
    type: "website",
    url: appUrl,
    siteName: "Campi",
    title: "Campi — Open-Source Barcamp Voting & Scheduling",
    description:
      "Turn Barcamp session pitches into a conflict-free schedule matched to room capacities in minutes.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Campi — Open-Source Barcamp Voting & Scheduling",
    description:
      "Collect session proposals, let attendees vote via QR code, and auto-build conflict-aware Barcamp schedules.",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        suppressHydrationWarning
        className="min-h-screen font-sans bg-slate-50 text-slate-900"
      >
        {children}
      </body>
    </html>
  );
}
