import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

export const metadata: Metadata = {
  title: "Imprint",
  description: "Legal notice and imprint (Impressum gemäß § 5 DDG) for Campi.",
};

export default function ImprintPage() {
  const name = process.env.IMPRINT_NAME || "Michael McCarthy";
  const address =
    process.env.IMPRINT_ADDRESS || "Pfarrstr. 130, 10317 Berlin, Germany";
  const email = process.env.IMPRINT_EMAIL || "contact@campi.fyi";

  return (
    <div className="min-h-screen bg-zinc-50 text-zinc-950">
      <header className="border-b border-zinc-200 bg-white">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-4 sm:px-6">
          <Link href="/" className="focus:outline-none">
            <BrandLogo size="sm" />
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-600 transition hover:text-zinc-950"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Campi
          </Link>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
        <div className="rounded-2xl border border-zinc-200 bg-white p-6 shadow-xs sm:p-10">
          <p className="font-mono text-xs font-semibold uppercase tracking-wider text-blue-600">
            Legal Notice · Impressum
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-zinc-950">
            Imprint
          </h1>
          <p className="mt-2 text-sm text-zinc-500">
            Information pursuant to § 5 DDG (Digitale-Dienste-Gesetz).
          </p>

          <div className="mt-8 space-y-6 text-sm leading-relaxed text-zinc-700">
            <section>
              <h2 className="text-base font-bold text-zinc-950">Operator</h2>
              <p className="mt-2 whitespace-pre-line">
                {name}
                {"\n"}
                {address}
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">Contact</h2>
              <p className="mt-2">
                Email:{" "}
                <a
                  href={`mailto:${email}`}
                  className="font-medium text-blue-600 hover:underline"
                >
                  {email}
                </a>
              </p>
              <p className="mt-1">
                Source code &amp; issue tracker:{" "}
                <a
                  href="https://github.com/micharthy/campi"
                  target="_blank"
                  rel="noreferrer"
                  className="font-medium text-blue-600 hover:underline"
                >
                  github.com/micharthy/campi
                </a>
              </p>
            </section>

            <section>
              <h2 className="text-base font-bold text-zinc-950">
                Responsibility for Content
              </h2>
              <p className="mt-2">
                Campi is an open-source platform (MIT License) for organizing
                Barcamp unconferences. Event hosts are responsible for the
                session topics, descriptions, and branding they publish for
                their respective events. If you notice unlawful or abusive
                content, please report it via the contact email above so it can
                be reviewed and removed promptly.
              </p>
            </section>
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between text-xs text-zinc-500">
          <span>campi.fyi</span>
          <Link href="/privacy" className="font-medium text-zinc-700 hover:text-blue-600">
            Privacy Policy →
          </Link>
        </div>
      </main>
    </div>
  );
}
