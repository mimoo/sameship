"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import AudioHud from "@/components/AudioHud";
import CallsignBadge from "@/components/CallsignBadge";
import CrewList from "@/components/CrewList";
import HearingLists from "@/components/HearingLists";
import ShipMapView from "@/components/ShipMap";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import {
  type CrewMember,
  canTraverseDoor,
  demoCrew,
  demoMap,
  getHearingVolume,
  getRoomAt,
  getSpawnPosition,
  isAudible,
  isWalkableTile,
  mapFromApi,
  type ShipMap,
} from "@/lib/map";

const LOCAL_MAP_KEY = "sameship:map";

const readStoredMap = () => {
  if (typeof window === "undefined") {
    return null;
  }
  const stored = window.localStorage.getItem(LOCAL_MAP_KEY);
  if (!stored) {
    return null;
  }
  try {
    return JSON.parse(stored) as ShipMap;
  } catch {
    return null;
  }
};

const writeStoredMap = (map: ShipMap) => {
  if (typeof window === "undefined") {
    return;
  }
  window.localStorage.setItem(LOCAL_MAP_KEY, JSON.stringify(map));
};

const getPresenceUrl = () => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4001";
  if (base.startsWith("http")) {
    return `${base.replace("http", "ws")}/presence`;
  }
  return base;
};

