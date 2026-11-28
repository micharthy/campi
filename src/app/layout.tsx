import type { Metadata } from "next";
import "./globals.css";

const appUrl = process.env.APP_URL || "https://www.campi.fyi";

export const metadata: Metadata = {
  metadataBase: new URL(appUrl),
  alternates: {
    canonical: "/",
  },
  title: {
    default: "Campi — Open-Source Barcamp Voting & Scheduling",
    template: "%s · Campi",
  },
  description:
    "Run Barcamp unconferences on campi.fyi: collect session proposals weeks ahead or live, let attendees vote via QR code, and build the schedule matched to room sizes.",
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
      "Collect Barcamp session pitches, let attendees vote via QR code, and match the most popular sessions to your largest rooms.",
  },
  twitter: {
    card: "summary_large_image",
    title: "Campi — Open-Source Barcamp Voting & Scheduling",
    description:
      "Collect session proposals, let attendees vote via QR code, and build your Barcamp schedule matched to room sizes.",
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
        className="min-h-screen font-sans bg-zinc-50 text-zinc-950"
      >
        {children}
      </body>
    </html>
  );
}
