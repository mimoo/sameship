"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useReducer } from "react";
import EditorCanvas, { type EditorTool } from "@/components/EditorCanvas";
import {
  type Decor,
  type DecorKind,
  type DoorTile,
  demoMap,
  mapFromApi,
  type Room,
  type RoomType,
  type ShipMap,
} from "@/lib/map";

const LOCAL_MAP_KEY = "sameship:map";
const MAX_HISTORY = 50;

const DECOR_KINDS: DecorKind[] = [
  "desk",
  "console",
  "chair",
  "rack",
  "medpod",
  "crate",
  "sofa",
  "plant",
  "terminal",
  "locker",
  "holo",
  "reactor",
  "window",
  "server",
  "beacon",
];

const ROOM_TYPES: RoomType[] = ["OPEN", "PRIVATE", "ALL_HANDS"];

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

// ---- state / reducer ----

interface EditorState {
  map: ShipMap;
  activeTool: EditorTool;
  selectedEntityId: string | null;
  selectedDecorKind: DecorKind;
  history: ShipMap[];
  historyIndex: number;
  publishStatus: "idle" | "saving" | "saved" | "local" | "error";
}

type EditorAction =
  | { type: "SET_MAP"; map: ShipMap }
  | { type: "SET_TOOL"; tool: EditorTool }
  | { type: "SELECT_ENTITY"; id: string | null }
  | { type: "SET_DECOR_KIND"; kind: DecorKind }
  | { type: "UNDO" }
  | { type: "REDO" }
  | { type: "PUSH_HISTORY"; map: ShipMap }
  | { type: "LOAD_MAP"; map: ShipMap }
  | { type: "SET_PUBLISH_STATUS"; status: EditorState["publishStatus"] };

const initialState: EditorState = {
  map: demoMap,
  activeTool: "select",
  selectedEntityId: null,
  selectedDecorKind: "crate",
  history: [demoMap],
  historyIndex: 0,
  publishStatus: "idle",
};

function reducer(state: EditorState, action: EditorAction): EditorState {
  switch (action.type) {
    case "SET_MAP":
      return { ...state, map: action.map };
    case "SET_TOOL":
      return { ...state, activeTool: action.tool };
    case "SELECT_ENTITY":
      return { ...state, selectedEntityId: action.id };
    case "SET_DECOR_KIND":
      return { ...state, selectedDecorKind: action.kind };
    case "UNDO": {
      if (state.historyIndex <= 0) {
        return state;
      }
      const idx = state.historyIndex - 1;
      return {
        ...state,
        historyIndex: idx,
        map: state.history[idx]!,
        selectedEntityId: null,
      };
    }
    case "REDO": {
      if (state.historyIndex >= state.history.length - 1) {
        return state;
      }
      const idx = state.historyIndex + 1;
      return {
        ...state,
        historyIndex: idx,
        map: state.history[idx]!,
        selectedEntityId: null,
      };
    }
    case "PUSH_HISTORY": {
      const newHistory = state.history.slice(0, state.historyIndex + 1);
      newHistory.push(action.map);
      if (newHistory.length > MAX_HISTORY) {
        newHistory.shift();
      }
      return {
        ...state,
        map: action.map,
        history: newHistory,
        historyIndex: newHistory.length - 1,
      };
    }
    case "LOAD_MAP":
      return {
        ...state,
        map: action.map,
        history: [action.map],
        historyIndex: 0,
        selectedEntityId: null,
      };
    case "SET_PUBLISH_STATUS":
      return { ...state, publishStatus: action.status };
    default:
      return state;
  }
}

// ---- styles ----

const panelBg = "rgba(10, 14, 26, 0.95)";
const borderColor = "rgba(82, 214, 255, 0.2)";
const inputStyle: React.CSSProperties = {
  padding: "8px 10px",
  borderRadius: 8,
  border: `1px solid ${borderColor}`,
  background: "rgba(5, 10, 24, 0.8)",
  color: "#e2e8f0",
  fontSize: 13,
  width: "100%",
  boxSizing: "border-box",
};

