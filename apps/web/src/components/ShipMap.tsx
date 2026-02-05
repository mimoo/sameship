"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Application,
  Assets,
  Container,
  Graphics,
  Text,
  Texture,
  TilingSprite
} from "pixi.js";
import {
  HEARING_RANGE,
  getDecorAt,
  getDistance,
  getDoorAt,
  getMapBounds,
  getRoomAt,
  isAudible,
  type CrewMember,
  type DoorTile,
  type ShipMap
} from "@/lib/map";

const TILE_SIZE = 32;
const TILE_GAP = 1;
const TILE_SPAN = TILE_SIZE + TILE_GAP;
const PADDING = 8;
const WALL_WIDTH = 4;
const WALL_COLOR = 0x3b5a76;
const DOOR_COLOR = 0xff9e5c;
const HIGHLIGHT_COLOR = 0x6fffe0;
const DOOR_OPEN_GLOW = 0xa6ffea;
const DOOR_CLOSED_GLOW = 0xffd8b4;

const SPRITES: Record<string, string> = {
  console:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c1224%27%2F%3E%3Crect%20x%3D%271%27%20y%3D%274%27%20width%3D%2714%27%20height%3D%279%27%20fill%3D%27%231a2b45%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%275%27%20width%3D%2712%27%20height%3D%273%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%279%27%20width%3D%275%27%20height%3D%272%27%20fill%3D%27%237cffc4%27%2F%3E%3Crect%20x%3D%278%27%20y%3D%279%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%23ffb86b%27%2F%3E%3C%2Fsvg%3E",
  desk:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231a120c%27%2F%3E%3Crect%20x%3D%271%27%20y%3D%275%27%20width%3D%2714%27%20height%3D%274%27%20fill%3D%27%237a4f2b%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%279%27%20width%3D%273%27%20height%3D%275%27%20fill%3D%27%235b3a1f%27%2F%3E%3Crect%20x%3D%2711%27%20y%3D%279%27%20width%3D%273%27%20height%3D%275%27%20fill%3D%27%235b3a1f%27%2F%3E%3C%2Fsvg%3E",
  chair:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230e1418%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%274%27%20width%3D%276%27%20height%3D%273%27%20fill%3D%27%232a3a36%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%277%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%231f2d2a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%2711%27%20width%3D%271%27%20height%3D%273%27%20fill%3D%27%230a0f12%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%2711%27%20width%3D%271%27%20height%3D%273%27%20fill%3D%27%230a0f12%27%2F%3E%3C%2Fsvg%3E",
  rack:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%272%27%20width%3D%2710%27%20height%3D%2712%27%20fill%3D%27%2318263d%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%273%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%232a3f5c%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%279%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%232a3f5c%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%2712%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%233fb6ff%27%2F%3E%3C%2Fsvg%3E",
  medpod:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230f1614%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%274%27%20width%3D%2712%27%20height%3D%278%27%20fill%3D%27%23193129%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%275%27%20width%3D%2710%27%20height%3D%276%27%20fill%3D%27%232e5747%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%274%27%20fill%3D%27%237cffc4%27%2F%3E%3C%2Fsvg%3E",
  crate:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231a120c%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%273%27%20width%3D%2712%27%20height%3D%2710%27%20fill%3D%27%235c3a1c%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%274%27%20width%3D%2710%27%20height%3D%278%27%20fill%3D%27%237a4a24%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%274%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%232b1a0d%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%278%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%232b1a0d%27%2F%3E%3Crect%20x%3D%277%27%20y%3D%274%27%20width%3D%271%27%20height%3D%277%27%20fill%3D%27%232b1a0d%27%2F%3E%3C%2Fsvg%3E",
  sofa:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231c140e%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%276%27%20width%3D%2712%27%20height%3D%275%27%20fill%3D%27%235a3a22%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%275%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%23724829%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%2711%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%233b2416%27%2F%3E%3C%2Fsvg%3E",
  plant:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c111b%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%2710%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%234b2e1a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%279%27%20width%3D%274%27%20height%3D%271%27%20fill%3D%27%236b3c1f%27%2F%3E%3Crect%20x%3D%277%27%20y%3D%276%27%20width%3D%272%27%20height%3D%274%27%20fill%3D%27%233bd27d%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%277%27%20width%3D%272%27%20height%3D%273%27%20fill%3D%27%232c8f5a%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%277%27%20width%3D%272%27%20height%3D%273%27%20fill%3D%27%232c8f5a%27%2F%3E%3C%2Fsvg%3E",
  terminal:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%272%27%20width%3D%278%27%20height%3D%2710%27%20fill%3D%27%2319263d%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%273%27%20width%3D%276%27%20height%3D%276%27%20fill%3D%27%235fe3ff%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%2710%27%20width%3D%276%27%20height%3D%271%27%20fill%3D%27%233b4e6b%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%2712%27%20width%3D%274%27%20height%3D%272%27%20fill%3D%27%23111a2c%27%2F%3E%3C%2Fsvg%3E",
  locker:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%272%27%20width%3D%2710%27%20height%3D%2712%27%20fill%3D%27%23273d5a%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%273%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%277%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%275%27%20width%3D%272%27%20height%3D%271%27%20fill%3D%27%230b1220%27%2F%3E%3C%2Fsvg%3E",
  holo:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c111b%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%2710%27%20width%3D%278%27%20height%3D%273%27%20fill%3D%27%231c2a3a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%277%27%20width%3D%274%27%20height%3D%273%27%20fill%3D%27%2324425a%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%274%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%237cffc4%27%2F%3E%3C%2Fsvg%3E",
  reactor:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230e1018%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%274%27%20width%3D%2710%27%20height%3D%278%27%20fill%3D%27%233b1f2f%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%276%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%23ff6b6b%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%277%27%20width%3D%274%27%20height%3D%272%27%20fill%3D%27%23ffb86b%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%278%27%20width%3D%271%27%20height%3D%272%27%20fill%3D%27%233b1f2f%27%2F%3E%3Crect%20x%3D%2713%27%20y%3D%278%27%20width%3D%271%27%20height%3D%272%27%20fill%3D%27%233b1f2f%27%2F%3E%3C%2Fsvg%3E"
};

