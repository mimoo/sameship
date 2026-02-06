import {
  Assets,
  type Container,
  Graphics,
  Text,
  type Texture,
  TilingSprite,
} from "pixi.js";
import {
  type DoorTile,
  getDecorAt,
  getDoorAt,
  getMapBounds,
  getRoomAt,
  type ShipMap,
} from "@/lib/map";

// ---- constants ----
export const TILE_SIZE = 40;
export const TILE_GAP = 1;
export const TILE_SPAN = TILE_SIZE + TILE_GAP;
export const PADDING = 14;
export const WALL_WIDTH = 3;
export const WALL_COLOR = 0x5b_7f_a1;
export const DOOR_COLOR = 0xff_9e_5c;
export const HIGHLIGHT_COLOR = 0x6f_ff_e0;

// ---- sprite data URIs ----
export const SPRITES: Record<string, string> = {
  console:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c1224%27%2F%3E%3Crect%20x%3D%271%27%20y%3D%274%27%20width%3D%2714%27%20height%3D%279%27%20fill%3D%27%231a2b45%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%275%27%20width%3D%2712%27%20height%3D%273%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%279%27%20width%3D%275%27%20height%3D%272%27%20fill%3D%27%237cffc4%27%2F%3E%3Crect%20x%3D%278%27%20y%3D%279%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%23ffb86b%27%2F%3E%3C%2Fsvg%3E",
  desk: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231a120c%27%2F%3E%3Crect%20x%3D%271%27%20y%3D%275%27%20width%3D%2714%27%20height%3D%274%27%20fill%3D%27%237a4f2b%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%279%27%20width%3D%273%27%20height%3D%275%27%20fill%3D%27%235b3a1f%27%2F%3E%3Crect%20x%3D%2711%27%20y%3D%279%27%20width%3D%273%27%20height%3D%275%27%20fill%3D%27%235b3a1f%27%2F%3E%3C%2Fsvg%3E",
  chair:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230e1418%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%274%27%20width%3D%276%27%20height%3D%273%27%20fill%3D%27%232a3a36%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%277%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%231f2d2a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%2711%27%20width%3D%271%27%20height%3D%273%27%20fill%3D%27%230a0f12%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%2711%27%20width%3D%271%27%20height%3D%273%27%20fill%3D%27%230a0f12%27%2F%3E%3C%2Fsvg%3E",
  rack: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%272%27%20width%3D%2710%27%20height%3D%2712%27%20fill%3D%27%2318263d%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%273%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%232a3f5c%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%279%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%232a3f5c%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%2712%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%233fb6ff%27%2F%3E%3C%2Fsvg%3E",
  medpod:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230f1614%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%274%27%20width%3D%2712%27%20height%3D%278%27%20fill%3D%27%23193129%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%275%27%20width%3D%2710%27%20height%3D%276%27%20fill%3D%27%232e5747%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%274%27%20fill%3D%27%237cffc4%27%2F%3E%3C%2Fsvg%3E",
  crate:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231a120c%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%273%27%20width%3D%2712%27%20height%3D%2710%27%20fill%3D%27%235c3a1c%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%274%27%20width%3D%2710%27%20height%3D%278%27%20fill%3D%27%237a4a24%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%274%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%232b1a0d%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%278%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%232b1a0d%27%2F%3E%3Crect%20x%3D%277%27%20y%3D%274%27%20width%3D%271%27%20height%3D%277%27%20fill%3D%27%232b1a0d%27%2F%3E%3C%2Fsvg%3E",
  sofa: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231c140e%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%276%27%20width%3D%2712%27%20height%3D%275%27%20fill%3D%27%235a3a22%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%275%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%23724829%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%2711%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%233b2416%27%2F%3E%3C%2Fsvg%3E",
  plant:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c111b%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%2710%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%234b2e1a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%279%27%20width%3D%274%27%20height%3D%271%27%20fill%3D%27%236b3c1f%27%2F%3E%3Crect%20x%3D%277%27%20y%3D%276%27%20width%3D%272%27%20height%3D%274%27%20fill%3D%27%233bd27d%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%277%27%20width%3D%272%27%20height%3D%273%27%20fill%3D%27%232c8f5a%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%277%27%20width%3D%272%27%20height%3D%273%27%20fill%3D%27%232c8f5a%27%2F%3E%3C%2Fsvg%3E",
  terminal:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%272%27%20width%3D%278%27%20height%3D%2710%27%20fill%3D%27%2319263d%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%273%27%20width%3D%276%27%20height%3D%276%27%20fill%3D%27%235fe3ff%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%2710%27%20width%3D%276%27%20height%3D%271%27%20fill%3D%27%233b4e6b%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%2712%27%20width%3D%274%27%20height%3D%272%27%20fill%3D%27%23111a2c%27%2F%3E%3C%2Fsvg%3E",
  locker:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%272%27%20width%3D%2710%27%20height%3D%2712%27%20fill%3D%27%23273d5a%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%273%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%277%27%20width%3D%278%27%20height%3D%272%27%20fill%3D%27%233fb6ff%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%275%27%20width%3D%272%27%20height%3D%271%27%20fill%3D%27%230b1220%27%2F%3E%3C%2Fsvg%3E",
  holo: "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230c111b%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%2710%27%20width%3D%278%27%20height%3D%273%27%20fill%3D%27%231c2a3a%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%277%27%20width%3D%274%27%20height%3D%273%27%20fill%3D%27%2324425a%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%274%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%276%27%20width%3D%278%27%20height%3D%271%27%20fill%3D%27%237cffc4%27%2F%3E%3C%2Fsvg%3E",
  reactor:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230e1018%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%274%27%20width%3D%2710%27%20height%3D%278%27%20fill%3D%27%233b1f2f%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%276%27%20width%3D%276%27%20height%3D%274%27%20fill%3D%27%23ff6b6b%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%277%27%20width%3D%274%27%20height%3D%272%27%20fill%3D%27%23ffb86b%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%278%27%20width%3D%271%27%20height%3D%272%27%20fill%3D%27%233b1f2f%27%2F%3E%3Crect%20x%3D%2713%27%20y%3D%278%27%20width%3D%271%27%20height%3D%272%27%20fill%3D%27%233b1f2f%27%2F%3E%3C%2Fsvg%3E",
  window:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1022%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%272%27%20width%3D%2712%27%20height%3D%2712%27%20fill%3D%27%231f3f6b%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%273%27%20width%3D%2710%27%20height%3D%2710%27%20fill%3D%27%235fe3ff%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%274%27%20width%3D%272%27%20height%3D%272%27%20fill%3D%27%23ffffff%27%2F%3E%3Crect%20x%3D%279%27%20y%3D%276%27%20width%3D%272%27%20height%3D%272%27%20fill%3D%27%23c5f7ff%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%279%27%20width%3D%272%27%20height%3D%272%27%20fill%3D%27%23c5f7ff%27%2F%3E%3C%2Fsvg%3E",
  server:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%274%27%20y%3D%271%27%20width%3D%278%27%20height%3D%2714%27%20fill%3D%27%231a2a45%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%273%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%277%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%237cffc4%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%2711%27%20width%3D%276%27%20height%3D%272%27%20fill%3D%27%23ffb86b%27%2F%3E%3C%2Fsvg%3E",
  beacon:
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%230b1220%27%2F%3E%3Crect%20x%3D%275%27%20y%3D%275%27%20width%3D%276%27%20height%3D%276%27%20fill%3D%27%234fd6ff%27%2F%3E%3Crect%20x%3D%276%27%20y%3D%276%27%20width%3D%274%27%20height%3D%274%27%20fill%3D%27%237cffc4%27%2F%3E%3Crect%20x%3D%277%27%20y%3D%277%27%20width%3D%272%27%20height%3D%272%27%20fill%3D%27%23ffffff%27%2F%3E%3C%2Fsvg%3E",
};

