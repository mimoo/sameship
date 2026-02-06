"use client";

import { Application, Container, Graphics, Text } from "pixi.js";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import {
  type CrewMember,
  demoCrew,
  demoMap,
  getDecorAt,
  getDistance,
  getRoomAt,
  getSpawnPosition,
  isAudible,
  isWalkableTile,
  mapFromApi,
  type ShipMap,
} from "@/lib/map";

const LOCAL_STATE_KEY = "sameship:local";
const AUDIO_STATE_KEY = "sameship:audio";
const LOCAL_MAP_KEY = "sameship:map";

const MINI_TILE = 28;
const MINI_RADIUS = 3;
const CANVAS_SIZE = 200;

const getPresenceUrl = () => {
  const base = process.env.NEXT_PUBLIC_SERVER_URL ?? "http://localhost:4001";
  if (base.startsWith("http")) {
    return `${base.replace("http", "ws")}/presence`;
  }
  return base;
};

const readLocalState = () => {
  if (typeof window === "undefined") {
    return null;
  }
  const stored = window.localStorage.getItem(LOCAL_STATE_KEY);
  if (!stored) {
    return null;
  }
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
  if (typeof window === "undefined") {
    return null;
  }
  const stored = window.localStorage.getItem(AUDIO_STATE_KEY);
  if (!stored) {
    return null;
  }
  try {
    return JSON.parse(stored) as { micEnabled?: boolean; deafened?: boolean };
  } catch {
    return null;
  }
};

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

const getRoomColor = (roomId?: string) => {
  switch (roomId) {
    case "nav":
      return 0x24_3a_5f;
    case "bridge":
      return 0x26_48_48;
    case "comms":
      return 0x23_3a_60;
    case "obs":
      return 0x22_3f_4b;
    case "commons":
      return 0x20_35_53;
    case "lounge":
      return 0x3a_2b_22;
    case "lab":
      return 0x25_3d_4e;
    case "engine":
      return 0x3f_27_27;
    case "canteen":
      return 0x3b_31_20;
    case "cargo":
      return 0x35_29_1f;
    case "quarters":
      return 0x3a_2a_44;
    case "med":
      return 0x26_42_39;
    default:
      return 0x0a_0e_1a;
  }
};

