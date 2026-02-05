"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  canTraverseDoor,
  demoCrew,
  demoMap,
  getSpawnPosition,
  getHearingVolume,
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

const LOCAL_MAP_KEY = "sameship:map";

const readStoredMap = () => {
  if (typeof window === "undefined") return null;
  const stored = window.localStorage.getItem(LOCAL_MAP_KEY);
  if (!stored) return null;
  try {
    return JSON.parse(stored) as ShipMap;
  } catch {
    return null;
  }
};

const writeStoredMap = (map: ShipMap) => {
  if (typeof window === "undefined") return;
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
    y: initialSpawn.y
  });

  const socketRef = useRef<WebSocket | null>(null);
  const localRoomRef = useRef(localRoomId);
  const localPositionRef = useRef(localPosition);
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
        if (!res.ok) throw new Error("map_fetch_failed");
        const data = await res.json();
        if (data?.warning === "db_unavailable" && stored) {
          setShipMap(mapFromApi(stored));
          return;
        }
        const nextMap = data?.map ? mapFromApi(data.map) : null;
        if (nextMap) {
          setShipMap(nextMap);
          if (!data?.warning) writeStoredMap(nextMap);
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
    if (typeof window === "undefined") return;
    if (!npcAudioRef.current) {
      const AudioContextCtor =
        window.AudioContext || (window as typeof window & { webkitAudioContext?: AudioContext }).webkitAudioContext;
      if (!AudioContextCtor) return;
      npcAudioRef.current = {
        ctx: new AudioContextCtor(),
        nodes: new Map()
      };
    }
    if (npcAudioRef.current.ctx.state === "suspended") {
      void npcAudioRef.current.ctx.resume();
    }
  }, []);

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
      if (!currentRoom || !nextRoom) return;
      if (!isWalkableTile(shipMap, next.x, next.y)) return;
      if (!canTraverseDoor(shipMap, currentRoom, nextRoom, localPosition, next)) return;
      armNpcAudio();
      moveTo(next.x, next.y, nextRoom.id);
    },
    [armNpcAudio, localPosition.x, localPosition.y, moveTo, shipMap]
  );

  const toggleDoorById = useCallback((doorId: string) => {
    armNpcAudio();
    setShipMap((prev) => ({
      ...prev,
      doors: prev.doors?.map((door) =>
        (door.doorId ?? door.id) === doorId ? { ...door, open: !door.open } : door
      )
    }));
  }, [armNpcAudio]);

  const toggleNearbyDoor = useCallback(() => {
    armNpcAudio();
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
  }, [armNpcAudio, localPosition.x, localPosition.y, shipMap.doors, toggleDoorById]);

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

  const audibleCrew = useMemo(() => {
    if (!guestId) return [];
    const local = { roomId: localRoomId, x: localPosition.x, y: localPosition.y };
    const others = activeCrew.filter((member) => member.id !== guestId);
    return others.filter((member) => isAudible(shipMap, local, member));
  }, [activeCrew, guestId, localRoomId, localPosition.x, localPosition.y, shipMap]);

  const currentRoomName = useMemo(
    () => shipMap.rooms.find((room) => room.id === localRoomId)?.name ?? "Unknown",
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
    if (!currentRoom) return false;
    return (shipMap.doors ?? []).some(
      (door) =>
        (door.roomId === currentRoom.id || door.connectsTo === currentRoom.id) &&
        Math.abs(door.x - localPosition.x) + Math.abs(door.y - localPosition.y) <= 1
    );
  }, [localPosition.x, localPosition.y, shipMap]);

  const updateNpcAudio = useCallback(() => {
    const audio = npcAudioRef.current;
    if (!audio) return;
    const local = { roomId: localRoomId, x: localPosition.x, y: localPosition.y };
    const npcMembers = activeCrew.filter((member) => member.id.startsWith("npc-"));
    const activeIds = new Set(npcMembers.map((member) => member.id));
    const audioStateRaw =
      typeof window !== "undefined" ? window.localStorage.getItem("sameship:audio") : null;
    let isDeafened = false;
    if (audioStateRaw) {
      try {
        const parsed = JSON.parse(audioStateRaw) as { deafened?: boolean };
        isDeafened = Boolean(parsed.deafened);
      } catch {
        isDeafened = false;
      }
    }

    const profiles: Record<string, { type: OscillatorType; frequency: number; gain: number }> = {
      "npc-meeting": { type: "sine", frequency: 420, gain: 0.08 },
      "npc-commons": { type: "triangle", frequency: 220, gain: 0.12 }
    };

    npcMembers.forEach((member) => {
      const profile = profiles[member.id] ?? { type: "sine", frequency: 320, gain: 0.08 };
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
      if (!audio) return;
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

  const presenceLabel =
    presenceStatus === "connected"
      ? "Presence live"
      : presenceStatus === "connecting"
        ? "Presence connecting"
        : "Presence offline";

  const launchWidget = useCallback(() => {
    if (typeof window === "undefined") return;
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
          <span className="brand-eyebrow">Sameship</span>
          <h1 className="deck-title">{shipMap.name}</h1>
          <p className="deck-meta">
            {shipMap.rooms.length} rooms · {activeCrew.length} online
          </p>
        </div>
        <div className="header-status">
          <span className="badge">{presenceLabel}</span>
          <CallsignBadge />
          <span className="badge">Room: {currentRoomName}</span>
        </div>
        <div className="header-actions">
          <Link className="button primary" href="/editor">
            Edit ship map
          </Link>
          <Link className="button secondary" href="/admin">
            Admin console
          </Link>
          <button className="button ghost" onClick={launchWidget}>
            Desktop widget
          </button>
        </div>
      </header>

      <section className="panel map-panel">
        <div className="panel-header">
          <span className="panel-title">Ship map</span>
          <span className="badge">{activeCrew.length} crew</span>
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

      <section className="panel status-panel">
        <div className="panel-header">
          <span className="panel-title">Pilot console</span>
        </div>
        <div className="status-grid">
          <div className="status-card">
            <span className="kicker">Position</span>
            <strong>
              Grid {localPosition.x}, {localPosition.y}
            </strong>
            <span className="muted">Room {currentRoomName}</span>
          </div>
          <div className="status-card">
            <span className="kicker">Movement</span>
            <span className="muted">
              {hasMoved ? "WASD active." : "Use WASD / Arrow keys to move."}
            </span>
          </div>
          <div className="status-card">
            <span className="kicker">Doors</span>
            <span className="muted">
              {isNearDoor ? "Press E to toggle nearby doors." : "No doors in reach."}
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
            map={shipMap}
            crew={activeCrew}
            localRoomId={localRoomId}
            localPosition={localPosition}
          />
        </div>
        <div className="panel">
          <div className="panel-header">
            <span className="panel-title">Hearing</span>
            <span className="badge">{audibleCrew.length} in range</span>
          </div>
          <p className="hearing-note">{hearingNote}</p>
          <HearingLists map={shipMap} audible={audibleCrew} />
        </div>
        <div className="panel">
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
