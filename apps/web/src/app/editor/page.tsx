"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import EditorCanvas from "@/components/EditorCanvas";
import { demoMap, mapFromApi, type Room, type RoomType, type ShipMap } from "@/lib/map";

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

const palette = [
  { label: "Open room", detail: "Spatial audio" },
  { label: "Private room", detail: "Sound isolated" },
  { label: "All-hands", detail: "Full volume" }
];

const roomTypes: RoomType[] = ["OPEN", "PRIVATE", "ALL_HANDS"];

export default function EditorPage() {
  const [shipMap, setShipMap] = useState<ShipMap>(demoMap);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(demoMap.rooms[0]?.id ?? "");
  const [status, setStatus] = useState<"idle" | "saving" | "saved" | "local" | "error">("idle");

  useEffect(() => {
    const load = async () => {
      const stored = readStoredMap();
      try {
        const res = await fetch("/api/map/active");
        if (!res.ok) throw new Error("map_fetch_failed");
        const data = await res.json();
        if (data?.warning === "db_unavailable" && stored) {
          const fallbackMap = mapFromApi(stored);
          setShipMap(fallbackMap);
          setSelectedRoomId((prev) =>
            fallbackMap.rooms.find((room) => room.id === prev)
              ? prev
              : fallbackMap.rooms[0]?.id ?? ""
          );
          return;
        }
        const nextMap = data?.map ? mapFromApi(data.map) : null;
        if (nextMap) {
          setShipMap(nextMap);
          setSelectedRoomId((prev) =>
            nextMap.rooms.find((room) => room.id === prev)
              ? prev
              : nextMap.rooms[0]?.id ?? ""
          );
          if (!data?.warning) writeStoredMap(nextMap);
          return;
        }
      } catch {
        if (stored) {
          const fallbackMap = mapFromApi(stored);
          setShipMap(fallbackMap);
          setSelectedRoomId((prev) =>
            fallbackMap.rooms.find((room) => room.id === prev)
              ? prev
              : fallbackMap.rooms[0]?.id ?? ""
          );
        }
      }
    };
    void load();
  }, []);

  const selectedRoom = useMemo(
    () => shipMap.rooms.find((room) => room.id === selectedRoomId),
    [shipMap.rooms, selectedRoomId]
  );

  const updateRoom = (patch: Partial<Room>) => {
    setShipMap((prev) => ({
      ...prev,
      rooms: prev.rooms.map((room) =>
        room.id === selectedRoomId ? { ...room, ...patch } : room
      )
    }));
  };

  const publishMap = async () => {
    setStatus("saving");
    try {
      const res = await fetch("/api/map/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(shipMap)
      });
      const data = await res.json().catch(() => null);
      const nextMap = data?.map ? mapFromApi(data.map) : shipMap;
      setShipMap(nextMap);
      writeStoredMap(nextMap);
      if (!res.ok && res.status !== 503) {
        setStatus("error");
        return;
      }
      setStatus(res.status === 503 ? "local" : "saved");
      setTimeout(() => setStatus("idle"), 1500);
    } catch {
      setStatus("error");
    }
  };

  return (
    <main style={{ padding: "32px 8vw", display: "grid", gap: 24 }}>
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Map editor</span>
          <div style={{ display: "flex", gap: 12 }}>
            <Link className="button secondary" href="/app">
              Back to ship
            </Link>
            <button className="button" onClick={publishMap} disabled={status === "saving"}>
              {status === "saving" ? "Publishing..." : "Publish map"}
            </button>
          </div>
        </div>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>
          Click a room to edit its properties, then publish to make it live.
        </p>
        <div style={{ display: "grid", gap: 12, marginBottom: 16 }}>
          <label style={{ display: "grid", gap: 6, maxWidth: 420 }}>
            <span className="kicker">Ship name</span>
            <input
              value={shipMap.name}
              onChange={(event) => setShipMap((prev) => ({ ...prev, name: event.target.value }))}
              style={{
                padding: "10px 12px",
                borderRadius: 10,
                border: "1px solid rgba(82, 214, 255, 0.3)",
                background: "rgba(5, 10, 24, 0.8)",
                color: "var(--text)"
              }}
            />
          </label>
        </div>
        <div className="editor-grid">
          <EditorCanvas
            map={shipMap}
            selectedRoomId={selectedRoomId}
            onSelect={setSelectedRoomId}
          />
          <div className="panel" style={{ background: "var(--panel-strong)" }}>
            <div className="panel-header">
              <span className="panel-title">Room settings</span>
              {status === "saved" && <span className="badge">Saved</span>}
              {status === "local" && <span className="badge">Local</span>}
              {status === "error" && <span className="badge">Error</span>}
            </div>
            {selectedRoom ? (
              <div style={{ display: "grid", gap: 12 }}>
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="kicker">Name</span>
                  <input
                    value={selectedRoom.name}
                    onChange={(event) => updateRoom({ name: event.target.value })}
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(82, 214, 255, 0.3)",
                      background: "rgba(5, 10, 24, 0.8)",
                      color: "var(--text)"
                    }}
                  />
                </label>
                <label style={{ display: "grid", gap: 6 }}>
                  <span className="kicker">Type</span>
                  <select
                    value={selectedRoom.type}
                    onChange={(event) =>
                      updateRoom({ type: event.target.value as RoomType })
                    }
                    style={{
                      padding: "10px 12px",
                      borderRadius: 10,
                      border: "1px solid rgba(82, 214, 255, 0.3)",
                      background: "rgba(5, 10, 24, 0.8)",
                      color: "var(--text)"
                    }}
                  >
                    {roomTypes.map((type) => (
                      <option key={type} value={type}>
                        {type.replace("_", " ")}
                      </option>
                    ))}
                  </select>
                </label>
                <div style={{ display: "grid", gap: 8 }}>
                  <span className="kicker">Layout</span>
                  <div style={{ display: "grid", gap: 8, gridTemplateColumns: "1fr 1fr" }}>
                    {([
                      ["x", selectedRoom.x],
                      ["y", selectedRoom.y],
                      ["w", selectedRoom.w],
                      ["h", selectedRoom.h]
                    ] as const).map(([key, value]) => (
                      <label key={key} style={{ display: "grid", gap: 4 }}>
                        <span className="kicker">{key.toUpperCase()}</span>
                        <input
                          type="number"
                          value={value}
                          min={1}
                          onChange={(event) =>
                            updateRoom({ [key]: Number(event.target.value) } as Partial<Room>)
                          }
                          style={{
                            padding: "8px 10px",
                            borderRadius: 8,
                            border: "1px solid rgba(82, 214, 255, 0.3)",
                            background: "rgba(5, 10, 24, 0.8)",
                            color: "var(--text)"
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <p style={{ color: "var(--muted)" }}>Select a room to edit.</p>
            )}
            <div style={{ marginTop: 16, display: "grid", gap: 12 }}>
              <div className="panel-header">
                <span className="panel-title">Palette</span>
              </div>
              <div style={{ display: "grid", gap: 12 }}>
                {palette.map((item) => (
                  <div key={item.label} className="card">
                    <h3>{item.label}</h3>
                    <p>{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