type ShipMapProps = {
  map: ShipMap;
  crew: CrewMember[];
  localId?: string | null;
  localRoomId: string;
  localPosition: { x: number; y: number };
  onTileSelect?: (x: number, y: number, roomId: string) => void;
  onDoorToggle?: (doorId: string) => void;
};

const adjustColor = (color: number, delta: number) => {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) + delta));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) + delta));
  const b = Math.min(255, Math.max(0, (color & 0xff) + delta));
  return (r << 16) | (g << 8) | b;
};

const getRoomColor = (roomId?: string) => {
  switch (roomId) {
    case "nav":
      return 0x1b2a46;
    case "bridge":
      return 0x1a3331;
    case "comms":
      return 0x1a2a45;
    case "obs":
      return 0x1a3139;
    case "commons":
      return 0x182538;
    case "lounge":
      return 0x2a1f1a;
    case "lab":
      return 0x1b303c;
    case "engine":
      return 0x2f1b1b;
    case "canteen":
      return 0x2c2416;
    case "cargo":
      return 0x2a1f16;
    case "quarters":
      return 0x251d2a;
    case "med":
      return 0x1a2b24;
    default:
      return 0x070b16;
  }
};

const getDoorSide = (
  map: ShipMap,
  door: DoorTile
): "top" | "right" | "bottom" | "left" | null => {
  const room = getRoomAt(map, door.x, door.y);
  if (!room) return null;
  const top = getRoomAt(map, door.x, door.y - 1);
  const right = getRoomAt(map, door.x + 1, door.y);
  const bottom = getRoomAt(map, door.x, door.y + 1);
  const left = getRoomAt(map, door.x - 1, door.y);
  if (top?.id === door.connectsTo) return "top";
  if (right?.id === door.connectsTo) return "right";
  if (bottom?.id === door.connectsTo) return "bottom";
  if (left?.id === door.connectsTo) return "left";
  return null;
};

