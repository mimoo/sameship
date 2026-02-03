"use client";

import { useEffect, useState } from "react";
import { CALLSIGN_KEY, ensureGuestId } from "@/lib/guest";

export default function NicknameGate({ children }: { children: React.ReactNode }) {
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
      <main style={{ padding: "64px 8vw" }}>
        <div className="panel" style={{ maxWidth: 560 }}>
          <div className="panel-header">
            <span className="panel-title">Booting</span>
          </div>
          <p style={{ color: "var(--muted)" }}>Calibrating ship systems...</p>
        </div>
      </main>
    );
  }

  if (!callsign) {
    return (
      <main style={{ padding: "64px 8vw" }}>
        <div className="panel" style={{ maxWidth: 640 }}>
          <div className="panel-header">
            <span className="panel-title">Callsign required</span>
            <span className="badge">Guest mode</span>
          </div>
          <p style={{ color: "var(--muted)" }}>
            Set a nickname to hop aboard. This keeps the crew list readable while
            we iterate on auth.
          </p>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const form = event.currentTarget;
              const input = form.elements.namedItem("callsign") as HTMLInputElement | null;
              if (!input) return;
              const trimmed = input.value.trim();
              if (!trimmed) return;
              localStorage.setItem(CALLSIGN_KEY, trimmed);
              ensureGuestId();
              setCallsign(trimmed);
            }}
            style={{ display: "grid", gap: 12 }}
          >
            <input
              name="callsign"
              placeholder="e.g. Nova, Drift, Echo"
              style={{
                padding: "12px 14px",
                borderRadius: 12,
                border: "1px solid rgba(82, 214, 255, 0.3)",
                background: "rgba(5, 10, 24, 0.8)",
                color: "var(--text)",
                fontFamily: "var(--font-body)"
              }}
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
