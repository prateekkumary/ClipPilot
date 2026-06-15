import Link from "next/link";
import { Logo } from "@/components/logo";

export default function PrivacyPage() {
  return (
    <main className="min-h-screen bg-[#08080d] px-5 py-10 text-slate-300">
      <div className="mx-auto max-w-3xl">
        <Logo />
        <h1 className="mt-12 text-3xl font-semibold text-white">
          Privacy Policy
        </h1>
        <p className="mt-2 text-xs text-slate-600">Effective June 13, 2026</p>
        <div className="mt-8 space-y-6 text-sm leading-7 text-slate-400">
          <p>
            ClipFlow AI stores account, workspace, connected-channel, generated
            clip, schedule, and analytics data needed to provide the service.
          </p>
          <p>
            OAuth tokens are encrypted before database storage. Passwords are
            stored only as salted hashes. Deployment secrets must be kept in an
            encrypted secret manager.
          </p>
          <p>
            Content may be sent to configured media, AI, storage, and social
            platform providers to complete requested workflows.
          </p>
          <p>
            Workspace owners are responsible for establishing retention,
            deletion, backup, and data-subject request procedures for their
            deployment and jurisdiction.
          </p>
        </div>
        <Link href="/" className="mt-10 inline-block text-sm text-violet-400">
          Return to ClipFlow AI
        </Link>
      </div>
    </main>
  );
}
