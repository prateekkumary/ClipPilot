import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#07070b] px-5 text-center">
      <div className="page-grid absolute inset-0" />
      <div className="absolute left-1/2 top-1/2 size-[400px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-violet-600/10 blur-[120px]" />
      <div className="relative">
        <Logo className="justify-center" />
        <div className="mt-10 text-[110px] font-semibold leading-none tracking-[-0.08em] text-white/[0.05]">
          404
        </div>
        <Sparkles className="mx-auto -mt-12 size-8 text-violet-400" />
        <h1 className="mt-7 text-2xl font-semibold">This clip has left the timeline</h1>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-6 text-slate-600">
          The page you’re looking for doesn’t exist or may have moved.
        </p>
        <Button asChild className="mt-7">
          <Link href="/dashboard">
            <ArrowLeft className="size-4" />
            Back to dashboard
          </Link>
        </Button>
      </div>
    </main>
  );
}
