"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { demoMap, mapFromApi, type CrewMember, type ShipMap } from "@/lib/map";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import AudioHud from "@/components/AudioHud";
import CrewList from "@/components/CrewList";
import ShipMap from "@/components/ShipMap";
import CallsignBadge from "@/components/CallsignBadge";

const getPresenceUrl = () => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4001";
  if (base.startsWith("http")) {
    return `${base.replace("http", "ws")}/presence`;
  }
  return base;
};

export default function ShipShell() {
  const [shipMap, setShipMap] = useState<ShipMap>(demoMap);
  const [callsign, setCallsign] = useState<string | null>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [presenceStatus, setPresenceStatus] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [localRoomId, setLocalRoomId] = useState(demoMap.rooms[0]?.id ?? "");
  const [localPosition, setLocalPosition] = useState({
    x: (demoMap.rooms[0]?.x ?? 1) + 1,
    y: (demoMap.rooms[0]?.y ?? 1) + 1
  });

  const socketRef = useRef<WebSocket | null>(null);
  const localRoomRef = useRef(localRoomId);
  const localPositionRef = useRef(localPosition);

  useEffect(() => {
    setCallsign(getCallsign());
    setGuestId(ensureGuestId());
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

  useEffect(() => {
    localRoomRef.current = localRoomId;
    localPositionRef.current = localPosition;
  }, [localRoomId, localPosition]);

  const upsertCrew = (member: CrewMember) => {
    setCrew((prev) => {
      const filtered = prev.filter((item) => item.id !== member.id);
      return [...filtered, member];
    });
  };

  const removeCrew = (id: string) => {
    setCrew((prev) => prev.filter((item) => item.id !== id));
  };

  useEffect(() => {
    if (!callsign || !guestId) return;

    setPresenceStatus("connecting");
    const ws = new WebSocket(getPresenceUrl());
    socketRef.current = ws;

    ws.onopen = () => {
      setPresenceStatus("connected");
      const joinMessage = {
        type: "join",
        userId: guestId,
        name: callsign,
        roomId: localRoomRef.current,
        x: localPositionRef.current.x,
        y: localPositionRef.current.y
      };
      ws.send(JSON.stringify(joinMessage));
      upsertCrew({
        id: guestId,
        name: callsign,
        status: "online",
        roomId: localRoomRef.current,
        x: localPositionRef.current.x,
        y: localPositionRef.current.y
      });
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
      if (ws.readyState === WebSocket.OPEN && guestId) {
        ws.send(JSON.stringify({ type: "leave", userId: guestId }));
      }
      ws.close();
    };
  }, [callsign, guestId]);

  useEffect(() => {
    const handleUnload = () => {
      if (!socketRef.current || socketRef.current.readyState !== WebSocket.OPEN) return;
      socketRef.current.send(
        JSON.stringify({
          type: "leave",
          userId: guestId
        })
      );
    };

    window.addEventListener("beforeunload", handleUnload);
    return () => window.removeEventListener("beforeunload", handleUnload);
  }, [guestId]);

  const handleRoomSelect = (roomId: string) => {
    const room = shipMap.rooms.find((item) => item.id === roomId);
    if (!room) return;
    const nextPosition = {
      x: room.x + 1,
      y: room.y + 1
    };
    setLocalRoomId(roomId);
    setLocalPosition(nextPosition);

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN && callsign && guestId) {
      socketRef.current.send(
        JSON.stringify({
          type: "move",
          userId: guestId,
          name: callsign,
          roomId,
          ...nextPosition
        })
      );
    }
  };

  const nudgePosition = (dx: number, dy: number) => {
    const room = shipMap.rooms.find((item) => item.id === localRoomId);
    if (!room) return;
    const next = {
      x: Math.min(Math.max(localPosition.x + dx, room.x), room.x + room.w - 1),
      y: Math.min(Math.max(localPosition.y + dy, room.y), room.y + room.h - 1)
    };
    setLocalPosition(next);

    if (socketRef.current && socketRef.current.readyState === WebSocket.OPEN && callsign && guestId) {
      socketRef.current.send(
        JSON.stringify({
          type: "move",
          userId: guestId,
          name: callsign,
          roomId: localRoomId,
          ...next
        })
      );
    }
  };

  const activeCrew = useMemo(() => {
    if (!callsign || !guestId) return crew;
    const localMember = {
      id: guestId,
      name: callsign,
      status: "online" as const,
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y
    };
    const others = crew.filter((member) => member.id !== guestId);
    return [localMember, ...others];
  }, [callsign, crew, guestId, localPosition.x, localPosition.y, localRoomId]);

  return (
    <main className="app-shell">
      <aside className="panel">
        <div className="panel-header">
          <span className="panel-title">Ship status</span>
          <CallsignBadge />
        </div>
        <div style={{ display: "grid", gap: 16 }}>
          <div>
            <div className="kicker">Current deck</div>
            <h2 style={{ margin: "6px 0" }}>{shipMap.name}</h2>
            <p style={{ margin: 0, color: "var(--muted)" }}>
              {shipMap.rooms.length} rooms · {activeCrew.length} online
            </p>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <Link className="button" href="/editor">
              Edit ship map
            </Link>
            <Link className="button secondary" href="/admin">
              Admin console
            </Link>
            <button className="button ghost">Launch desktop widget</button>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <span className="kicker">Room rules</span>
            <div className="tag">Open: spatial audio</div>
            <div className="tag">Private: door isolation</div>
            <div className="tag">All-hands: full volume</div>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <span className="kicker">Position</span>
            <div className="tag">
              Grid: {localPosition.x}, {localPosition.y}
            </div>
            <div style={{ display: "grid", gap: 6 }}>
              <button className="button secondary" onClick={() => nudgePosition(0, -1)}>
                Nudge up
              </button>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="button secondary" onClick={() => nudgePosition(-1, 0)}>
                  Left
                </button>
                <button className="button secondary" onClick={() => nudgePosition(1, 0)}>
                  Right
                </button>
              </div>
              <button className="button secondary" onClick={() => nudgePosition(0, 1)}>
                Nudge down
              </button>
            </div>
          </div>
        </div>
      </aside>

      <section className="panel">
        <div className="panel-header">
          <span className="panel-title">Ship map</span>
          <span className="badge">Presence: {presenceStatus}</span>
        </div>
          <ShipMap
            map={shipMap}
            crew={activeCrew}
            localRoomId={localRoomId}
            onRoomSelect={handleRoomSelect}
          />
      </section>

      <aside className="panel" style={{ display: "grid", gap: 20 }}>
        <div>
          <div className="panel-header">
            <span className="panel-title">Audio console</span>
          </div>
          <AudioHud
            map={shipMap}
            crew={activeCrew}
            localRoomId={localRoomId}
            localPosition={localPosition}
          />
        </div>
        <div>
          <div className="panel-header">
            <span className="panel-title">Crew roster</span>
            <span className="badge">{activeCrew.length} online</span>
          </div>
          <CrewList map={shipMap} crew={activeCrew} />
        </div>
      </aside>
    </main>
  );
}