// ---- color helpers ----
export const adjustColor = (color: number, delta: number) => {
  const r = Math.min(255, Math.max(0, ((color >> 16) & 0xff) + delta));
  const g = Math.min(255, Math.max(0, ((color >> 8) & 0xff) + delta));
  const b = Math.min(255, Math.max(0, (color & 0xff) + delta));
  return (r << 16) | (g << 8) | b;
};

export const getRoomColor = (roomId?: string) => {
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
      return 0x0f_17_2a;
  }
};

// ---- coordinate helpers ----
export const getTilePosition = (x: number, y: number) => ({
  x: PADDING + (x - 1) * TILE_SPAN,
  y: PADDING + (y - 1) * TILE_SPAN,
});

export const screenToTile = (px: number, py: number) => {
  const tx = Math.floor((px - PADDING) / TILE_SPAN) + 1;
  const ty = Math.floor((py - PADDING) / TILE_SPAN) + 1;
  return { x: tx, y: ty };
};

// ---- door helpers ----
export const getDoorSide = (
  map: ShipMap,
  door: DoorTile
): "top" | "right" | "bottom" | "left" | null => {
  const room = getRoomAt(map, door.x, door.y);
  if (!room) {
    return null;
  }
  const top = getRoomAt(map, door.x, door.y - 1);
  const right = getRoomAt(map, door.x + 1, door.y);
  const bottom = getRoomAt(map, door.x, door.y + 1);
  const left = getRoomAt(map, door.x - 1, door.y);
  if (top?.id === door.connectsTo) {
    return "top";
  }
  if (right?.id === door.connectsTo) {
    return "right";
  }
  if (bottom?.id === door.connectsTo) {
    return "bottom";
  }
  if (left?.id === door.connectsTo) {
    return "left";
  }
  return null;
};

