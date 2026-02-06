"use client";

import { useEffect, useState } from "react";
import { CALLSIGN_KEY, ensureGuestId } from "@/lib/guest";

export default function NicknameGate({
  children,
}: {
  children: React.ReactNode;
}) {
  const [callsign, setCallsign] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const existing = localStorage.getItem(CALLSIGN_KEY);
    setCallsign(existing);
    if (existing) {
      ensureGuestId();
    }
    setReady(true);
  }, []);

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8">
        <div className="panel w-full max-w-md">
          <div className="panel-header">
            <span className="panel-title">Booting</span>
          </div>
          <p className="text-[#b5c0e6] text-sm">Calibrating ship systems...</p>
        </div>
      </main>
    );
  }

  if (!callsign) {
    return (
      <main className="flex min-h-screen items-center justify-center p-8">
        <div className="panel w-full max-w-lg">
          <div className="panel-header">
            <span className="panel-title">Callsign required</span>
            <span className="badge">Guest mode</span>
          </div>
          <p className="mt-0 mb-4 text-[#b5c0e6] text-sm leading-relaxed">
            Set a nickname to hop aboard. This keeps the crew list readable
            while we iterate on auth.
          </p>
          <form
            className="grid gap-3"
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const input = form.elements.namedItem(
                "callsign"
              ) as HTMLInputElement | null;
              if (!input) {
                return;
              }
              const trimmed = input.value.trim();
              if (!trimmed) {
                return;
              }
              localStorage.setItem(CALLSIGN_KEY, trimmed);
              ensureGuestId();
              setCallsign(trimmed);
            }}
          >
            <input
              className="rounded-xl border border-[#00d9ff]/30 bg-[#050a18]/80 px-3.5 py-3 font-[family-name:var(--font-body)] text-[#f6f8ff] placeholder-[#b5c0e6]/50 outline-none transition-colors focus:border-[#00d9ff]/60 focus:ring-1 focus:ring-[#00d9ff]/30"
              name="callsign"
              placeholder="e.g. Nova, Drift, Echo"
            />
            <button className="button" type="submit">
              Board ship
            </button>
          </form>
        </div>
      </main>
    );
  }

  return <>{children}</>;
}