export default function ShipShell() {
  const initialSpawn = getSpawnPosition(demoMap);
  const [shipMap, setShipMap] = useState<ShipMap>(demoMap);
  const [callsign, setCallsign] = useState<string | null>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [presenceStatus, setPresenceStatus] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [hasMoved, setHasMoved] = useState(false);
  const [localRoomId, setLocalRoomId] = useState(initialSpawn.roomId);
  const [localPosition, setLocalPosition] = useState({
    x: initialSpawn.x,
    y: initialSpawn.y,
  });

  const socketRef = useRef<WebSocket | null>(null);
  const localRoomRef = useRef(localRoomId);
  const localPositionRef = useRef(localPosition);
  const confirmedPosRef = useRef<{ x: number; y: number; roomId: string }>({
    x: initialSpawn.x,
    y: initialSpawn.y,
    roomId: initialSpawn.roomId,
  });
  const npcAudioRef = useRef<{
    ctx: AudioContext;
    nodes: Map<string, { osc: OscillatorNode; gain: GainNode }>;
  } | null>(null);

  useEffect(() => {
    setCallsign(getCallsign());
    setGuestId(ensureGuestId());
  }, []);

  useEffect(() => {
    const load = async () => {
      const stored = readStoredMap();
      try {
        const res = await fetch("/api/map/active");
        if (!res.ok) {
          throw new Error("map_fetch_failed");
        }
        const data = await res.json();
        if (data?.warning === "db_unavailable" && stored) {
          setShipMap(mapFromApi(stored));
          return;
        }
        const nextMap = data?.map ? mapFromApi(data.map) : null;
        if (nextMap) {
          setShipMap(nextMap);
          if (!data?.warning) {
            writeStoredMap(nextMap);
          }
          return;
        }
      } catch {
        if (stored) {
          setShipMap(mapFromApi(stored));
        }
      }
    };
    void load();
  }, []);

  useEffect(() => {
    const currentRoom = shipMap.rooms.find((room) => room.id === localRoomId);
    if (!currentRoom) {
      const spawn = getSpawnPosition(shipMap);
      if (spawn.roomId) {
        setLocalRoomId(spawn.roomId);
        setLocalPosition({ x: spawn.x, y: spawn.y });
      }
      return;
    }
    if (!isWalkableTile(shipMap, localPosition.x, localPosition.y)) {
      const spawn = getSpawnPosition(shipMap, currentRoom.id);
      setLocalPosition({ x: spawn.x, y: spawn.y });
    }
  }, [localPosition.x, localPosition.y, localRoomId, shipMap]);

  useEffect(() => {
    localRoomRef.current = localRoomId;
    localPositionRef.current = localPosition;
  }, [localRoomId, localPosition]);

  const armNpcAudio = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }
    if (!npcAudioRef.current) {
      const AudioContextCtor =
        window.AudioContext ||
        (window as typeof window & { webkitAudioContext?: AudioContext })
          .webkitAudioContext;
      if (!AudioContextCtor) {
        return;
      }
      npcAudioRef.current = {
        ctx: new AudioContextCtor(),
        nodes: new Map(),
      };
    }
    if (npcAudioRef.current.ctx.state === "suspended") {
      void npcAudioRef.current.ctx.resume();
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
    window.localStorage.setItem(
      "sameship:local",
      JSON.stringify({
        id: guestId,
        name: callsign,
        roomId: localRoomId,
        x: localPosition.x,
        y: localPosition.y,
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
    if (!(callsign && guestId)) {
      return;
    }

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
        y: localPositionRef.current.y,
      };
      ws.send(JSON.stringify(joinMessage));
      upsertCrew({
        id: guestId,
        name: callsign,
        status: "online",
        roomId: localRoomRef.current,
        x: localPositionRef.current.x,
        y: localPositionRef.current.y,
      });
    };

    ws.onmessage = (event) => {
      try {
        const payload = JSON.parse(event.data);

        if (payload.type === "snapshot" && Array.isArray(payload.members)) {
          setCrew(
            payload.members.map(
              (member: {
                userId: string;
                name: string;
                roomId: string;
                x: number;
                y: number;
              }) => ({
                id: member.userId,
                name: member.name,
                status: "online",
                roomId: member.roomId,
                x: member.x,
                y: member.y,
              })
            )
          );
          if (payload.map) {
            setShipMap(mapFromApi(payload.map));
          }
          return;
        }

        if (
          payload.type === "member_joined" ||
          payload.type === "member_moved"
        ) {
          upsertCrew({
            id: payload.userId,
            name: payload.name ?? payload.userId,
            status: "online",
            roomId: payload.roomId,
            x: payload.x,
            y: payload.y,
          });
          // Track server-confirmed position for our own user
          if (payload.userId === guestId) {
            confirmedPosRef.current = {
              x: payload.x,
              y: payload.y,
              roomId: payload.roomId,
            };
          }
          return;
        }

        if (payload.type === "member_left") {
          removeCrew(payload.userId);
          return;
        }

        if (payload.type === "door_state") {
          setShipMap((prev) => ({
            ...prev,
            doors: prev.doors?.map((door) =>
              (door.doorId ?? door.id) === payload.doorId
                ? { ...door, open: payload.open }
                : door
            ),
          }));
          return;
        }

        // Error: snap position back to last server-confirmed position
        if (payload.type === "error") {
          console.warn("[sameship] server error:", payload.message);
          const confirmed = confirmedPosRef.current;
          setLocalPosition({ x: confirmed.x, y: confirmed.y });
          setLocalRoomId(confirmed.roomId);
          localPositionRef.current = { x: confirmed.x, y: confirmed.y };
          localRoomRef.current = confirmed.roomId;
          return;
        }

        if (payload.type === "join" || payload.type === "move") {
          upsertCrew({
            id: payload.userId,
            name: payload.name ?? payload.userId,
            status: "online",
            roomId: payload.roomId,
            x: payload.x,
            y: payload.y,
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
  }, [callsign, guestId, removeCrew, upsertCrew]);

  useEffect(() => {
    const handleUnload = () => {
      if (
        !socketRef.current ||
        socketRef.current.readyState !== WebSocket.OPEN
      ) {
        return;
      }
      socketRef.current.send(
        JSON.stringify({
          type: "leave",
          userId: guestId,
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
            ...position,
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
      if (!(currentRoom && nextRoom)) {
        return;
      }
      if (currentRoom.id !== nextRoom.id) {
        return;
      }
      if (!isWalkableTile(shipMap, x, y)) {
        return;
      }
      armNpcAudio();
      moveTo(x, y, roomId);
    },
    [armNpcAudio, localPosition.x, localPosition.y, moveTo, shipMap]
  );

  const nudgePosition = useCallback(
    (dx: number, dy: number) => {
      const next = { x: localPosition.x + dx, y: localPosition.y + dy };
      const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
      const nextRoom = getRoomAt(shipMap, next.x, next.y);
      if (!(currentRoom && nextRoom)) {
        return;
      }
      if (!isWalkableTile(shipMap, next.x, next.y)) {
        return;
      }
      if (
        !canTraverseDoor(shipMap, currentRoom, nextRoom, localPosition, next)
      ) {
        return;
      }
      armNpcAudio();
      moveTo(next.x, next.y, nextRoom.id);
    },
    [
      armNpcAudio,
      localPosition.x,
      localPosition.y,
      moveTo,
      shipMap,
      localPosition,
    ]
  );

  const toggleDoorById = useCallback(
    (doorId: string) => {
      armNpcAudio();
      if (
        socketRef.current &&
        socketRef.current.readyState === WebSocket.OPEN &&
        guestId
      ) {
        socketRef.current.send(
          JSON.stringify({
            type: "door_toggle",
            userId: guestId,
            doorId,
          })
        );
      }
    },
    [armNpcAudio, guestId]
  );

  const toggleNearbyDoor = useCallback(() => {
    armNpcAudio();
    const doors = shipMap.doors ?? [];
    const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
    if (!currentRoom) {
      return;
    }
    const nearby = doors.find(
      (door) =>
        (door.roomId === currentRoom.id ||
          door.connectsTo === currentRoom.id) &&
        Math.abs(door.x - localPosition.x) +
          Math.abs(door.y - localPosition.y) <=
          1
    );
    if (nearby) {
      toggleDoorById(nearby.doorId ?? nearby.id);
    }
  }, [
    armNpcAudio,
    localPosition.x,
    localPosition.y,
    shipMap.doors,
    toggleDoorById,
    shipMap,
  ]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "ArrowUp" || event.key === "w") {
        event.preventDefault();
        setHasMoved(true);
        armNpcAudio();
        nudgePosition(0, -1);
      }
      if (event.key === "ArrowDown" || event.key === "s") {
        event.preventDefault();
        setHasMoved(true);
        armNpcAudio();
        nudgePosition(0, 1);
      }
      if (event.key === "ArrowLeft" || event.key === "a") {
        event.preventDefault();
        setHasMoved(true);
        armNpcAudio();
        nudgePosition(-1, 0);
      }
      if (event.key === "ArrowRight" || event.key === "d") {
        event.preventDefault();
        setHasMoved(true);
        armNpcAudio();
        nudgePosition(1, 0);
      }
      if (event.key === "e" || event.key === "E") {
        event.preventDefault();
        toggleNearbyDoor();
      }
    };

    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [armNpcAudio, nudgePosition, toggleNearbyDoor]);

  const activeCrew = useMemo(() => {
    const npcCrew = demoCrew;
    if (!(callsign && guestId)) {
      return [...npcCrew, ...crew];
    }
    const localMember = {
      id: guestId,
      name: callsign,
      status: "online" as const,
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y,
    };
    const npcIds = new Set(npcCrew.map((member) => member.id));
    const others = crew.filter(
      (member) => member.id !== guestId && !npcIds.has(member.id)
    );
    return [localMember, ...npcCrew, ...others];
  }, [callsign, crew, guestId, localPosition.x, localPosition.y, localRoomId]);

  const audibleCrew = useMemo(() => {
    if (!guestId) {
      return [];
    }
    const local = {
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y,
    };
    const others = activeCrew.filter((member) => member.id !== guestId);
    return others.filter((member) => isAudible(shipMap, local, member));
  }, [
    activeCrew,
    guestId,
    localRoomId,
    localPosition.x,
    localPosition.y,
    shipMap,
  ]);

  const currentRoomName = useMemo(
    () =>
      shipMap.rooms.find((room) => room.id === localRoomId)?.name ?? "Unknown",
    [localRoomId, shipMap.rooms]
  );

  const hearingNote = useMemo(() => {
    if (audibleCrew.length === 0) {
      return "Nobody can hear you right now.";
    }
    const names = audibleCrew.map((member) => member.name).join(", ");
    const localRoom = shipMap.rooms.find((room) => room.id === localRoomId);
    if (localRoom?.type === "ALL_HANDS") {
      return `${names} can hear you because this is an all-hands room.`;
    }
    if (localRoom?.type === "PRIVATE") {
      return `${names} can hear you because they are in the same room.`;
    }
    return `${names} can hear you because they are in your vicinity.`;
  }, [audibleCrew, localRoomId, shipMap.rooms]);

  const isNearDoor = useMemo(() => {
    const currentRoom = getRoomAt(shipMap, localPosition.x, localPosition.y);
    if (!currentRoom) {
      return false;
    }
    return (shipMap.doors ?? []).some(
      (door) =>
        (door.roomId === currentRoom.id ||
          door.connectsTo === currentRoom.id) &&
        Math.abs(door.x - localPosition.x) +
          Math.abs(door.y - localPosition.y) <=
          1
    );
  }, [localPosition.x, localPosition.y, shipMap]);

  const updateNpcAudio = useCallback(() => {
    const audio = npcAudioRef.current;
    if (!audio) {
      return;
    }
    const local = {
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y,
    };
    const npcMembers = activeCrew.filter((member) =>
      member.id.startsWith("npc-")
    );
    const activeIds = new Set(npcMembers.map((member) => member.id));
    const audioStateRaw =
      typeof window !== "undefined"
        ? window.localStorage.getItem("sameship:audio")
        : null;
    let isDeafened = false;
    if (audioStateRaw) {
      try {
        const parsed = JSON.parse(audioStateRaw) as { deafened?: boolean };
        isDeafened = Boolean(parsed.deafened);
      } catch {
        isDeafened = false;
      }
    }

    const profiles: Record<
      string,
      { type: OscillatorType; frequency: number; gain: number }
    > = {
      "npc-meeting": { type: "sine", frequency: 420, gain: 0.08 },
      "npc-commons": { type: "triangle", frequency: 220, gain: 0.12 },
    };

    npcMembers.forEach((member) => {
      const profile = profiles[member.id] ?? {
        type: "sine",
        frequency: 320,
        gain: 0.08,
      };
      let node = audio.nodes.get(member.id);
      if (!node) {
        const osc = audio.ctx.createOscillator();
        const gain = audio.ctx.createGain();
        osc.type = profile.type;
        osc.frequency.value = profile.frequency;
        gain.gain.value = 0;
        osc.connect(gain).connect(audio.ctx.destination);
        osc.start();
        node = { osc, gain };
        audio.nodes.set(member.id, node);
      }
      const volume = isDeafened
        ? 0
        : getHearingVolume(shipMap, local, member) * profile.gain;
      node.gain.gain.setTargetAtTime(volume, audio.ctx.currentTime, 0.08);
    });

    audio.nodes.forEach((node, id) => {
      if (!activeIds.has(id)) {
        node.gain.gain.setTargetAtTime(0, audio.ctx.currentTime, 0.08);
      }
    });
  }, [activeCrew, localPosition.x, localPosition.y, localRoomId, shipMap]);

  useEffect(() => {
    updateNpcAudio();
  }, [updateNpcAudio]);

  useEffect(() => {
    return () => {
      const audio = npcAudioRef.current;
      if (!audio) {
        return;
      }
      audio.nodes.forEach((node) => {
        try {
          node.osc.stop();
        } catch {
          // ignore
        }
      });
      void audio.ctx.close();
      npcAudioRef.current = null;
    };
  }, []);

  const presenceColor =
    presenceStatus === "connected"
      ? "bg-[#00ffcc]"
      : presenceStatus === "connecting"
        ? "bg-[#fb923c] animate-pulse"
        : "bg-[#ff6b6b]";

  const presenceLabel =
    presenceStatus === "connected"
      ? "Presence live"
      : presenceStatus === "connecting"
        ? "Connecting"
        : "Offline";

  const launchWidget = useCallback(() => {
    if (typeof window === "undefined") {
      return;
    }
    const widget = window.open(
      "/widget",
      "sameship-widget",
      "width=360,height=520,menubar=no,toolbar=no,location=no,status=no,resizable=yes"
    );
    if (!widget) {
      window.location.href = "/widget";
      return;
    }
    widget.focus();
  }, []);

  return (
    <main className="app-shell">
      <header className="panel app-header">
        <div className="brand-block">
          <span className="text-[#b5c0e6] text-[0.6rem] uppercase tracking-[0.4em]">
            Sameship
          </span>
          <h1 className="deck-title font-[family-name:var(--font-display)]">
            {shipMap.name}
          </h1>
          <p className="deck-meta m-0 text-[#b5c0e6] text-sm">
            {shipMap.rooms.length} rooms &middot; {activeCrew.length} online
          </p>
        </div>
        <div className="header-status flex flex-wrap items-center gap-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-[#0a0f1a]/80 px-2.5 py-1.5 text-[#b5c0e6] text-[0.65rem]">
            <span
              className={`inline-block h-1.5 w-1.5 rounded-full ${presenceColor}`}
            />
            {presenceLabel}
          </span>
          <CallsignBadge />
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/20 bg-[#0a0f1a]/60 px-2.5 py-1.5 text-[#b5c0e6] text-[0.65rem]">
            Room: {currentRoomName}
          </span>
        </div>
        <div className="header-actions flex flex-wrap gap-2">
          <Link className="button primary text-sm" href="/editor">
            Edit ship map
          </Link>
          <Link className="button secondary text-sm" href="/admin">
            Admin console
          </Link>
          <button className="button ghost text-sm" onClick={launchWidget}>
            Desktop widget
          </button>
        </div>
      </header>

      <section className="panel map-panel">
        <div className="panel-header">
          <span className="panel-title">Ship map</span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-[#00d9ff]/10 px-2.5 py-1 text-[#f6f8ff] text-[0.65rem]">
            {activeCrew.length} crew
          </span>
        </div>
        <ShipMapView
          crew={activeCrew}
          localId={guestId}
          localPosition={localPosition}
          localRoomId={localRoomId}
          map={shipMap}
          onDoorToggle={toggleDoorById}
          onTileSelect={handleTileSelect}
        />
      </section>

      <section className="panel status-panel">
        <div className="panel-header">
          <span className="panel-title">Pilot console</span>
        </div>
        <div className="status-grid">
          <div className="rounded-xl border border-[#00d9ff]/15 bg-[#0c1222]/75 p-3">
            <span className="text-[#b5c0e6] text-[0.65rem] uppercase tracking-[0.2em]">
              Position
            </span>
            <strong className="mt-1 block text-[#f6f8ff] text-sm">
              Grid {localPosition.x}, {localPosition.y}
            </strong>
            <span className="text-[#b5c0e6] text-xs">
              Room {currentRoomName}
            </span>
          </div>
          <div className="rounded-xl border border-[#00d9ff]/15 bg-[#0c1222]/75 p-3">
            <span className="text-[#b5c0e6] text-[0.65rem] uppercase tracking-[0.2em]">
              Movement
            </span>
            <span className="mt-1 block text-[#b5c0e6] text-xs">
              {hasMoved ? "WASD active." : "Use WASD / Arrow keys to move."}
            </span>
          </div>
          <div className="rounded-xl border border-[#00d9ff]/15 bg-[#0c1222]/75 p-3">
            <span className="text-[#b5c0e6] text-[0.65rem] uppercase tracking-[0.2em]">
              Doors
            </span>
            <span
              className={`mt-1 block text-xs ${isNearDoor ? "text-[#00ffcc]" : "text-[#b5c0e6]"}`}
            >
              {isNearDoor
                ? "Press E to toggle nearby doors."
                : "No doors in reach."}
            </span>
          </div>
        </div>
      </section>

      <aside className="side-panel">
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Audio</span>
          </div>
          <AudioHud
            crew={activeCrew}
            localPosition={localPosition}
            localRoomId={localRoomId}
            map={shipMap}
          />
        </div>
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Hearing</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-[#00d9ff]/10 px-2.5 py-1 text-[#f6f8ff] text-[0.65rem]">
              {audibleCrew.length} in range
            </span>
          </div>
          <p className="hearing-note mb-3 text-[#b5c0e6] text-xs leading-relaxed">
            {hearingNote}
          </p>
          <HearingLists audible={audibleCrew} map={shipMap} />
        </div>
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Crew roster</span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-[#00d9ff]/10 px-2.5 py-1 text-[#f6f8ff] text-[0.65rem]">
              {activeCrew.length} online
            </span>
          </div>
          <CrewList crew={activeCrew} map={shipMap} />
        </div>
      </aside>
    </main>
  );
}
