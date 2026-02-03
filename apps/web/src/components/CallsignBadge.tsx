"use client";

import { useEffect, useState } from "react";
import { CALLSIGN_KEY } from "@/lib/guest";

export default function CallsignBadge() {
  const [callsign, setCallsign] = useState<string | null>(null);

  useEffect(() => {
    setCallsign(localStorage.getItem(CALLSIGN_KEY));
  }, []);

  if (!callsign) return null;

  return <span className="badge">Callsign: {callsign}</span>;
}