export default function WidgetShell() {
  const initialSpawn = getSpawnPosition(demoMap);
  const [shipMap, setShipMap] = useState<ShipMap>(demoMap);
  const [crew, setCrew] = useState<CrewMember[]>([]);
  const [presenceStatus, setPresenceStatus] = useState<
    "disconnected" | "connecting" | "connected"
  >("disconnected");
  const [callsign, setCallsign] = useState<string | null>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [localRoomId, setLocalRoomId] = useState(initialSpawn.roomId);
  const [localPosition, setLocalPosition] = useState({
    x: initialSpawn.x,
    y: initialSpawn.y,
  });
  const [micEnabled, setMicEnabled] = useState(true);
  const [deafened, setDeafened] = useState(false);

  const canvasRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const initRef = useRef(false);
  const [pixiReady, setPixiReady] = useState(false);

  // --- localStorage init ---
  useEffect(() => {
    const local = readLocalState();
    if (local?.roomId) {
      setLocalRoomId(local.roomId);
    }
    if (typeof local?.x === "number" && typeof local?.y === "number") {
      setLocalPosition({ x: local.x, y: local.y });
    }
    if (local?.name) {
      setCallsign(local.name);
    }
    if (local?.id) {
      setGuestId(local.id);
    }

    setCallsign((prev) => prev ?? getCallsign());
    setGuestId((prev) => prev ?? ensureGuestId());
  }, []);

  useEffect(() => {
    const audio = readAudioState();
    if (typeof audio?.micEnabled === "boolean") {
      setMicEnabled(audio.micEnabled);
    }
    if (typeof audio?.deafened === "boolean") {
      setDeafened(audio.deafened);
    }
  }, []);

  // --- localStorage sync ---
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
          if (parsed.roomId) {
            setLocalRoomId(parsed.roomId);
          }
          if (typeof parsed.x === "number" && typeof parsed.y === "number") {
            setLocalPosition({ x: parsed.x, y: parsed.y });
          }
          if (parsed.name) {
            setCallsign(parsed.name);
          }
          if (parsed.id) {
            setGuestId(parsed.id);
          }
        } catch {
          // ignore
        }
      }
      if (event.key === AUDIO_STATE_KEY && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue) as {
            micEnabled?: boolean;
            deafened?: boolean;
          };
          if (typeof parsed.micEnabled === "boolean") {
            setMicEnabled(parsed.micEnabled);
          }
          if (typeof parsed.deafened === "boolean") {
            setDeafened(parsed.deafened);
          }
        } catch {
          // ignore
        }
      }
    };

    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
  }, []);

  // --- map fetch ---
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

  // --- spawn validation ---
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

  // --- WebSocket presence ---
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
        // ignore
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

  // --- derived data ---
  const localMember = useMemo(() => {
    if (!(guestId && callsign)) {
      return null;
    }
    return {
      id: guestId,
      name: callsign,
      status: "online" as const,
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y,
    };
  }, [callsign, guestId, localPosition.x, localPosition.y, localRoomId]);

  const activeCrew = useMemo(() => {
    const npcCrew = demoCrew;
    if (!localMember) {
      return [...npcCrew, ...crew];
    }
    const npcIds = new Set(npcCrew.map((member) => member.id));
    const others = crew.filter(
      (member) => member.id !== localMember.id && !npcIds.has(member.id)
    );
    return [localMember, ...npcCrew, ...others];
  }, [crew, localMember]);

  const audibleCrew = useMemo(() => {
    if (!localMember) {
      return [];
    }
    const others = activeCrew.filter((member) => member.id !== localMember.id);
    return others.filter((member) => isAudible(shipMap, localMember, member));
  }, [activeCrew, localMember, shipMap]);

  const updateAudioState = useCallback(
    (next: { micEnabled: boolean; deafened: boolean }) => {
      setMicEnabled(next.micEnabled);
      setDeafened(next.deafened);
      if (typeof window === "undefined") {
        return;
      }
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

  // --- Pixi.js mini-map init ---
  useEffect(() => {
    let cancelled = false;
    const app = new Application();
    appRef.current = app;

    const init = async () => {
      await app.init({
        width: CANVAS_SIZE,
        height: CANVAS_SIZE,
        backgroundAlpha: 0,
        antialias: false,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      });
      if (cancelled) {
        app.destroy(true, {
          children: true,
          texture: false,
          textureSource: false,
        });
        if (appRef.current === app) {
          appRef.current = null;
        }
        return;
      }
      if (canvasRef.current) {
        canvasRef.current.innerHTML = "";
        app.canvas.style.width = `${CANVAS_SIZE}px`;
        app.canvas.style.height = `${CANVAS_SIZE}px`;
        app.canvas.style.imageRendering = "pixelated";
        canvasRef.current.appendChild(app.canvas);
      }
      initRef.current = true;
      setPixiReady(true);
    };

    void init();

    return () => {
      cancelled = true;
      if (initRef.current) {
        app.destroy(true, {
          children: true,
          texture: false,
          textureSource: false,
        });
      }
      if (appRef.current === app) {
        appRef.current = null;
      }
    };
  }, []);

  // --- Pixi.js mini-map render ---
  useEffect(() => {
    if (!(pixiReady && appRef.current)) {
      return;
    }
    const app = appRef.current;
    const stage = app.stage;

    stage.removeChildren().forEach((child) => {
      child.destroy({ children: true });
    });

    const world = new Container();
    const floorLayer = new Container();
    const wallLayer = new Graphics();
    const crewLayer = new Container();
    const labelLayer = new Container();

    const cx = localPosition.x;
    const cy = localPosition.y;

    const tileCount = MINI_RADIUS * 2 + 1;
    const totalTileSpan = tileCount * MINI_TILE;
    const offset = (CANVAS_SIZE - totalTileSpan) / 2;

    for (let dy = -MINI_RADIUS; dy <= MINI_RADIUS; dy++) {
      for (let dx = -MINI_RADIUS; dx <= MINI_RADIUS; dx++) {
        const wx = cx + dx;
        const wy = cy + dy;
        const room = getRoomAt(shipMap, wx, wy);
        const px = offset + (dx + MINI_RADIUS) * MINI_TILE;
        const py = offset + (dy + MINI_RADIUS) * MINI_TILE;

        const tile = new Graphics();
        const baseColor = room ? getRoomColor(room.id) : 0x06_0a_14;
        const checker = (wx + wy) % 2 === 0 ? 8 : -4;
        const r = Math.min(
          255,
          Math.max(0, ((baseColor >> 16) & 0xff) + checker)
        );
        const g = Math.min(
          255,
          Math.max(0, ((baseColor >> 8) & 0xff) + checker)
        );
        const b = Math.min(255, Math.max(0, (baseColor & 0xff) + checker));
        const color = (r << 16) | (g << 8) | b;

        tile.rect(0, 0, MINI_TILE, MINI_TILE);
        tile.fill({ color, alpha: room ? 1 : 0.3 });
        tile.x = px;
        tile.y = py;
        floorLayer.addChild(tile);

        // decor tint
        if (room) {
          const decor = getDecorAt(shipMap, wx, wy);
          if (decor && !decor.walkable) {
            const overlay = new Graphics();
            overlay.rect(0, 0, MINI_TILE, MINI_TILE);
            overlay.fill({ color: 0x00_00_00, alpha: 0.3 });
            overlay.x = px;
            overlay.y = py;
            floorLayer.addChild(overlay);
          }
        }

        // walls
        if (room) {
          const neighbors = {
            top: getRoomAt(shipMap, wx, wy - 1),
            right: getRoomAt(shipMap, wx + 1, wy),
            bottom: getRoomAt(shipMap, wx, wy + 1),
            left: getRoomAt(shipMap, wx - 1, wy),
          };

          const edges: ["top" | "right" | "bottom" | "left", boolean][] = [
            ["top", !neighbors.top || neighbors.top.id !== room.id],
            ["right", !neighbors.right || neighbors.right.id !== room.id],
            ["bottom", !neighbors.bottom || neighbors.bottom.id !== room.id],
            ["left", !neighbors.left || neighbors.left.id !== room.id],
          ];

          edges.forEach(([side, needsWall]) => {
            if (!needsWall) {
              return;
            }
            const x1 = px;
            const y1 = py;
            const x2 = px + MINI_TILE;
            const y2 = py + MINI_TILE;
            const wallColor = 0x5b_7f_a1;

            if (side === "top") {
              wallLayer.moveTo(x1, y1).lineTo(x2, y1);
              wallLayer.stroke({ width: 2, color: wallColor, alpha: 0.8 });
            }
            if (side === "right") {
              wallLayer.moveTo(x2, y1).lineTo(x2, y2);
              wallLayer.stroke({ width: 2, color: wallColor, alpha: 0.8 });
            }
            if (side === "bottom") {
              wallLayer.moveTo(x1, y2).lineTo(x2, y2);
              wallLayer.stroke({ width: 2, color: wallColor, alpha: 0.8 });
            }
            if (side === "left") {
              wallLayer.moveTo(x1, y1).lineTo(x1, y2);
              wallLayer.stroke({ width: 2, color: wallColor, alpha: 0.8 });
            }
          });
        }
      }
    }

    // draw crew members in range
    const nearbyCrew = activeCrew.filter((member) => {
      const dx = Math.abs(member.x - cx);
      const dy = Math.abs(member.y - cy);
      return dx <= MINI_RADIUS && dy <= MINI_RADIUS;
    });

    nearbyCrew.forEach((member) => {
      const dx = member.x - cx;
      const dy = member.y - cy;
      const px = offset + (dx + MINI_RADIUS) * MINI_TILE + MINI_TILE / 2;
      const py = offset + (dy + MINI_RADIUS) * MINI_TILE + MINI_TILE / 2;
      const isSelf = member.id === guestId;
      const dist = getDistance({ x: member.x, y: member.y }, { x: cx, y: cy });
      const alpha = isSelf ? 1 : Math.max(0.35, 1 - dist / (MINI_RADIUS + 1));

      const dot = new Graphics();
      const dotSize = isSelf ? 7 : 5;
      dot.circle(px, py, dotSize);
      dot.fill({ color: isSelf ? 0xff_b8_6b : 0x7c_ff_c4, alpha });
      dot.stroke({
        width: 1.5,
        color: isSelf ? 0xff_d6_99 : 0xb0_ff_e0,
        alpha: alpha * 0.7,
      });
      crewLayer.addChild(dot);

      if (!isSelf) {
        const label = new Text({
          text: member.name,
          style: {
            fontFamily: "system-ui, sans-serif",
            fontSize: 8,
            fill: 0xa0_ac_cf,
          },
        });
        label.x = px - label.width / 2;
        label.y = py + dotSize + 3;
        label.alpha = alpha * 0.9;
        labelLayer.addChild(label);
      }
    });

    world.addChild(floorLayer, wallLayer, crewLayer, labelLayer);

    // circular mask
    const mask = new Graphics();
    mask.circle(CANVAS_SIZE / 2, CANVAS_SIZE / 2, CANVAS_SIZE / 2 - 2);
    mask.fill({ color: 0xff_ff_ff });
    stage.addChild(mask);
    world.mask = mask;

    stage.addChild(world);
    app.render();
  }, [pixiReady, shipMap, localPosition, activeCrew, guestId]);

  // --- room info ---
  const currentRoom = shipMap.rooms.find((room) => room.id === localRoomId);
  const roomLookup = useMemo(
    () => new Map(shipMap.rooms.map((room) => [room.id, room.name])),
    [shipMap]
  );

  const statusDot =
    presenceStatus === "connected"
      ? "bg-green-400"
      : presenceStatus === "connecting"
        ? "bg-yellow-400"
        : "bg-red-400";

  const onlineCount = activeCrew.filter((m) => m.status === "online").length;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#080c18]">
      <div className="w-[360px] overflow-hidden rounded-xl border border-[#1e293b] bg-[#0f1629] shadow-2xl">
        {/* Header */}
        <div className="px-4 pt-4 pb-2">
          <div className="mb-1 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-[#e2e8f0] text-sm tracking-wide">
                {shipMap.name}
              </span>
              <span className="text-[#64748b] text-xs">
                {callsign ?? "Pilot"}
              </span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className={`h-2 w-2 rounded-full ${statusDot}`} />
              <span className="text-[#64748b] text-[10px]">
                {presenceStatus === "connected"
                  ? "Live"
                  : presenceStatus === "connecting"
                    ? "Connecting"
                    : "Offline"}
              </span>
            </div>
          </div>
          <div className="font-medium text-[#00d9ff] text-xs">
            {currentRoom?.name ?? "Unknown"}
          </div>
        </div>

        {/* Hearing radius mini-map */}
        <div className="flex justify-center py-3">
          <div
            className="overflow-hidden rounded-full"
            style={{ width: CANVAS_SIZE, height: CANVAS_SIZE }}
          >
            <div ref={canvasRef} />
          </div>
        </div>

        {/* Audio controls */}
        <div className="flex gap-2 px-4 pb-3">
          <button
            className={`flex-1 rounded-lg py-2 font-medium text-xs transition-colors ${
              micEnabled
                ? "bg-[#1e293b] text-[#e2e8f0] hover:bg-[#273449]"
                : "bg-red-900/40 text-red-300 hover:bg-red-900/60"
            }`}
            onClick={toggleMute}
          >
            {micEnabled ? "Mute" : "Unmute"}
          </button>
          <button
            className={`flex-1 rounded-lg py-2 font-medium text-xs transition-colors ${
              deafened
                ? "bg-amber-900/40 text-amber-300 hover:bg-amber-900/60"
                : "bg-[#1e293b] text-[#e2e8f0] hover:bg-[#273449]"
            }`}
            onClick={toggleDeafen}
          >
            {deafened ? "Undeafen" : "Deafen"}
          </button>
        </div>

        {/* People list */}
        <div className="border-[#1e293b] border-t px-4 pt-3 pb-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold text-[#94a3b8] text-[11px] uppercase tracking-wider">
              Hearing range
            </span>
            <span className="text-[#64748b] text-[10px]">
              {audibleCrew.length} nearby &middot; {onlineCount} online
            </span>
          </div>
          {audibleCrew.length === 0 ? (
            <p className="text-[#475569] text-xs">No one in range</p>
          ) : (
            <ul className="space-y-1.5">
              {audibleCrew.map((member) => (
                <li
                  className="flex items-center justify-between text-xs"
                  key={member.id}
                >
                  <span className="text-[#e2e8f0]">{member.name}</span>
                  <span className="text-[#64748b] text-[10px]">
                    {roomLookup.get(member.roomId) ?? member.roomId}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </main>
  );
}
