"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  demoCrew,
  demoMap,
  isAudible,
  mapFromApi,
  type CrewMember,
  type ShipMap
} from "@/lib/map";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import HearingLists from "@/components/HearingLists";
import ShipMap from "@/components/ShipMap";

const LOCAL_STATE_KEY = "sameship:local";
const AUDIO_STATE_KEY = "sameship:audio";

const getPresenceUrl = () => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4001";
  if (base.startsWith("http")) {
    return `${base.replace("http", "ws")}/presence`;
  }
  return base;
};

const readLocalState = () => {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(LOCAL_STATE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as {
      id?: string;
      name?: string;
      roomId?: string;
      x?: number;
      y?: number;
    };
  } catch {
    return null;
  }
};

const readAudioState = () => {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(AUDIO_STATE_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as { micEnabled?: boolean; deafened?: boolean };
  } catch {
    return null;
  }
};

export default function WidgetShell() {
  const [shipMap, setShipMap] = useState<ShipMap>(demoMap);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [presenceStatus, setPresenceStatus] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [callsign, setCallsign] = useState<string | null>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [localRoomId, setLocalRoomId] = useState(demoMap.rooms[0]?.id ?? "");
  const [localPosition, setLocalPosition] = useState({
    x: (demoMap.rooms[0]?.x ?? 1) + 1,
    y: (demoMap.rooms[0]?.y ?? 1) + 1
  });
  const [micEnabled, setMicEnabled] = useState(true);
  const [deafened, setDeafened] = useState(false);

  useEffect(() => {
    const local = readLocalState();
    if (local?.roomId) setLocalRoomId(local.roomId);
    if (typeof local?.x === "number" && typeof local?.y === "number") {
      setLocalPosition({ x: local.x, y: local.y });
    }
    if (local?.name) setCallsign(local.name);
    if (local?.id) setGuestId(local.id);

    setCallsign((prev) => prev ?? getCallsign());
    setGuestId((prev) => prev ?? ensureGuestId());
  }, []);

  useEffect(() => {
    const audio = readAudioState();
    if (typeof audio?.micEnabled === "boolean") setMicEnabled(audio.micEnabled);
    if (typeof audio?.deafened === "boolean") setDeafened(audio.deafened);
  }, []);

  useEffect(() => {
    const handleStorage = (event: StorageEvent) => {
      if (event.key === LOCAL_STATE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as {
            id?: string;
            name?: string;
            roomId?: string;
            x?: number;
            y?: number;
          };
          if (parsed.roomId) setLocalRoomId(parsed.roomId);
          if (typeof parsed.x === "number" && typeof parsed.y === "number") {
            setLocalPosition({ x: parsed.x, y: parsed.y });
          }
          if (parsed.name) setCallsign(parsed.name);
          if (parsed.id) setGuestId(parsed.id);
        } catch {
          // ignore invalid payload
        }
      }
      if (event.key === AUDIO_STATE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as {
            micEnabled?: boolean;
            deafened?: boolean;
          };
          if (typeof parsed.micEnabled === "boolean") setMicEnabled(parsed.micEnabled);
          if (typeof parsed.deafened === "boolean") setDeafened(parsed.deafened);
        } catch {
          // ignore invalid payload
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch("/api/map/active");
        if (!res.ok) return;
        const data = await res.json();
        setShipMap(mapFromApi(data.map));
      } catch {
        // fallback to demo map
      }
    };
    void load();
  }, []);

  useEffect(() => {
    if (!shipMap.rooms.find((room) => room.id === localRoomId)) {
      const nextRoom = shipMap.rooms[0];
      if (nextRoom) {
        setLocalRoomId(nextRoom.id);
        setLocalPosition({ x: nextRoom.x + 1, y: nextRoom.y + 1 });
      }
    }
  }, [shipMap, localRoomId]);

  const upsertCrew = useCallback((member: CrewMember) => {
    setCrew((prev) => {
      const filtered = prev.filter((item) => item.id !== member.id);
      return [...filtered, member];
    });
  }, []);

  const removeCrew = useCallback((id: string) => {
    setCrew((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    setPresenceStatus("connecting");
    const ws = new WebSocket(getPresenceUrl());

    ws.onopen = () => {
      setPresenceStatus("connected");
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);
        if (payload.type === "snapshot" && Array.isArray(payload.members)) {
          setCrew(
            payload.members.map((member: { userId: string; name: string; roomId: string; x: number; y: number }) => ({
              id: member.userId,
              name: member.name,
              status: "online",
              roomId: member.roomId,
              x: member.x,
              y: member.y
            }))
          );
          return;
        }
        if (payload.type === "join" || payload.type === "move") {
          upsertCrew({
            id: payload.userId,
            name: payload.name ?? payload.userId,
            status: "online",
            roomId: payload.roomId,
            x: payload.x,
            y: payload.y
          });
        }
        if (payload.type === "leave") {
          removeCrew(payload.userId);
        }
      } catch {
        // ignore malformed payloads
      }
    };

    ws.onclose = () => {
      setPresenceStatus("disconnected");
    };

    ws.onerror = () => {
      setPresenceStatus("disconnected");
    };

    return () => {
      ws.close();
    };
  }, [removeCrew, upsertCrew]);

  const localMember = useMemo(() => {
    if (!guestId || !callsign) return null;
    return {
      id: guestId,
      name: callsign,
      status: "online" as const,
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y
    };
  }, [callsign, guestId, localPosition.x, localPosition.y, localRoomId]);

  const activeCrew = useMemo(() => {
    const npcCrew = demoCrew;
    if (!localMember) return [...npcCrew, ...crew];
    const npcIds = new Set(npcCrew.map((member) => member.id));
    const others = crew.filter(
      (member) => member.id !== localMember.id && !npcIds.has(member.id)
    );
    return [localMember, ...npcCrew, ...others];
  }, [crew, localMember]);

  const hearingLists = useMemo(() => {
    if (!localMember) return { canHear: [], canHearMe: [] };
    const others = activeCrew.filter((member) => member.id !== localMember.id);
    const audible = others.filter((member) => isAudible(shipMap, localMember, member));
    return { canHear: audible, canHearMe: audible };
  }, [activeCrew, localMember, shipMap]);

  const localOnlyCrew = useMemo(() => (localMember ? [localMember] : []), [localMember]);

  const updateAudioState = useCallback(
    (next: { micEnabled: boolean; deafened: boolean }) => {
      setMicEnabled(next.micEnabled);
      setDeafened(next.deafened);
      if (typeof window === "undefined") return;
      window.localStorage.setItem(AUDIO_STATE_KEY, JSON.stringify(next));
    },
    []
  );

  const toggleMute = () => {
    updateAudioState({ micEnabled: !micEnabled, deafened });
  };

  const toggleDeafen = () => {
    updateAudioState({ micEnabled, deafened: !deafened });
  };

  return (
    <main className="widget-shell">
      <div className="panel widget-panel">
        <div className="panel-header">
          <span className="panel-title">Sameship widget</span>
          <span className="badge">{presenceStatus}</span>
        </div>
        <div className="widget-meta">
          <strong>{callsign ?? "Pilot"}</strong>
          <span className="tag">
            {shipMap.rooms.find((room) => room.id === localRoomId)?.name ?? "Bridge"}
          </span>
        </div>
        <div className="widget-status">
          <span className="tag">Mic: {micEnabled ? "Open" : "Muted"}</span>
          <span className="tag">Spatial: {deafened ? "On" : "Off"}</span>
        </div>
        <div className="widget-map">
          <ShipMap
            map={shipMap}
            crew={localOnlyCrew}
            localId={guestId}
            localRoomId={localRoomId}
            localPosition={localPosition}
          />
        </div>
        <div className="widget-controls">
          <button className="button secondary" onClick={toggleMute}>
            {micEnabled ? "Mute" : "Unmute"}
          </button>
          <button className="button ghost" onClick={toggleDeafen}>
            {deafened ? "Undeafen" : "Deafen"}
          </button>
        </div>
        <div>
          <div className="panel-header">
            <span className="panel-title">Hearing range</span>
            <span className="badge">{hearingLists.canHear.length} in range</span>
          </div>
          <HearingLists
            map={shipMap}
            canHear={hearingLists.canHear}
            canHearMe={hearingLists.canHearMe}
          />
        </div>
      </div>
    </main>
  );
}