const toolBtnBase: React.CSSProperties = {
  padding: "8px 12px",
  borderRadius: 6,
  border: `1px solid ${borderColor}`,
  background: "rgba(15, 23, 42, 0.8)",
  color: "#a0accf",
  cursor: "pointer",
  fontSize: 12,
  fontFamily: '"Press Start 2P", system-ui',
  textAlign: "center",
  transition: "all 0.15s",
};

const toolBtnActive: React.CSSProperties = {
  ...toolBtnBase,
  background: "rgba(79, 214, 255, 0.15)",
  borderColor: "rgba(79, 214, 255, 0.5)",
  color: "#4fd6ff",
};

const decorGridItem: React.CSSProperties = {
  padding: "6px 8px",
  borderRadius: 4,
  border: `1px solid ${borderColor}`,
  background: "rgba(15, 23, 42, 0.6)",
  color: "#a0accf",
  cursor: "pointer",
  fontSize: 10,
  textAlign: "center",
};

const decorGridItemActive: React.CSSProperties = {
  ...decorGridItem,
  background: "rgba(79, 214, 255, 0.15)",
  borderColor: "rgba(79, 214, 255, 0.5)",
  color: "#4fd6ff",
};

// ---- component ----

export default function EditorPage() {
  const [state, dispatch] = useReducer(reducer, initialState);

  // Load map on mount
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
          dispatch({ type: "LOAD_MAP", map: mapFromApi(stored) });
          return;
        }
        const nextMap = data?.map ? mapFromApi(data.map) : null;
        if (nextMap) {
          dispatch({ type: "LOAD_MAP", map: nextMap });
          if (!data?.warning) {
            writeStoredMap(nextMap);
          }
          return;
        }
      } catch {
        if (stored) {
          dispatch({ type: "LOAD_MAP", map: mapFromApi(stored) });
        }
      }
    };
    void load();
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      // Don't handle if in an input
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") {
        return;
      }

      if (
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        e.key.toLowerCase() === "z"
      ) {
        e.preventDefault();
        dispatch({ type: "REDO" });
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        dispatch({ type: "UNDO" });
        return;
      }

      switch (e.key.toLowerCase()) {
        case "v":
          dispatch({ type: "SET_TOOL", tool: "select" });
          break;
        case "r":
          dispatch({ type: "SET_TOOL", tool: "room" });
          break;
        case "d":
          dispatch({ type: "SET_TOOL", tool: "door" });
          break;
        case "c":
          dispatch({ type: "SET_TOOL", tool: "decor" });
          break;
        case "e":
          dispatch({ type: "SET_TOOL", tool: "eraser" });
          break;
        case "delete":
        case "backspace":
          if (state.selectedEntityId) {
            handleDeleteSelected();
          }
          break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [state.selectedEntityId, handleDeleteSelected]);

  const handleMapChange = useCallback((newMap: ShipMap) => {
    dispatch({ type: "PUSH_HISTORY", map: newMap });
  }, []);

  const handleSelectEntity = useCallback((id: string | null) => {
    dispatch({ type: "SELECT_ENTITY", id });
  }, []);

  const handleDeleteSelected = useCallback(() => {
    const m = state.map;
    const id = state.selectedEntityId;
    if (!id) {
      return;
    }

    const room = m.rooms.find((r) => r.id === id);
    if (room) {
      handleMapChange({
        ...m,
        rooms: m.rooms.filter((r) => r.id !== id),
        doors: (m.doors ?? []).filter(
          (d) => d.roomId !== id && d.connectsTo !== id
        ),
        decor: (m.decor ?? []).filter(
          (d) =>
            !(
              d.x >= room.x &&
              d.x < room.x + room.w &&
              d.y >= room.y &&
              d.y < room.y + room.h
            )
        ),
      });
      dispatch({ type: "SELECT_ENTITY", id: null });
      return;
    }
    const door = (m.doors ?? []).find((d) => d.id === id);
    if (door) {
      handleMapChange({
        ...m,
        doors: (m.doors ?? []).filter((d) => d.id !== id),
      });
      dispatch({ type: "SELECT_ENTITY", id: null });
      return;
    }
    const decor = (m.decor ?? []).find((d) => d.id === id);
    if (decor) {
      handleMapChange({
        ...m,
        decor: (m.decor ?? []).filter((d) => d.id !== id),
      });
      dispatch({ type: "SELECT_ENTITY", id: null });
      return;
    }
  }, [state.map, state.selectedEntityId, handleMapChange]);

  const updateRoom = useCallback(
    (patch: Partial<Room>) => {
      const m = state.map;
      const id = state.selectedEntityId;
      if (!id) {
        return;
      }
      handleMapChange({
        ...m,
        rooms: m.rooms.map((r) => (r.id === id ? { ...r, ...patch } : r)),
      });
    },
    [state.map, state.selectedEntityId, handleMapChange]
  );

  const updateDoor = useCallback(
    (patch: Partial<DoorTile>) => {
      const m = state.map;
      const id = state.selectedEntityId;
      if (!id) {
        return;
      }
      handleMapChange({
        ...m,
        doors: (m.doors ?? []).map((d) =>
          d.id === id ? { ...d, ...patch } : d
        ),
      });
    },
    [state.map, state.selectedEntityId, handleMapChange]
  );

  const updateDecor = useCallback(
    (patch: Partial<Decor>) => {
      const m = state.map;
      const id = state.selectedEntityId;
      if (!id) {
        return;
      }
      handleMapChange({
        ...m,
        decor: (m.decor ?? []).map((d) =>
          d.id === id ? { ...d, ...patch } : d
        ),
      });
    },
    [state.map, state.selectedEntityId, handleMapChange]
  );

  const publishMap = async () => {
    dispatch({ type: "SET_PUBLISH_STATUS", status: "saving" });
    try {
      const res = await fetch("/api/map/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(state.map),
      });
      const data = await res.json().catch(() => null);
      const nextMap = data?.map ? mapFromApi(data.map) : state.map;
      dispatch({ type: "SET_MAP", map: nextMap });
      writeStoredMap(nextMap);
      if (!res.ok && res.status !== 503) {
        dispatch({ type: "SET_PUBLISH_STATUS", status: "error" });
        return;
      }
      dispatch({
        type: "SET_PUBLISH_STATUS",
        status: res.status === 503 ? "local" : "saved",
      });
      setTimeout(
        () => dispatch({ type: "SET_PUBLISH_STATUS", status: "idle" }),
        1500
      );
    } catch {
      dispatch({ type: "SET_PUBLISH_STATUS", status: "error" });
    }
  };

  // Selected entity details
  const selectedRoom = useMemo(
    () => state.map.rooms.find((r) => r.id === state.selectedEntityId),
    [state.map.rooms, state.selectedEntityId]
  );
  const selectedDoor = useMemo(
    () => (state.map.doors ?? []).find((d) => d.id === state.selectedEntityId),
    [state.map.doors, state.selectedEntityId]
  );
  const selectedDecor = useMemo(
    () => (state.map.decor ?? []).find((d) => d.id === state.selectedEntityId),
    [state.map.decor, state.selectedEntityId]
  );

  const canUndo = state.historyIndex > 0;
  const canRedo = state.historyIndex < state.history.length - 1;

  const tools: Array<{ key: EditorTool; label: string; shortcut: string }> = [
    { key: "select", label: "Select", shortcut: "V" },
    { key: "room", label: "Room", shortcut: "R" },
    { key: "door", label: "Door", shortcut: "D" },
    { key: "decor", label: "Decor", shortcut: "C" },
    { key: "eraser", label: "Eraser", shortcut: "E" },
  ];

  return (
    <main
      style={{
        display: "grid",
        gridTemplateColumns: "220px 1fr 260px",
        gridTemplateRows: "auto 1fr",
        height: "100vh",
        background: "#060a14",
        color: "#e2e8f0",
        fontFamily: "system-ui, sans-serif",
      }}
    >
      {/* Header */}
      <header
        style={{
          gridColumn: "1 / -1",
          display: "flex",
          alignItems: "center",
          gap: 12,
          padding: "10px 16px",
          background: panelBg,
          borderBottom: `1px solid ${borderColor}`,
        }}
      >
        <Link
          href="/app"
          style={{
            color: "#a0accf",
            textDecoration: "none",
            fontSize: 13,
            padding: "6px 10px",
            borderRadius: 6,
            border: `1px solid ${borderColor}`,
          }}
        >
          Back
        </Link>
        <input
          onChange={(e) =>
            dispatch({
              type: "SET_MAP",
              map: { ...state.map, name: e.target.value },
            })
          }
          placeholder="Ship name"
          style={{
            ...inputStyle,
            width: 200,
            fontWeight: 600,
          }}
          value={state.map.name}
        />
        <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
          <button
            disabled={!canUndo}
            onClick={() => dispatch({ type: "UNDO" })}
            style={{
              ...toolBtnBase,
              opacity: canUndo ? 1 : 0.4,
            }}
            title="Undo (Ctrl+Z)"
          >
            Undo
          </button>
          <button
            disabled={!canRedo}
            onClick={() => dispatch({ type: "REDO" })}
            style={{
              ...toolBtnBase,
              opacity: canRedo ? 1 : 0.4,
            }}
            title="Redo (Ctrl+Shift+Z)"
          >
            Redo
          </button>
          <button
            disabled={state.publishStatus === "saving"}
            onClick={publishMap}
            style={{
              ...toolBtnBase,
              background: "rgba(79, 214, 255, 0.12)",
              borderColor: "rgba(79, 214, 255, 0.4)",
              color: "#4fd6ff",
            }}
          >
            {state.publishStatus === "saving"
              ? "Publishing..."
              : state.publishStatus === "saved"
                ? "Saved!"
                : state.publishStatus === "local"
                  ? "Saved locally"
                  : state.publishStatus === "error"
                    ? "Error"
                    : "Publish"}
          </button>
        </div>
      </header>

      {/* Left sidebar: tools + decor palette */}
      <aside
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 8,
          padding: 12,
          background: panelBg,
          borderRight: `1px solid ${borderColor}`,
          overflowY: "auto",
        }}
      >
        <span
          style={{
            fontSize: 10,
            color: "#6b7a9e",
            textTransform: "uppercase",
            letterSpacing: 1,
          }}
        >
          Tools
        </span>
        <div style={{ display: "grid", gap: 4 }}>
          {tools.map((t) => (
            <button
              key={t.key}
              onClick={() => dispatch({ type: "SET_TOOL", tool: t.key })}
              style={state.activeTool === t.key ? toolBtnActive : toolBtnBase}
            >
              {t.label}{" "}
              <span style={{ opacity: 0.5, fontSize: 9 }}>{t.shortcut}</span>
            </button>
          ))}
        </div>

        {state.activeTool === "decor" && (
          <>
            <span
              style={{
                fontSize: 10,
                color: "#6b7a9e",
                textTransform: "uppercase",
                letterSpacing: 1,
                marginTop: 12,
              }}
            >
              Decor palette
            </span>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 4,
              }}
            >
              {DECOR_KINDS.map((kind) => (
                <button
                  key={kind}
                  onClick={() => dispatch({ type: "SET_DECOR_KIND", kind })}
                  style={
                    state.selectedDecorKind === kind
                      ? decorGridItemActive
                      : decorGridItem
                  }
                >
                  {kind}
                </button>
              ))}
            </div>
          </>
        )}
      </aside>

      {/* Center: Canvas */}
      <div style={{ overflow: "auto", padding: 16 }}>
        <EditorCanvas
          activeTool={state.activeTool}
          map={state.map}
          onMapChange={handleMapChange}
          onSelectEntity={handleSelectEntity}
          selectedDecorKind={state.selectedDecorKind}
          selectedEntityId={state.selectedEntityId}
        />
      </div>

      {/* Right sidebar: Properties */}
      <aside
        style={{
          display: "flex",
          flexDirection: "column",
          gap: 12,
          padding: 12,
          background: panelBg,
          borderLeft: `1px solid ${borderColor}`,
          overflowY: "auto",
        }}
      >
        <span
          style={{
            fontSize: 10,
            color: "#6b7a9e",
            textTransform: "uppercase",
            letterSpacing: 1,
          }}
        >
          Properties
        </span>

        {!state.selectedEntityId && (
          <p style={{ color: "#6b7a9e", fontSize: 12, margin: 0 }}>
            Select an entity to edit its properties.
          </p>
        )}

        {/* Room properties */}
        {selectedRoom && (
          <div style={{ display: "grid", gap: 10 }}>
            <span style={{ fontSize: 11, color: "#4fd6ff" }}>Room</span>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>Name</span>
              <input
                onChange={(e) => updateRoom({ name: e.target.value })}
                style={inputStyle}
                value={selectedRoom.name}
              />
            </label>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>Type</span>
              <select
                onChange={(e) =>
                  updateRoom({ type: e.target.value as RoomType })
                }
                style={inputStyle}
                value={selectedRoom.type}
              >
                {ROOM_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t.replace("_", " ")}
                  </option>
                ))}
              </select>
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 6,
              }}
            >
              {(["x", "y", "w", "h"] as const).map((key) => (
                <label key={key} style={{ display: "grid", gap: 4 }}>
                  <span style={{ fontSize: 10, color: "#6b7a9e" }}>
                    {key.toUpperCase()}
                  </span>
                  <input
                    min={1}
                    onChange={(e) =>
                      updateRoom({
                        [key]: Number(e.target.value),
                      } as Partial<Room>)
                    }
                    style={inputStyle}
                    type="number"
                    value={selectedRoom[key]}
                  />
                </label>
              ))}
            </div>
            <button
              onClick={handleDeleteSelected}
              style={{
                ...toolBtnBase,
                color: "#ff6b6b",
                borderColor: "rgba(255, 107, 107, 0.3)",
              }}
            >
              Delete room
            </button>
          </div>
        )}

        {/* Door properties */}
        {selectedDoor && (
          <div style={{ display: "grid", gap: 10 }}>
            <span style={{ fontSize: 11, color: "#4fd6ff" }}>Door</span>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>Door ID</span>
              <input
                readOnly
                style={{ ...inputStyle, opacity: 0.6 }}
                value={selectedDoor.doorId ?? selectedDoor.id}
              />
            </label>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>Room</span>
              <input
                readOnly
                style={{ ...inputStyle, opacity: 0.6 }}
                value={selectedDoor.roomId}
              />
            </label>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>
                Connects to
              </span>
              <input
                readOnly
                style={{ ...inputStyle, opacity: 0.6 }}
                value={selectedDoor.connectsTo}
              />
            </label>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                checked={selectedDoor.open}
                onChange={(e) => updateDoor({ open: e.target.checked })}
                type="checkbox"
              />
              <span style={{ fontSize: 12, color: "#a0accf" }}>Open</span>
            </label>
            <button
              onClick={handleDeleteSelected}
              style={{
                ...toolBtnBase,
                color: "#ff6b6b",
                borderColor: "rgba(255, 107, 107, 0.3)",
              }}
            >
              Delete door
            </button>
          </div>
        )}

        {/* Decor properties */}
        {selectedDecor && (
          <div style={{ display: "grid", gap: 10 }}>
            <span style={{ fontSize: 11, color: "#4fd6ff" }}>Decor</span>
            <label style={{ display: "grid", gap: 4 }}>
              <span style={{ fontSize: 10, color: "#6b7a9e" }}>Kind</span>
              <select
                onChange={(e) =>
                  updateDecor({ kind: e.target.value as DecorKind })
                }
                style={inputStyle}
                value={selectedDecor.kind}
              >
                {DECOR_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </label>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 6,
              }}
            >
              {(["x", "y", "w", "h"] as const).map((key) => (
                <label key={key} style={{ display: "grid", gap: 4 }}>
                  <span style={{ fontSize: 10, color: "#6b7a9e" }}>
                    {key.toUpperCase()}
                  </span>
                  <input
                    min={1}
                    onChange={(e) =>
                      updateDecor({
                        [key]: Number(e.target.value),
                      } as Partial<Decor>)
                    }
                    style={inputStyle}
                    type="number"
                    value={selectedDecor[key]}
                  />
                </label>
              ))}
            </div>
            <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <input
                checked={selectedDecor.walkable}
                onChange={(e) => updateDecor({ walkable: e.target.checked })}
                type="checkbox"
              />
              <span style={{ fontSize: 12, color: "#a0accf" }}>Walkable</span>
            </label>
            <button
              onClick={handleDeleteSelected}
              style={{
                ...toolBtnBase,
                color: "#ff6b6b",
                borderColor: "rgba(255, 107, 107, 0.3)",
              }}
            >
              Delete decor
            </button>
          </div>
        )}
      </aside>
    </main>
  );
}