export const getDoorOnEdge = (
  map: ShipMap,
  x: number,
  y: number,
  side: "top" | "right" | "bottom" | "left"
) => {
  const doorHere = getDoorAt(map, x, y);
  if (doorHere) {
    const sideHere = getDoorSide(map, doorHere);
    if (sideHere === side) {
      return doorHere;
    }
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
    if (sideThere === offset.opposite) {
      return doorThere;
    }
  }
  return null;
};

// ---- texture loading ----
let _textureCache: Record<string, Texture> | null = null;

export const loadSpriteTextures = async (): Promise<
  Record<string, Texture>
> => {
  if (_textureCache) {
    return _textureCache;
  }
  const entries = await Promise.all(
    Object.entries(SPRITES).map(async ([key, uri]) => {
      const texture = (await Assets.load(uri)) as Texture;
      return [key, texture] as const;
    })
  );
  _textureCache = Object.fromEntries(entries);
  return _textureCache;
};

// ---- map dimension helper ----
export const getMapPixelSize = (map: ShipMap) => {
  const bounds = getMapBounds(map);
  const width =
    bounds.width * TILE_SIZE +
    Math.max(0, bounds.width - 1) * TILE_GAP +
    PADDING * 2;
  const height =
    bounds.height * TILE_SIZE +
    Math.max(0, bounds.height - 1) * TILE_GAP +
    PADDING * 2;
  return { width, height, bounds };
};

// ---- rendering functions ----

export const renderFloors = (
  map: ShipMap,
  floorLayer: Container,
  bounds: { width: number; height: number }
) => {
  for (let y = 1; y <= bounds.height; y += 1) {
    for (let x = 1; x <= bounds.width; x += 1) {
      const room = getRoomAt(map, x, y);
      const decor = getDecorAt(map, x, y);
      const isChair = decor?.kind === "chair";
      const position = getTilePosition(x, y);
      const baseColor = getRoomColor(room?.id);
      const color = room
        ? adjustColor(baseColor, (x + y) % 2 === 0 ? 10 : -6)
        : baseColor;

      const tile = new Graphics();
      tile.rect(0, 0, TILE_SIZE, TILE_SIZE);
      tile.fill({ color });
      tile.x = position.x;
      tile.y = position.y;
      tile.alpha = room ? (isChair ? 0.85 : 1) : 0.6;
      floorLayer.addChild(tile);
    }
  }
};

