"use client";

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
    if (!trimmed) {
      return;
    }
    localStorage.setItem(CALLSIGN_KEY, trimmed);
    ensureGuestId();
    setSaved(trimmed);
    router.push("/app");
  };

  return (
    <form className="grid gap-3" onSubmit={handleSubmit}>
      <label className="grid gap-1.5">
        <span className="font-[family-name:var(--font-display)] text-[#b5c0e6] text-xs uppercase tracking-[0.2em]">
          Choose a callsign
        </span>
        <input
          className="rounded-xl border border-[#00d9ff]/30 bg-[#050a18]/80 px-3.5 py-3 font-[family-name:var(--font-body)] text-[#f6f8ff] placeholder-[#b5c0e6]/50 outline-none transition-colors focus:border-[#00d9ff]/60 focus:ring-1 focus:ring-[#00d9ff]/30"
          onChange={(event) => setValue(event.target.value)}
          placeholder="e.g. Nova, Drift, Echo"
          value={value}
        />
      </label>
      <div className="flex items-center gap-3">
        <button className="button" type="submit">
          {saved ? "Re-enter ship" : "Enter ship"}
        </button>
        {saved && (
          <span className="rounded-full border border-[#00d9ff]/25 px-2.5 py-1.5 text-[#b5c0e6] text-xs">
            Current: {saved}
          </span>
        )}
      </div>
    </form>
  );
}
