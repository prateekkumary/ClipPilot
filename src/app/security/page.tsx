import Link from "next/link";
import { Logo } from "@/components/logo";

export default function SecurityPage() {
  return (
    <main className="min-h-screen bg-[#08080d] px-5 py-10 text-slate-300">
      <div className="mx-auto max-w-3xl">
        <Logo />
        <h1 className="mt-12 text-3xl font-semibold text-white">Security</h1>
        <div className="mt-8 space-y-6 text-sm leading-7 text-slate-400">
          <p>
            Production mode requires strong authentication and encryption
            secrets, PostgreSQL, distributed rate limiting, an authenticated
            media worker, and an authenticated job scheduler.
          </p>
          <p>
            OAuth tokens are encrypted with AES-256-GCM. Passwords are hashed
            with bcrypt. Mutation APIs enforce authentication, workspace scope,
            request validation, same-origin checks, and rate limits.
          </p>
          <p>
            Report suspected vulnerabilities privately to the security contact
            configured by the operator of this deployment.
          </p>
        </div>
        <Link href="/" className="mt-10 inline-block text-sm text-violet-400">
          Return to ClipFlow AI
        </Link>
      </div>
    </main>
  );
}