const getDoorOnEdge = (
  map: ShipMap,
  x: number,
  y: number,
  side: "top" | "right" | "bottom" | "left"
) => {
  const doorHere = getDoorAt(map, x, y);
  if (doorHere) {
    const sideHere = getDoorSide(map, doorHere);
    if (sideHere === side) return doorHere;
  }
  const offset =
    side === "top"
      ? { x: 0, y: -1, opposite: "bottom" as const }
      : side === "right"
        ? { x: 1, y: 0, opposite: "left" as const }
        : side === "bottom"
          ? { x: 0, y: 1, opposite: "top" as const }
          : { x: -1, y: 0, opposite: "right" as const };
  const doorThere = getDoorAt(map, x + offset.x, y + offset.y);
  if (doorThere) {
    const sideThere = getDoorSide(map, doorThere);
    if (sideThere === offset.opposite) return doorThere;
  }
  return null;
};

export default function ShipMap({
  map,
  crew,
  localId,
  localRoomId,
  localPosition,
  onTileSelect,
  onDoorToggle
}: ShipMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const appRef = useRef<Application | null>(null);
  const texturesRef = useRef<Record<string, Texture> | null>(null);
  const initializedRef = useRef(false);
  const [ready, setReady] = useState(false);

  const bounds = useMemo(() => getMapBounds(map), [map]);

  useEffect(() => {
    let cancelled = false;
    const app = new Application();
    appRef.current = app;

    const init = async () => {
      await app.init({
        backgroundAlpha: 0,
        antialias: false,
        resolution: window.devicePixelRatio || 1,
        autoDensity: true
      });
      app.stage.eventMode = "static";
      app.stage.hitArea = app.screen;
      if (cancelled) {
        app.destroy(true, { children: true, texture: false, textureSource: false });
        if (appRef.current === app) {
          appRef.current = null;
        }
        return;
      }
      if (containerRef.current) {
        containerRef.current.innerHTML = "";
        containerRef.current.appendChild(app.canvas);
      }
      initializedRef.current = true;
      setReady(true);
    };

    void init();

    return () => {
      cancelled = true;
      if (initializedRef.current) {
        app.destroy(true, { children: true, texture: false, textureSource: false });
      }
      if (appRef.current === app) {
        appRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (!ready || !appRef.current) return;

    const app = appRef.current;
    const stage = app.stage;
    let cancelled = false;

    const loadTextures = async () => {
      if (texturesRef.current) return texturesRef.current;
      const entries = await Promise.all(
        Object.entries(SPRITES).map(async ([key, uri]) => {
          const texture = (await Assets.load(uri)) as Texture;
          return [key, texture] as const;
        })
      );
      const result = Object.fromEntries(entries);
      texturesRef.current = result;
      return result;
    };

    const renderMap = async () => {
      const textures = await loadTextures();
      if (cancelled) return;

      stage.removeChildren().forEach((child) => {
        child.destroy({ children: true });
      });

      const floorLayer = new Container();
      const highlightLayer = new Container();
      const decorLayer = new Container();
      const wallLayer = new Graphics();
      const doorLayer = new Container();
      const characterLayer = new Container();
      const labelLayer = new Container();

      const width =
        bounds.width * TILE_SIZE + Math.max(0, bounds.width - 1) * TILE_GAP + PADDING * 2;
      const height =
        bounds.height * TILE_SIZE + Math.max(0, bounds.height - 1) * TILE_GAP + PADDING * 2;

      app.renderer.resize(width, height);
      app.stage.hitArea = app.screen;

      const local = {
        roomId: localRoomId,
        x: localPosition.x,
        y: localPosition.y
      };
      const localRoom = map.rooms.find((room) => room.id === localRoomId);
      const highlightAllHands = localRoom?.type === "ALL_HANDS";
      const nearDoorKeys = new Set(
        (map.doors ?? [])
          .filter(
            (door) =>
              localRoom &&
              (door.roomId === localRoom.id || door.connectsTo === localRoom.id) &&
              Math.abs(door.x - localPosition.x) + Math.abs(door.y - localPosition.y) <= 1
          )
          .map((door) => door.doorId ?? door.id)
      );

      const inRangeIds = new Set(
        crew
          .filter((member) => member.id !== localId)
          .filter((member) => isAudible(map, local, member))
          .map((member) => member.id)
      );

      const getTilePosition = (x: number, y: number) => ({
        x: PADDING + (x - 1) * TILE_SPAN,
        y: PADDING + (y - 1) * TILE_SPAN
      });

      for (let y = 1; y <= bounds.height; y += 1) {
        for (let x = 1; x <= bounds.width; x += 1) {
          const room = getRoomAt(map, x, y);
          const decor = getDecorAt(map, x, y);
          const isBlocked = Boolean(decor && !decor.walkable);
          const isChair = decor?.kind === "chair";
          const position = getTilePosition(x, y);
          const baseColor = getRoomColor(room?.id);
          const color = room
            ? adjustColor(baseColor, (x + y) % 2 === 0 ? 4 : -2)
            : baseColor;

          const tile = new Graphics();
          tile.rect(0, 0, TILE_SIZE, TILE_SIZE);
          tile.fill({ color });
          tile.x = position.x;
          tile.y = position.y;
          tile.alpha = room ? 1 : 0.6;

          if (room && !isBlocked) {
            tile.eventMode = "static";
            tile.cursor = "pointer";
            const door = getDoorAt(map, x, y);
            tile.on("pointerdown", () => {
              if (door) {
                const key = door.doorId ?? door.id;
                onDoorToggle?.(key);
                return;
              }
              onTileSelect?.(x, y, room.id);
            });
          }

          if (isChair) {
            tile.alpha = 0.85;
          }

          floorLayer.addChild(tile);

          if (room?.id === localRoomId) {
            const distance = getDistance({ x, y }, localPosition);
            const inRange = highlightAllHands || distance <= HEARING_RANGE + 0.2;
            if (inRange) {
              const glow = new Graphics();
              glow.rect(0, 0, TILE_SIZE, TILE_SIZE);
              glow.fill({ color: HIGHLIGHT_COLOR, alpha: 0.18 });
              glow.x = position.x;
              glow.y = position.y;
              highlightLayer.addChild(glow);
            }
          }

          if (room) {
            const neighbors = {
              top: getRoomAt(map, x, y - 1),
              right: getRoomAt(map, x + 1, y),
              bottom: getRoomAt(map, x, y + 1),
              left: getRoomAt(map, x - 1, y)
            };

            const edges: Array<["top" | "right" | "bottom" | "left", boolean]> = [
              ["top", !neighbors.top || neighbors.top.id !== room.id],
              ["right", !neighbors.right || neighbors.right.id !== room.id],
              ["bottom", !neighbors.bottom || neighbors.bottom.id !== room.id],
              ["left", !neighbors.left || neighbors.left.id !== room.id]
            ];

            edges.forEach(([side, needsWall]) => {
              if (!needsWall) return;
              const door = getDoorOnEdge(map, x, y, side);
              const color = door ? (door.open ? HIGHLIGHT_COLOR : DOOR_COLOR) : WALL_COLOR;
              const alpha = door && door.open ? 0.65 : 1;

              const x1 = position.x;
              const y1 = position.y;
              const x2 = position.x + TILE_SIZE;
              const y2 = position.y + TILE_SIZE;

              const drawSegment = (
                sx: number,
                sy: number,
                ex: number,
                ey: number,
                width = WALL_WIDTH
              ) => {
                wallLayer.moveTo(sx, sy).lineTo(ex, ey);
                wallLayer.stroke({ width, color, alpha });
              };

              if (door?.open) {
                const gap = TILE_SIZE * 0.38;
                const doorWidth = Math.max(WALL_WIDTH + 1, 4);
                if (side === "top" || side === "bottom") {
                  const y = side === "top" ? y1 : y2;
                  const mid = (x1 + x2) / 2;
                  drawSegment(x1, y, mid - gap / 2, y, doorWidth);
                  drawSegment(mid + gap / 2, y, x2, y, doorWidth);
                  return;
                }
                const x = side === "left" ? x1 : x2;
                const mid = (y1 + y2) / 2;
                drawSegment(x, y1, x, mid - gap / 2, doorWidth);
                drawSegment(x, mid + gap / 2, x, y2, doorWidth);
                return;
              }

              if (side === "top") {
                drawSegment(x1, y1, x2, y1, door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH);
              }
              if (side === "right") {
                drawSegment(x2, y1, x2, y2, door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH);
              }
              if (side === "bottom") {
                drawSegment(x1, y2, x2, y2, door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH);
              }
              if (side === "left") {
                drawSegment(x1, y1, x1, y2, door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH);
              }
            });
          }
        }
      }

      (map.doors ?? []).forEach((door) => {
        const side = getDoorSide(map, door);
        if (!side) return;
        const position = getTilePosition(door.x, door.y);
        const thickness = Math.max(12, Math.round(WALL_WIDTH * 4));
        const length = Math.round(TILE_SIZE * 0.9);
        const glowPad = Math.round(thickness * 0.55);
        let x = position.x;
        let y = position.y;
        let width = length;
        let height = thickness;

        if (side === "top") {
          x = position.x + (TILE_SIZE - length) / 2;
          y = position.y - thickness / 2;
        }
        if (side === "bottom") {
          x = position.x + (TILE_SIZE - length) / 2;
          y = position.y + TILE_SIZE - thickness / 2;
        }
        if (side === "left") {
          x = position.x - thickness / 2;
          y = position.y + (TILE_SIZE - length) / 2;
          width = thickness;
          height = length;
        }
        if (side === "right") {
          x = position.x + TILE_SIZE - thickness / 2;
          y = position.y + (TILE_SIZE - length) / 2;
          width = thickness;
          height = length;
        }

        const key = door.doorId ?? door.id;
        const isNear = nearDoorKeys.has(key);
        const glow = new Graphics();
        glow.rect(x - glowPad, y - glowPad, width + glowPad * 2, height + glowPad * 2);
        glow.fill({
          color: door.open ? DOOR_OPEN_GLOW : DOOR_CLOSED_GLOW,
          alpha: door.open ? (isNear ? 0.45 : 0.25) : isNear ? 0.35 : 0.18
        });
        glow.eventMode = "none";
        doorLayer.addChild(glow);

        const plate = new Graphics();
        plate.rect(x, y, width, height);
        plate.fill({
          color: door.open ? HIGHLIGHT_COLOR : DOOR_COLOR,
          alpha: door.open ? (isNear ? 1 : 0.85) : 1
        });
        plate.stroke({
          width: isNear ? 3.2 : 2.5,
          color: door.open ? 0x1f4e44 : 0x402214,
          alpha: 0.95
        });
        if (door.open) {
          const stripe = new Graphics();
          const stripeWidth = width * 0.72;
          const stripeHeight = Math.max(2, height * 0.2);
          stripe.rect(
            x + (width - stripeWidth) / 2,
            y + (height - stripeHeight) / 2,
            stripeWidth,
            stripeHeight
          );
          stripe.fill({ color: 0xffffff, alpha: 0.3 });
          stripe.eventMode = "none";
          doorLayer.addChild(stripe);
        } else {
          const inner = new Graphics();
          inner.rect(
            x + width * 0.28,
            y + height * 0.28,
            width * 0.44,
            height * 0.44
          );
          inner.fill({ color: 0x2a1a0f, alpha: 0.95 });
          inner.eventMode = "none";
          doorLayer.addChild(inner);
        }
        const indicator = new Graphics();
        const indicatorSize = Math.max(
          2,
          Math.round(Math.min(width, height) * (isNear ? 0.4 : 0.28))
        );
        indicator.rect(
          x + (width - indicatorSize) / 2,
          y + (height - indicatorSize) / 2,
          indicatorSize,
          indicatorSize
        );
        indicator.fill({
          color: door.open ? 0xffffff : 0x2f170d,
          alpha: door.open ? (isNear ? 0.8 : 0.5) : isNear ? 0.85 : 0.7
        });
        indicator.eventMode = "none";
        doorLayer.addChild(indicator);

        const roomLight = new Graphics();
        const lightSize = Math.max(10, Math.round(TILE_SIZE * 0.32));
        let lightX = position.x + TILE_SIZE / 2 - lightSize / 2;
        let lightY = position.y + TILE_SIZE / 2 - lightSize / 2;
        if (side === "top") lightY = position.y + 2;
        if (side === "bottom") lightY = position.y + TILE_SIZE - lightSize - 2;
        if (side === "left") lightX = position.x + 2;
        if (side === "right") lightX = position.x + TILE_SIZE - lightSize - 2;
        const lightGlow = new Graphics();
        lightGlow.roundRect(lightX - 3, lightY - 3, lightSize + 6, lightSize + 6, 4);
        lightGlow.fill({
          color: door.open ? DOOR_OPEN_GLOW : DOOR_CLOSED_GLOW,
          alpha: 0.35
        });
        lightGlow.eventMode = "none";
        doorLayer.addChild(lightGlow);

        roomLight.roundRect(lightX, lightY, lightSize, lightSize, 2);
        roomLight.fill({
          color: door.open ? HIGHLIGHT_COLOR : DOOR_COLOR,
          alpha: isNear ? 1 : 0.95
        });
        roomLight.stroke({ width: 1.2, color: 0x0b101e, alpha: 0.95 });
        roomLight.eventMode = "none";
        doorLayer.addChild(roomLight);
        plate.eventMode = "static";
        plate.cursor = "pointer";
        plate.on("pointerdown", () => {
          const key = door.doorId ?? door.id;
          onDoorToggle?.(key);
        });
        doorLayer.addChild(plate);
      });

      (map.decor ?? []).forEach((item) => {
        const texture = textures[item.kind];
        if (!texture) return;
        const position = getTilePosition(item.x, item.y);
        const width = item.w * TILE_SIZE + Math.max(0, item.w - 1) * TILE_GAP;
        const height = item.h * TILE_SIZE + Math.max(0, item.h - 1) * TILE_GAP;

        const sprite = new TilingSprite({
          texture,
          width,
          height
        });
        const spriteScale = TILE_SIZE / 16;
        sprite.tileScale.set(spriteScale, spriteScale);
        sprite.x = position.x;
        sprite.y = position.y;
        sprite.alpha = 0.95;
        decorLayer.addChild(sprite);
      });

      const orderedCrew = [...crew].sort((a, b) => {
        if (a.id === localId) return 1;
        if (b.id === localId) return -1;
        return a.name.localeCompare(b.name);
      });

      orderedCrew.forEach((member) => {
        const position = getTilePosition(member.x, member.y);
        const centerX = position.x + TILE_SIZE / 2;
        const centerY = position.y + TILE_SIZE / 2;
        const size = 12;
        const isSelf = member.id === localId;
        const fill = isSelf ? 0xffb86b : 0x7cffc4;
        const border = inRangeIds.has(member.id) ? 0x7cffc4 : 0xffffff;
        const decorAt = getDecorAt(map, member.x, member.y);
        const isSitting = decorAt?.kind === "chair";
        const width = isSitting ? size * 1.2 : size;
        const height = isSitting ? size * 0.48 : size;
        const yOffset = isSitting ? size * 0.35 : 0;
        const radius = isSitting ? 2 : 3;

        if (isSitting) {
          const backrest = new Graphics();
          backrest.roundRect(
            centerX - width / 2,
            centerY - height / 2 - 4,
            width,
            3,
            2
          );
          backrest.fill({ color: fill, alpha: 0.35 });
          characterLayer.addChild(backrest);
        }

        const dot = new Graphics();
        dot.roundRect(
          centerX - width / 2,
          centerY - height / 2 + yOffset,
          width,
          height,
          radius
        );
        dot.fill({ color: fill, alpha: 0.9 });
        dot.stroke({ width: 2, color: border, alpha: 0.7 });
        characterLayer.addChild(dot);

        const label = new Text({
          text: member.name,
          style: {
            fontFamily: '"Press Start 2P", system-ui',
            fontSize: 6,
            fill: 0xa0accf
          }
        });
        label.x = centerX - label.width / 2;
        label.y = position.y + TILE_SIZE + 4;
        label.alpha = 0.8;
        labelLayer.addChild(label);
      });

      stage.addChild(
        floorLayer,
        highlightLayer,
        decorLayer,
        wallLayer,
        doorLayer,
        characterLayer,
        labelLayer
      );
      app.render();
    };

    void renderMap();

    return () => {
      cancelled = true;
    };
  }, [bounds, crew, localId, localPosition, localRoomId, map, onDoorToggle, onTileSelect, ready]);

  return (
    <div className="ship-map">
      <div className="ship-deck">
        <div className="ship-canvas" ref={containerRef} />
      </div>
    </div>
  );
}
