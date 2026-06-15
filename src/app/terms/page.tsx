import Link from "next/link";
import { Logo } from "@/components/logo";

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#08080d] px-5 py-10 text-slate-300">
      <div className="mx-auto max-w-3xl">
        <Logo />
        <h1 className="mt-12 text-3xl font-semibold text-white">
          Terms of Service
        </h1>
        <p className="mt-2 text-xs text-slate-600">Effective June 13, 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-7 text-slate-400">
          <p>
            You must have the rights and permissions required to process and
            publish all content submitted to ClipFlow AI.
          </p>
          <p>
            You are responsible for reviewing generated clips, captions,
            metadata, schedules, and platform settings before publication.
          </p>
          <p>
            External services such as YouTube, TikTok, Instagram, OpenAI,
            storage, and payment providers are also governed by their own terms.
          </p>
          <p>
            Service availability, limits, and paid features depend on the plan
            and infrastructure configured for your deployment.
          </p>
        </div>
        <Link href="/" className="mt-10 inline-block text-sm text-violet-400">
          Return to ClipFlow AI
        </Link>
      </div>
    </main>
  );
}
