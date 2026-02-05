"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Application,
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
const WALL_WIDTH = 3;
const WALL_COLOR = 0x3b5a76;
const DOOR_COLOR = 0xffc27d;
const HIGHLIGHT_COLOR = 0x7cffc4;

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
    "data:image/svg+xml;utf8,%3Csvg%20xmlns%3D%27http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%27%20width%3D%2716%27%20height%3D%2716%27%20viewBox%3D%270%200%2016%2016%27%20shape-rendering%3D%27crispEdges%27%3E%3Crect%20width%3D%2716%27%20height%3D%2716%27%20fill%3D%27%231c140e%27%2F%3E%3Crect%20x%3D%272%27%20y%3D%276%27%20width%3D%2712%27%20height%3D%275%27%20fill%3D%27%235a3a22%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%275%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%23724829%27%2F%3E%3Crect%20x%3D%273%27%20y%3D%2711%27%20width%3D%2710%27%20height%3D%272%27%20fill%3D%27%233b2416%27%2F%3E%3C%2Fsvg%3E"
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

const getRoomColor = (roomId?: string) => {
  switch (roomId) {
    case "nav":
      return 0x121c36;
    case "bridge":
      return 0x132a2a;
    case "comms":
      return 0x141f35;
    case "obs":
      return 0x13262f;
    case "commons":
      return 0x121a2f;
    case "lounge":
      return 0x221a16;
    case "lab":
      return 0x12222b;
    case "engine":
      return 0x241616;
    case "canteen":
      return 0x221c14;
    case "cargo":
      return 0x201814;
    case "quarters":
      return 0x1a1622;
    case "med":
      return 0x13231d;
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
    const textures = texturesRef.current ??
      Object.fromEntries(
        Object.entries(SPRITES).map(([key, uri]) => {
          const img = new Image();
          img.src = uri;
          return [key, Texture.from(img)];
        })
      );

    texturesRef.current = textures;

    stage.removeChildren().forEach((child) => {
      child.destroy({ children: true });
    });

    const floorLayer = new Container();
    const highlightLayer = new Container();
    const decorLayer = new Container();
    const wallLayer = new Graphics();
    const characterLayer = new Container();
    const labelLayer = new Container();

    const width =
      bounds.width * TILE_SIZE + Math.max(0, bounds.width - 1) * TILE_GAP + PADDING * 2;
    const height =
      bounds.height * TILE_SIZE + Math.max(0, bounds.height - 1) * TILE_GAP + PADDING * 2;

    app.renderer.resize(width, height);

    const local = {
      roomId: localRoomId,
      x: localPosition.x,
      y: localPosition.y
    };
    const localRoom = map.rooms.find((room) => room.id === localRoomId);
    const highlightAllHands = localRoom?.type === "ALL_HANDS";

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
        const color = getRoomColor(room?.id);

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
            if (door?.open) return;
            const color = door ? DOOR_COLOR : WALL_COLOR;

            const x1 = position.x;
            const y1 = position.y;
            const x2 = position.x + TILE_SIZE;
            const y2 = position.y + TILE_SIZE;

            if (side === "top") {
              wallLayer.moveTo(x1, y1).lineTo(x2, y1);
            }
            if (side === "right") {
              wallLayer.moveTo(x2, y1).lineTo(x2, y2);
            }
            if (side === "bottom") {
              wallLayer.moveTo(x1, y2).lineTo(x2, y2);
            }
            if (side === "left") {
              wallLayer.moveTo(x1, y1).lineTo(x1, y2);
            }
            wallLayer.stroke({ width: WALL_WIDTH, color, alpha: 1 });
          });
        }
      }
    }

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

      const dot = new Graphics();
      dot.roundRect(centerX - size / 2, centerY - size / 2, size, size, 3);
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

    stage.addChild(floorLayer, highlightLayer, decorLayer, wallLayer, characterLayer, labelLayer);
    app.render();
  }, [bounds, crew, localId, localPosition, localRoomId, map, onDoorToggle, onTileSelect, ready]);

  return (
    <div className="ship-map">
      <div className="ship-deck">
        <div className="ship-canvas" ref={containerRef} />
      </div>
    </div>
  );
}
