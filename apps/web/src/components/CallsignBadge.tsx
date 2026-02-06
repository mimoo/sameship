"use client";

import { useEffect, useState } from "react";
import { CALLSIGN_KEY } from "@/lib/guest";

export default function CallsignBadge() {
  const [callsign, setCallsign] = useState<string | null>(null);

  useEffect(() => {
    setCallsign(localStorage.getItem(CALLSIGN_KEY));
  }, []);

  if (!callsign) {
    return null;
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/30 bg-[#00d9ff]/10 px-3 py-1.5 font-medium text-[#f6f8ff] text-xs">
      <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ffcc]" />
      {callsign}
    </span>
  );
}
