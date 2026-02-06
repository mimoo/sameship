"use client";

import {
  Application,
  Container,
  Graphics,
  Rectangle,
  Text,
  type Texture,
} from "pixi.js";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  type CrewMember,
  getDecorAt,
  getDistance,
  getDoorAt,
  getMapBounds,
  getRoomAt,
  HEARING_RANGE,
  isAudible,
  type ShipMap,
} from "@/lib/map";
import {
  DOOR_COLOR,
  getDoorSide,
  getMapPixelSize,
  getTilePosition,
  HIGHLIGHT_COLOR,
  loadSpriteTextures,
  renderDecor,
  renderFloors,
  renderWalls,
  TILE_SIZE,
  TILE_SPAN,
  WALL_WIDTH,
} from "@/lib/pixi-map-renderer";

interface ShipMapProps {
  map: ShipMap;
  crew: CrewMember[];
  localId?: string | null;
  localRoomId: string;
  localPosition: { x: number; y: number };
  onTileSelect?: (x: number, y: number, roomId: string) => void;
  onDoorToggle?: (doorId: string) => void;
}

export default function ShipMap({
  map,
  crew,
  localId,
  localRoomId,
  localPosition,
  onTileSelect,
  onDoorToggle,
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

  useEffect(() => {
    if (!(ready && appRef.current)) {
      return;
    }

    const app = appRef.current;
    const stage = app.stage;
    let cancelled = false;

    const renderMap = async () => {
      const textures = texturesRef.current ?? (await loadSpriteTextures());
      texturesRef.current = textures;
      if (cancelled) {
        return;
      }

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

      const { width, height } = getMapPixelSize(map);

      app.renderer.resize(width, height);
      app.canvas.style.width = "100%";
      app.canvas.style.height = "auto";
      app.stage.hitArea = app.screen;

      const local = {
        roomId: localRoomId,
        x: localPosition.x,
        y: localPosition.y,
      };
      const localRoom = map.rooms.find((room) => room.id === localRoomId);
      const highlightAllHands = localRoom?.type === "ALL_HANDS";
      const nearDoorKeys = new Set(
        (map.doors ?? [])
          .filter(
            (door) =>
              localRoom &&
              (door.roomId === localRoom.id ||
                door.connectsTo === localRoom.id) &&
              Math.abs(door.x - localPosition.x) +
                Math.abs(door.y - localPosition.y) <=
                1
          )
          .map((door) => door.doorId ?? door.id)
      );

      const inRangeIds = new Set(
        crew
          .filter((member) => member.id !== localId)
          .filter((member) => isAudible(map, local, member))
          .map((member) => member.id)
      );

      // Use shared rendering for floors, walls, decor, doors
      renderFloors(map, floorLayer, bounds);

      // Add per-tile interactivity and hearing-range highlight on top of shared floors
      for (let y = 1; y <= bounds.height; y += 1) {
        for (let x = 1; x <= bounds.width; x += 1) {
          const room = getRoomAt(map, x, y);
          const decor = getDecorAt(map, x, y);
          const isBlocked = Boolean(decor && !decor.walkable);
          const position = getTilePosition(x, y);

          if (room && !isBlocked) {
            const hitTile = new Graphics();
            hitTile.rect(0, 0, TILE_SIZE, TILE_SIZE);
            hitTile.fill({ color: 0x00_00_00, alpha: 0.001 });
            hitTile.x = position.x;
            hitTile.y = position.y;
            hitTile.eventMode = "static";
            hitTile.cursor = "pointer";
            const door = getDoorAt(map, x, y);
            hitTile.on("pointerdown", () => {
              if (door) {
                const key = door.doorId ?? door.id;
                onDoorToggle?.(key);
                return;
              }
              onTileSelect?.(x, y, room.id);
            });
            floorLayer.addChild(hitTile);
          }

          if (room?.id === localRoomId) {
            const distance = getDistance({ x, y }, localPosition);
            const inRange =
              highlightAllHands || distance <= HEARING_RANGE + 0.2;
            if (inRange) {
              const glow = new Graphics();
              glow.rect(0, 0, TILE_SIZE, TILE_SIZE);
              glow.fill({ color: HIGHLIGHT_COLOR, alpha: 0.18 });
              glow.x = position.x;
              glow.y = position.y;
              highlightLayer.addChild(glow);
            }
          }
        }
      }

      renderDecor(map, decorLayer, textures);
      renderWalls(map, wallLayer, bounds);

      // Door rendering: use shared door lights + add game-specific hitboxes and near-door indicators
      (map.doors ?? []).forEach((door) => {
        const side = getDoorSide(map, door);
        if (!side) {
          return;
        }
        const position = getTilePosition(door.x, door.y);
        const thickness = WALL_WIDTH;
        const length = Math.round(TILE_SIZE * 0.9);
        let hx = position.x;
        let hy = position.y;
        let hw = length;
        let hh = thickness;

        if (side === "top") {
          hx = position.x + (TILE_SIZE - length) / 2;
          hy = position.y - thickness / 2;
        }
        if (side === "bottom") {
          hx = position.x + (TILE_SIZE - length) / 2;
          hy = position.y + TILE_SIZE - thickness / 2;
        }
        if (side === "left") {
          hx = position.x - thickness / 2;
          hy = position.y + (TILE_SIZE - length) / 2;
          hw = thickness;
          hh = length;
        }
        if (side === "right") {
          hx = position.x + TILE_SIZE - thickness / 2;
          hy = position.y + (TILE_SIZE - length) / 2;
          hw = thickness;
          hh = length;
        }

        const key = door.doorId ?? door.id;
        const isNear = nearDoorKeys.has(key);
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
          alpha: isNear ? 1 : 0.9,
        });
        roomLight.stroke({ width: 1.2, color: 0x0b_10_1e, alpha: 0.95 });
        roomLight.eventMode = "none";
        doorLayer.addChild(roomLight);

        const hitbox = new Graphics();
        hitbox.hitArea = new Rectangle(hx, hy, hw, hh);
        hitbox.eventMode = "static";
        hitbox.cursor = "pointer";
        hitbox.on("pointerdown", () => {
          onDoorToggle?.(key);
        });
        doorLayer.addChild(hitbox);
      });

      // Hearing range circle overlay
      {
        const rangePixels = (HEARING_RANGE + 0.5) * TILE_SPAN;
        const localPos = getTilePosition(localPosition.x, localPosition.y);
        const cx = localPos.x + TILE_SIZE / 2;
        const cy = localPos.y + TILE_SIZE / 2;
        const rangeCircle = new Graphics();
        rangeCircle.circle(cx, cy, rangePixels);
        rangeCircle.fill({ color: HIGHLIGHT_COLOR, alpha: 0.04 });
        rangeCircle.stroke({ width: 1.5, color: HIGHLIGHT_COLOR, alpha: 0.25 });
        highlightLayer.addChild(rangeCircle);
      }

      // Crew rendering (game-specific)
      const orderedCrew = [...crew].sort((a, b) => {
        if (a.id === localId) {
          return 1;
        }
        if (b.id === localId) {
          return -1;
        }
        return a.name.localeCompare(b.name);
      });

      orderedCrew.forEach((member) => {
        const position = getTilePosition(member.x, member.y);
        const centerX = position.x + TILE_SIZE / 2;
        const centerY = position.y + TILE_SIZE / 2;
        const isSelf = member.id === localId;
        const isInRange = inRangeIds.has(member.id);
        const fill = isSelf ? 0xff_b8_6b : isInRange ? 0x7c_ff_c4 : 0x5b_8f_a8;
        const border = isSelf
          ? 0xff_d2_8a
          : isInRange
            ? 0x7c_ff_c4
            : 0x8f_aa_bb;
        const decorAt = getDecorAt(map, member.x, member.y);
        const isSitting = decorAt?.kind === "chair";

        // Glow ring for in-range or self members
        if (isInRange || isSelf) {
          const glowRing = new Graphics();
          glowRing.circle(centerX, centerY + (isSitting ? 3 : 0), 12);
          glowRing.fill({ color: fill, alpha: 0.12 });
          glowRing.stroke({ width: 1, color: fill, alpha: 0.25 });
          characterLayer.addChild(glowRing);
        }

        if (isSitting) {
          const backrest = new Graphics();
          backrest.roundRect(centerX - 7, centerY - 2, 14, 3, 2);
          backrest.fill({ color: fill, alpha: 0.35 });
          characterLayer.addChild(backrest);

          const seat = new Graphics();
          seat.roundRect(centerX - 7, centerY + 1, 14, 6, 2);
          seat.fill({ color: fill, alpha: 0.85 });
          seat.stroke({ width: 1.5, color: border, alpha: 0.7 });
          characterLayer.addChild(seat);
        } else {
          // Hexagonal-style avatar: draw a 6-sided polygon
          const hexRadius = 7;
          const hex = new Graphics();
          const points: number[] = [];
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            points.push(
              centerX + hexRadius * Math.cos(angle),
              centerY + hexRadius * Math.sin(angle)
            );
          }
          hex.poly(points);
          hex.fill({ color: fill, alpha: 0.9 });
          hex.stroke({ width: 1.5, color: border, alpha: 0.8 });
          characterLayer.addChild(hex);

          // Inner highlight
          const innerHex = new Graphics();
          const innerRadius = 3.5;
          const innerPoints: number[] = [];
          for (let i = 0; i < 6; i++) {
            const angle = (Math.PI / 3) * i - Math.PI / 6;
            innerPoints.push(
              centerX + innerRadius * Math.cos(angle),
              centerY + innerRadius * Math.sin(angle)
            );
          }
          innerHex.poly(innerPoints);
          innerHex.fill({ color: 0xff_ff_ff, alpha: 0.25 });
          characterLayer.addChild(innerHex);
        }

        const label = new Text({
          text: member.name,
          style: {
            fontFamily: '"Press Start 2P", system-ui',
            fontSize: 6,
            fill: isSelf ? 0xff_d2_8a : isInRange ? 0x7c_ff_c4 : 0xa0_ac_cf,
          },
        });
        label.x = centerX - label.width / 2;
        label.y = position.y + TILE_SIZE + 4;
        label.alpha = 0.85;
        labelLayer.addChild(label);
      });

      // Room name labels (Orbitron-style)
      const roomLabelLayer = new Container();
      map.rooms.forEach((room) => {
        const cx = room.x + room.w / 2;
        const cy = room.y + room.h / 2;
        const pos = getTilePosition(Math.round(cx), Math.round(cy));
        const rl = new Text({
          text: room.name.toUpperCase(),
          style: {
            fontFamily: '"Orbitron", "Press Start 2P", system-ui',
            fontSize: 7,
            fill: 0x5b_7f_a1,
            letterSpacing: 1.5,
          },
        });
        rl.x = pos.x + TILE_SIZE / 2 - rl.width / 2;
        rl.y = pos.y + TILE_SIZE / 2 - rl.height / 2;
        rl.alpha = 0.35;
        roomLabelLayer.addChild(rl);
      });

      stage.addChild(
        floorLayer,
        highlightLayer,
        decorLayer,
        wallLayer,
        roomLabelLayer,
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
  }, [
    bounds,
    crew,
    localId,
    localPosition,
    localRoomId,
    map,
    onDoorToggle,
    onTileSelect,
    ready,
  ]);

  return (
    <div className="ship-map">
      <div className="ship-deck">
        <div className="ship-canvas" ref={containerRef} />
      </div>
    </div>
  );
}
