"use client";

\"use client\";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { CALLSIGN_KEY, ensureGuestId } from "@/lib/guest";

export default function CallsignEntry() {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [saved, setSaved] = useState<string | null>(null);

  useEffect(() => {
    const existing = localStorage.getItem(CALLSIGN_KEY);
    if (existing) {
      setSaved(existing);
      setValue(existing);
    }
  }, []);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) return;
    localStorage.setItem(CALLSIGN_KEY, trimmed);
    ensureGuestId();
    setSaved(trimmed);
    router.push("/app");
  };

  return (
    <form onSubmit={handleSubmit} style={{ display: "grid", gap: 12 }}>
      <label style={{ display: "grid", gap: 6 }}>
        <span className="kicker">Choose a callsign</span>
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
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
      </label>
      <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
        <button className="button" type="submit">
          {saved ? "Re-enter ship" : "Enter ship"}
        </button>
        {saved && <span className="tag">Current: {saved}</span>}
      </div>
    </form>
  );
}
