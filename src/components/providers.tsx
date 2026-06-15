"use client";

import { Toaster } from "sonner";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        toastOptions={{
          className:
            "!border-white/10 !bg-[#15151f]/95 !text-slate-100 !shadow-2xl !backdrop-blur-xl",
        }}
      />
    </>
  );
}