export const renderWalls = (
  map: ShipMap,
  wallLayer: Graphics,
  bounds: { width: number; height: number }
) => {
  for (let y = 1; y <= bounds.height; y += 1) {
    for (let x = 1; x <= bounds.width; x += 1) {
      const room = getRoomAt(map, x, y);
      if (!room) {
        continue;
      }
      const position = getTilePosition(x, y);
      const neighbors = {
        top: getRoomAt(map, x, y - 1),
        right: getRoomAt(map, x + 1, y),
        bottom: getRoomAt(map, x, y + 1),
        left: getRoomAt(map, x - 1, y),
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
        const door = getDoorOnEdge(map, x, y, side);
        const color = door
          ? door.open
            ? HIGHLIGHT_COLOR
            : DOOR_COLOR
          : WALL_COLOR;
        const alpha = door?.open ? 0.65 : 1;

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
            const wy = side === "top" ? y1 : y2;
            const mid = (x1 + x2) / 2;
            drawSegment(x1, wy, mid - gap / 2, wy, doorWidth);
            drawSegment(mid + gap / 2, wy, x2, wy, doorWidth);
            return;
          }
          const wx = side === "left" ? x1 : x2;
          const mid = (y1 + y2) / 2;
          drawSegment(wx, y1, wx, mid - gap / 2, doorWidth);
          drawSegment(wx, mid + gap / 2, wx, y2, doorWidth);
          return;
        }

        if (side === "top") {
          drawSegment(
            x1,
            y1,
            x2,
            y1,
            door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH
          );
        }
        if (side === "right") {
          drawSegment(
            x2,
            y1,
            x2,
            y2,
            door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH
          );
        }
        if (side === "bottom") {
          drawSegment(
            x1,
            y2,
            x2,
            y2,
            door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH
          );
        }
        if (side === "left") {
          drawSegment(
            x1,
            y1,
            x1,
            y2,
            door ? Math.max(WALL_WIDTH + 1, 4) : WALL_WIDTH
          );
        }
      });
    }
  }
};

export const renderDoors = (map: ShipMap, doorLayer: Container) => {
  (map.doors ?? []).forEach((door) => {
    const side = getDoorSide(map, door);
    if (!side) {
      return;
    }
    const position = getTilePosition(door.x, door.y);

    const lightSize = Math.max(8, Math.round(TILE_SIZE * 0.26));
    let lightX = position.x + TILE_SIZE / 2 - lightSize / 2;
    let lightY = position.y + TILE_SIZE / 2 - lightSize / 2;
    if (side === "top") {
      lightY = position.y + 2;
    }
    if (side === "bottom") {
      lightY = position.y + TILE_SIZE - lightSize - 2;
    }
    if (side === "left") {
      lightX = position.x + 2;
    }
    if (side === "right") {
      lightX = position.x + TILE_SIZE - lightSize - 2;
    }

    const roomLight = new Graphics();
    roomLight.roundRect(lightX, lightY, lightSize, lightSize, 2);
    roomLight.fill({
      color: door.open ? HIGHLIGHT_COLOR : DOOR_COLOR,
      alpha: 0.9,
    });
    roomLight.stroke({ width: 1.2, color: 0x0b_10_1e, alpha: 0.95 });
    roomLight.eventMode = "none";
    doorLayer.addChild(roomLight);
  });
};

export const renderDecor = (
  map: ShipMap,
  decorLayer: Container,
  textures: Record<string, Texture>
) => {
  (map.decor ?? []).forEach((item) => {
    const texture = textures[item.kind];
    if (!texture) {
      return;
    }
    const position = getTilePosition(item.x, item.y);
    const width = item.w * TILE_SIZE + Math.max(0, item.w - 1) * TILE_GAP;
    const height = item.h * TILE_SIZE + Math.max(0, item.h - 1) * TILE_GAP;

    const sprite = new TilingSprite({ texture, width, height });
    const spriteScale = TILE_SIZE / 16;
    sprite.tileScale.set(spriteScale, spriteScale);
    sprite.x = position.x;
    sprite.y = position.y;
    sprite.alpha = 1;
    decorLayer.addChild(sprite);
  });
};

export const renderRoomLabels = (map: ShipMap, labelLayer: Container) => {
  map.rooms.forEach((room) => {
    const cx = room.x + room.w / 2;
    const cy = room.y + room.h / 2;
    const position = getTilePosition(Math.round(cx), Math.round(cy));
    const label = new Text({
      text: room.name,
      style: {
        fontFamily: '"Press Start 2P", system-ui',
        fontSize: 6,
        fill: 0xa0_ac_cf,
      },
    });
    label.x = position.x + TILE_SIZE / 2 - label.width / 2;
    label.y = position.y + TILE_SIZE / 2 - label.height / 2;
    label.alpha = 0.5;
    labelLayer.addChild(label);
  });
};
