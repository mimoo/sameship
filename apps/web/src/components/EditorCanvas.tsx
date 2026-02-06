"use client";

import type { Texture } from "pixi.js";
import { Application, Container, Graphics } from "pixi.js";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  type Decor,
  type DecorKind,
  type DoorTile,
  getDecorAt,
  getDoorAt,
  getRoomAt,
  type Room,
  type ShipMap,
} from "@/lib/map";
import {
  getMapPixelSize,
  getTilePosition,
  loadSpriteTextures,
  renderDecor,
  renderDoors,
  renderFloors,
  renderRoomLabels,
  renderWalls,
  screenToTile,
  TILE_GAP,
  TILE_SIZE,
} from "@/lib/pixi-map-renderer";

export type EditorTool = "select" | "room" | "door" | "decor" | "eraser";

export interface EditorCanvasProps {
  map: ShipMap;
  activeTool: EditorTool;
  selectedDecorKind?: DecorKind;
  selectedEntityId?: string | null;
  onSelectEntity?: (id: string | null) => void;
  onMapChange?: (map: ShipMap) => void;
}

export default function EditorCanvas({
  map,
  activeTool,
  selectedDecorKind,
  selectedEntityId,
  onSelectEntity,
  onMapChange,
}: EditorCanvasProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const texturesRef = useRef<Record<string, Texture> | null>(null);
  const initializedRef = useRef(false);
  const [ready, setReady] = useState(false);

  // Stable refs for callbacks so we don't re-init pixi on every prop change
  const mapRef = useRef(map);
  mapRef.current = map;
  const toolRef = useRef(activeTool);
  toolRef.current = activeTool;
  const decorKindRef = useRef(selectedDecorKind);
  decorKindRef.current = selectedDecorKind;
  const selectedEntityRef = useRef(selectedEntityId);
  selectedEntityRef.current = selectedEntityId;
  const onSelectRef = useRef(onSelectEntity);
  onSelectRef.current = onSelectEntity;
  const onMapChangeRef = useRef(onMapChange);
  onMapChangeRef.current = onMapChange;

  // Drag state for room tool
  const dragRef = useRef<{ startX: number; startY: number; dragging: boolean }>(
    {
      startX: 0,
      startY: 0,
      dragging: false,
    }
  );
  const previewRef = useRef<{ x: number; y: number } | null>(null);

  // Initialize Pixi Application once
  useEffect(() => {
    let cancelled = false;
    const app = new Application();
    appRef.current = app;

    const init = async () => {
      await app.init({
        backgroundAlpha: 0,
        antialias: false,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true,
      });
      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;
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
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
        app.canvas.style.width = "100%";
        app.canvas.style.height = "auto";
        app.canvas.style.imageRendering = "pixelated";
        containerRef.current.appendChild(app.canvas);
      }

      // Load textures
      texturesRef.current = await loadSpriteTextures();

      initializedRef.current = true;
      setReady(true);
    };

    void init();

    return () => {
      cancelled = true;
      if (initializedRef.current) {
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

  // Helper to find entity at tile position
  const findEntityAt = useCallback(
    (
      m: ShipMap,
      tx: number,
      ty: number
    ): { type: "room" | "door" | "decor"; id: string } | null => {
      // Doors first (most specific)
      const door = getDoorAt(m, tx, ty);
      if (door) {
        return { type: "door", id: door.id };
      }
      // Decor next
      const decor = getDecorAt(m, tx, ty);
      if (decor) {
        return { type: "decor", id: decor.id };
      }
      // Room last
      const room = getRoomAt(m, tx, ty);
      if (room) {
        return { type: "room", id: room.id };
      }
      return null;
    },
    []
  );

  // Render the map
  useEffect(() => {
    if (!(ready && appRef.current && texturesRef.current)) {
      return;
    }

    const app = appRef.current;
    const textures = texturesRef.current;
    const stage = app.stage;

    // Clear previous
    stage.removeChildren().forEach((child) => {
      child.destroy({ children: true });
    });

    const { width, height, bounds } = getMapPixelSize(map);
    app.renderer.resize(width, height);
    app.canvas.style.width = "100%";
    app.canvas.style.height = "auto";
    app.stage.hitArea = app.screen;

    // Layers
    const floorLayer = new Container();
    const gridLayer = new Graphics();
    const decorLayer = new Container();
    const wallLayer = new Graphics();
    const doorLayer = new Container();
    const selectionLayer = new Graphics();
    const previewLayer = new Graphics();
    const labelLayer = new Container();
    const interactionLayer = new Graphics();

    // Render map content
    renderFloors(map, floorLayer, bounds);

    // Subtle grid overlay
    gridLayer.alpha = 0.15;
    for (let y = 1; y <= bounds.height; y += 1) {
      for (let x = 1; x <= bounds.width; x += 1) {
        const pos = getTilePosition(x, y);
        gridLayer.rect(pos.x, pos.y, TILE_SIZE, TILE_SIZE);
        gridLayer.stroke({ width: 0.5, color: 0x4f_d6_ff });
      }
    }

    renderDecor(map, decorLayer, textures);
    renderWalls(map, wallLayer, bounds);
    renderDoors(map, doorLayer);
    renderRoomLabels(map, labelLayer);

    // Selection highlight
    if (selectedEntityId) {
      const room = map.rooms.find((r) => r.id === selectedEntityId);
      if (room) {
        const tl = getTilePosition(room.x, room.y);
        const w = room.w * TILE_SIZE + Math.max(0, room.w - 1) * TILE_GAP;
        const h = room.h * TILE_SIZE + Math.max(0, room.h - 1) * TILE_GAP;
        selectionLayer.rect(tl.x - 2, tl.y - 2, w + 4, h + 4);
        selectionLayer.stroke({ width: 2, color: 0x4f_d6_ff });
      }
      const door = (map.doors ?? []).find((d) => d.id === selectedEntityId);
      if (door) {
        const pos = getTilePosition(door.x, door.y);
        selectionLayer.rect(pos.x - 2, pos.y - 2, TILE_SIZE + 4, TILE_SIZE + 4);
        selectionLayer.stroke({ width: 2, color: 0x4f_d6_ff });
      }
      const decor = (map.decor ?? []).find((d) => d.id === selectedEntityId);
      if (decor) {
        const pos = getTilePosition(decor.x, decor.y);
        const w = decor.w * TILE_SIZE + Math.max(0, decor.w - 1) * TILE_GAP;
        const h = decor.h * TILE_SIZE + Math.max(0, decor.h - 1) * TILE_GAP;
        selectionLayer.rect(pos.x - 2, pos.y - 2, w + 4, h + 4);
        selectionLayer.stroke({ width: 2, color: 0x4f_d6_ff });
      }
    }

    // Interaction overlay (transparent, captures all pointer events)
    interactionLayer.rect(0, 0, width, height);
    interactionLayer.fill({ color: 0x00_00_00, alpha: 0.001 });
    interactionLayer.eventMode = "static";
    interactionLayer.cursor = activeTool === "select" ? "default" : "crosshair";

    // --- pointer handlers ---
    const getMouseTile = (e: { global: { x: number; y: number } }) => {
      return screenToTile(e.global.x, e.global.y);
    };

    interactionLayer.on("pointerdown", (e) => {
      const tile = getMouseTile(e);
      const tool = toolRef.current;
      const m = mapRef.current;

      if (tool === "select") {
        const entity = findEntityAt(m, tile.x, tile.y);
        onSelectRef.current?.(entity?.id ?? null);
        return;
      }

      if (tool === "room") {
        dragRef.current = { startX: tile.x, startY: tile.y, dragging: true };
        return;
      }

      if (tool === "door") {
        // Place a door on a room edge tile
        const room = getRoomAt(m, tile.x, tile.y);
        if (!room) {
          return;
        }
        // Determine which edge this tile is on and which room is adjacent
        const sides: Array<{
          side: "top" | "bottom" | "left" | "right";
          nx: number;
          ny: number;
        }> = [
          { side: "top", nx: tile.x, ny: tile.y - 1 },
          { side: "bottom", nx: tile.x, ny: tile.y + 1 },
          { side: "left", nx: tile.x - 1, ny: tile.y },
          { side: "right", nx: tile.x + 1, ny: tile.y },
        ];
        for (const { nx, ny } of sides) {
          const neighbor = getRoomAt(m, nx, ny);
          if (neighbor && neighbor.id !== room.id) {
            // Check if there's already a door here
            const existing = getDoorAt(m, tile.x, tile.y);
            if (existing) {
              return;
            }
            const newDoor: DoorTile = {
              id: `door-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              x: tile.x,
              y: tile.y,
              roomId: room.id,
              connectsTo: neighbor.id,
              open: true,
            };
            const newMap: ShipMap = {
              ...m,
              doors: [...(m.doors ?? []), newDoor],
            };
            onMapChangeRef.current?.(newMap);
            return;
          }
        }
        return;
      }

      if (tool === "decor") {
        const room = getRoomAt(m, tile.x, tile.y);
        if (!room) {
          return;
        }
        const existing = getDecorAt(m, tile.x, tile.y);
        if (existing) {
          return;
        }
        const kind = decorKindRef.current ?? "crate";
        const newDecor: Decor = {
          id: `decor-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          kind,
          x: tile.x,
          y: tile.y,
          w: 1,
          h: 1,
          walkable: kind === "chair" || kind === "beacon" || kind === "window",
        };
        const newMap: ShipMap = {
          ...m,
          decor: [...(m.decor ?? []), newDecor],
        };
        onMapChangeRef.current?.(newMap);
        return;
      }

      if (tool === "eraser") {
        const door = getDoorAt(m, tile.x, tile.y);
        if (door) {
          onMapChangeRef.current?.({
            ...m,
            doors: (m.doors ?? []).filter((d) => d.id !== door.id),
          });
          return;
        }
        const decor = getDecorAt(m, tile.x, tile.y);
        if (decor) {
          onMapChangeRef.current?.({
            ...m,
            decor: (m.decor ?? []).filter((d) => d.id !== decor.id),
          });
          return;
        }
        const room = getRoomAt(m, tile.x, tile.y);
        if (room) {
          onMapChangeRef.current?.({
            ...m,
            rooms: m.rooms.filter((r) => r.id !== room.id),
            doors: (m.doors ?? []).filter(
              (d) => d.roomId !== room.id && d.connectsTo !== room.id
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
          onSelectRef.current?.(null);
          return;
        }
      }
    });

    interactionLayer.on("pointermove", (e) => {
      const drag = dragRef.current;
      if (!drag.dragging) {
        previewRef.current = getMouseTile(e);
        return;
      }
      previewRef.current = getMouseTile(e);
      // Update preview rectangle for room tool
      const cur = previewRef.current;
      previewLayer.clear();
      const x1 = Math.min(drag.startX, cur.x);
      const y1 = Math.min(drag.startY, cur.y);
      const x2 = Math.max(drag.startX, cur.x);
      const y2 = Math.max(drag.startY, cur.y);
      const tl = getTilePosition(x1, y1);
      const w = (x2 - x1 + 1) * TILE_SIZE + Math.max(0, x2 - x1) * TILE_GAP;
      const h = (y2 - y1 + 1) * TILE_SIZE + Math.max(0, y2 - y1) * TILE_GAP;
      previewLayer.rect(tl.x, tl.y, w, h);
      previewLayer.fill({ color: 0x4f_d6_ff, alpha: 0.15 });
      previewLayer.stroke({ width: 2, color: 0x4f_d6_ff, alpha: 0.6 });
      app.render();
    });

    interactionLayer.on("pointerup", () => {
      const drag = dragRef.current;
      if (!drag.dragging) {
        return;
      }
      drag.dragging = false;
      previewLayer.clear();

      const cur = previewRef.current;
      if (!cur) {
        return;
      }
      const m = mapRef.current;
      const x = Math.min(drag.startX, cur.x);
      const y = Math.min(drag.startY, cur.y);
      const w = Math.abs(cur.x - drag.startX) + 1;
      const h = Math.abs(cur.y - drag.startY) + 1;

      const newRoom: Room = {
        id: `room-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: "New Room",
        type: "OPEN",
        x,
        y,
        w,
        h,
      };
      const newMap: ShipMap = {
        ...m,
        rooms: [...m.rooms, newRoom],
      };
      onMapChangeRef.current?.(newMap);
      onSelectRef.current?.(newRoom.id);
      app.render();
    });

    interactionLayer.on("pointerupoutside", () => {
      dragRef.current.dragging = false;
      previewLayer.clear();
      app.render();
    });

    stage.addChild(
      floorLayer,
      gridLayer,
      decorLayer,
      wallLayer,
      doorLayer,
      selectionLayer,
      previewLayer,
      labelLayer,
      interactionLayer
    );
    app.render();
  }, [map, activeTool, selectedEntityId, ready, findEntityAt]);

  return (
    <div
      style={{
        overflow: "auto",
        background: "#0a0e1a",
        borderRadius: 8,
        border: "1px solid rgba(82, 214, 255, 0.15)",
      }}
    >
      <div ref={containerRef} />
    </div>
  );
}
