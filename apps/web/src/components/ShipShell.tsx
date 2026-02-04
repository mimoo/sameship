"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  canTraverseDoor,
  demoCrew,
  demoMap,
  getRoomAt,
  isWalkableTile,
  isAudible,
  mapFromApi,
  type CrewMember,
  type ShipMap
} from "@/lib/map";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import AudioHud from "@/components/AudioHud";
import CrewList from "@/components/CrewList";
import ShipMap from "@/components/ShipMap";
import CallsignBadge from "@/components/CallsignBadge";
import HearingLists from "@/components/HearingLists";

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
  const [hasMoved, setHasMoved] = useState(false);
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      "sameship:local",
      JSON.stringify({
        id: guestId,
        name: callsign,
        roomId: localRoomId,
        x: localPosition.x,
        y: localPosition.y
      })
    );
  }, [callsign, guestId, localPosition.x, localPosition.y, localRoomId]);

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

  const sendMove = useCallback(
    (roomId: string, position: { x: number; y: number }) => {
      if (
        socketRef.current &&
        socketRef.current.readyState === WebSocket.OPEN &&
        callsign &&
        guestId
      ) {
        socketRef.current.send(
          JSON.stringify({
            type: "move",
            userId: guestId,
            name: callsign,
            roomId,
            ...position
          })
        );
      }
    },
    [callsign, guestId]
  );

  const moveTo = useCallback(
    (x: number, y: number, roomId: string) => {
      setLocalRoomId(roomId);
      setLocalPosition({ x, y });
      localRoomRef.current = roomId;
      localPositionRef.current = { x, y };
      sendMove(roomId, { x, y });
    },
    [sendMove]
  );

  const handleTileSelect = useCallback(
    (x: number, y: number, roomId: string) => {
      const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
      const nextRoom = getRoomAt(shipMap, x, y);
      if (!currentRoom || !nextRoom) return;
      if (currentRoom.id !== nextRoom.id) return;
      if (!isWalkableTile(shipMap, x, y)) return;
      moveTo(x, y, roomId);
    },
    [localPosition.x, localPosition.y, moveTo, shipMap]
  );

  const nudgePosition = useCallback(
    (dx: number, dy: number) => {
      const next = { x: localPosition.x + dx, y: localPosition.y + dy };
      const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
      const nextRoom = getRoomAt(shipMap, next.x, next.y);
      if (!currentRoom || !nextRoom) return;
      if (!isWalkableTile(shipMap, next.x, next.y)) return;
      if (!canTraverseDoor(shipMap, currentRoom, nextRoom, localPosition, next)) return;
      moveTo(next.x, next.y, nextRoom.id);
    },
    [localPosition.x, localPosition.y, moveTo, shipMap]
  );

  const toggleDoorById = useCallback((doorId: string) => {
    setShipMap((prev) => ({
      ...prev,
      doors: prev.doors?.map((door) =>
        (door.doorId ?? door.id) === doorId ? { ...door, open: !door.open } : door
      )
    }));
  }, []);

  const toggleNearbyDoor = useCallback(() => {
    const doors = shipMap.doors ?? [];
    const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
    if (!currentRoom) return;
    const nearby = doors.find(
      (door) =>
        (door.roomId === currentRoom.id || door.connectsTo === currentRoom.id) &&
        Math.abs(door.x - localPosition.x) + Math.abs(door.y - localPosition.y) <= 1
    );
    if (nearby) {
      toggleDoorById(nearby.doorId ?? nearby.id);
    }
  }, [localPosition.x, localPosition.y, shipMap.doors, toggleDoorById]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp" || event.key === "w") {
        event.preventDefault();
        setHasMoved(true);
        nudgePosition(0, -1);
      }
      if (event.key === "ArrowDown" || event.key === "s") {
        event.preventDefault();
        setHasMoved(true);
        nudgePosition(0, 1);
      }
      if (event.key === "ArrowLeft" || event.key === "a") {
        event.preventDefault();
        setHasMoved(true);
        nudgePosition(-1, 0);
      }
      if (event.key === "ArrowRight" || event.key === "d") {
        event.preventDefault();
        setHasMoved(true);
        nudgePosition(1, 0);
      }
      if (event.key === "e" || event.key === "E") {
        event.preventDefault();
        toggleNearbyDoor();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [nudgePosition, toggleNearbyDoor]);

  const activeCrew = useMemo(() => {
    const npcCrew = demoCrew;
    if (!callsign || !guestId) return [...npcCrew, ...crew];
    const localMember = {
      id: guestId,
      name: callsign,
      status: "online" as const,
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y
    };
    const npcIds = new Set(npcCrew.map((member) => member.id));
    const others = crew.filter((member) => member.id !== guestId && !npcIds.has(member.id));
    return [localMember, ...npcCrew, ...others];
  }, [callsign, crew, guestId, localPosition.x, localPosition.y, localRoomId]);

  const hearingLists = useMemo(() => {
    if (!guestId) return { canHear: [], canHearMe: [] };
    const local = { roomId: localRoomId, x: localPosition.x, y: localPosition.y };
    const others = activeCrew.filter((member) => member.id !== guestId);
    const audible = others.filter((member) => isAudible(shipMap, local, member));
    return { canHear: audible, canHearMe: audible };
  }, [activeCrew, guestId, localRoomId, localPosition.x, localPosition.y, shipMap]);

  const hearingNote = useMemo(() => {
    if (hearingLists.canHearMe.length === 0) {
      return "Nobody can hear you right now.";
    }
    const names = hearingLists.canHearMe.map((member) => member.name).join(", ");
    const localRoom = shipMap.rooms.find((room) => room.id === localRoomId);
    if (localRoom?.type === "ALL_HANDS") {
      return `${names} can hear you because this is an all-hands room.`;
    }
    const remoteAllHands = hearingLists.canHearMe.some((member) => {
      const room = shipMap.rooms.find((item) => item.id === member.roomId);
      return room?.type === "ALL_HANDS";
    });
    if (remoteAllHands) {
      return `${names} can hear you because they are in an all-hands room.`;
    }
    const sameRoom = hearingLists.canHearMe.every((member) => member.roomId === localRoomId);
    if (sameRoom) {
      return `${names} can hear you because they are in the same room.`;
    }
    return `${names} can hear you because they are in your vicinity.`;
  }, [hearingLists.canHearMe, localRoomId, shipMap.rooms]);

  const presenceLabel = presenceStatus === "connected" ? "Presence live" : "Presence offline";

  const launchWidget = useCallback(() => {
    if (typeof window === "undefined") return;
    window.open(
      "/widget",
      "sameship-widget",
      "width=360,height=520,menubar=no,toolbar=no,location=no,status=no,resizable=yes"
    );
  }, []);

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
            <button className="button ghost" onClick={launchWidget}>
              Launch desktop widget
            </button>
          </div>
          <div style={{ display: "grid", gap: 10 }}>
            <span className="kicker">Position</span>
            <div className="tag">
              Grid: {localPosition.x}, {localPosition.y}
            </div>
            {!hasMoved && <div className="tag">Use WASD / Arrow keys to move</div>}
            <div className="tag">Press E to toggle nearby doors</div>
          </div>
        </div>
      </aside>

      <section className="panel">
        <div className="panel-header">
          <span className="panel-title">Ship map</span>
          <span className="badge">{presenceLabel}</span>
        </div>
          <ShipMap
            map={shipMap}
            crew={activeCrew}
            localId={guestId}
            localRoomId={localRoomId}
            localPosition={localPosition}
            onTileSelect={handleTileSelect}
            onDoorToggle={toggleDoorById}
          />
      </section>

      <aside className="panel" style={{ display: "grid", gap: 20 }}>
        <div>
          <div className="panel-header">
            <span className="panel-title">Audio</span>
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
            <span className="panel-title">Hearing</span>
            <span className="badge">{hearingLists.canHear.length} in range</span>
          </div>
          <p className="hearing-note">{hearingNote}</p>
          <HearingLists
            map={shipMap}
            canHear={hearingLists.canHear}
            canHearMe={hearingLists.canHearMe}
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
