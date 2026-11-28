"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Loader2,
  Mail,
} from "lucide-react";
import { BrandLogo } from "@/components/ui/brand-logo";

interface MagicLinkResponse {
  ok?: boolean;
  deliveredVia?: string;
  devPreviewUrl?: string;
  error?: string;
}

function SignInForm() {
  const searchParams = useSearchParams();
  const errorParam = searchParams.get("error");
  const redirectTo = searchParams.get("redirectTo") ?? "/dashboard";

  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentState, setSentState] = useState<{
    email: string;
    deliveredVia?: string;
    devPreviewUrl?: string;
  } | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/auth/magic-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim(),
          name: name.trim() || undefined,
          redirectTo,
        }),
      });
      const data = (await res.json()) as MagicLinkResponse;

      if (!res.ok || !data.ok) {
        setError(data.error || "Could not send magic link. Please try again.");
        return;
      }

      setSentState({
        email: email.trim(),
        deliveredVia: data.deliveredVia,
        devPreviewUrl: data.devPreviewUrl,
      });
    } catch {
      setError("Network error while requesting sign-in link. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md">
      <div className="mb-8 flex flex-col items-center text-center">
        <Link href="/" className="focus:outline-none">
          <BrandLogo size="lg" />
        </Link>
        <h1 className="mt-5 text-2xl font-bold tracking-tight text-[#161614]">
          Host Sign In
        </h1>
        <p className="mt-1.5 text-sm text-stone-600">
          Enter your email and we&apos;ll send you a one-click sign-in link. No
          password needed.
        </p>
      </div>

      {errorParam === "invalid_token" && !sentState && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-amber-300/80 bg-amber-50 p-3.5 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
          <p>
            That sign-in link has expired or was already used. Request a fresh
            magic link below.
          </p>
        </div>
      )}

      <div className="rounded-xl border border-[#E5E2DC] bg-white p-6 sm:p-8">
        {sentState ? (
          <div className="text-center">
            <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full border border-[#DCE5D8] bg-[#F2F6F0] text-[#2E7D4F]">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <h2 className="mt-4 text-lg font-semibold text-[#161614]">
              Check your email
            </h2>
            <p className="mt-2 text-sm text-stone-600">
              We sent a magic sign-in link to{" "}
              <span className="font-semibold text-[#161614]">
                {sentState.email}
              </span>
              . Click the link in your inbox to open your host dashboard.
            </p>

            {sentState.devPreviewUrl && (
              <div className="mt-6 rounded-lg border border-[#E5E2DC] bg-[#FAF9F5] p-4 text-left">
                <p className="font-mono text-[11px] font-medium uppercase tracking-[0.12em] text-[#D94E28]">
                  LOCAL DEVELOPMENT MODE
                </p>
                <p className="mt-1 text-xs text-stone-600">
                  No SMTP server is configured, so your magic link is ready
                  right here:
                </p>
                <a
                  href={sentState.devPreviewUrl}
                  className="mt-3 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#161614] px-4 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800"
                >
                  Open Dev Magic Link
                  <ArrowRight className="h-4 w-4" />
                </a>
              </div>
            )}

            <button
              type="button"
              onClick={() => {
                setSentState(null);
                setError(null);
              }}
              className="mt-6 inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-[#161614]"
            >
              Use a different email
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-semibold text-stone-700"
              >
                Email address
              </label>
              <div className="relative mt-1.5">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
                <input
                  id="email"
                  type="email"
                  required
                  autoComplete="email"
                  autoFocus
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="host@example.org"
                  className="w-full rounded-lg border border-[#E5E2DC] bg-white py-2.5 pl-10 pr-3.5 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="name"
                className="block text-xs font-semibold text-stone-700"
              >
                Your name{" "}
                <span className="font-normal text-stone-400">(optional)</span>
              </label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Rivera"
                className="mt-1.5 w-full rounded-lg border border-[#E5E2DC] bg-white px-3.5 py-2.5 text-sm text-[#161614] placeholder:text-stone-400 focus:border-[#D94E28] focus:outline-none focus:ring-2 focus:ring-[#D94E28]/15"
              />
            </div>

            <button
              type="submit"
              disabled={submitting || !email.trim()}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#161614] px-4 py-2.5 text-sm font-medium text-[#FAF9F5] transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Sending link...
                </>
              ) : (
                <>
                  Send Magic Link
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          </form>
        )}
      </div>

      <div className="mt-6 text-center">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition hover:text-[#161614]"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Campi home
        </Link>
      </div>
    </div>
  );
}

export default function SignInPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#FAF9F5] px-4 py-12 text-[#161614]">
      <Suspense
        fallback={
          <div className="flex items-center gap-2 text-sm text-stone-500">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading sign-in...
          </div>
        }
      >
        <SignInForm />
      </Suspense>
    </main>
  );
}
