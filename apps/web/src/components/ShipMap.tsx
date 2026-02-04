"use client";

import {
  HEARING_RANGE,
  getDistance,
  getDecorAt,
  getDoorAt,
  getMapBounds,
  getRoomAt,
  isAudible,
  type CrewMember,
  type ShipMap
} from "@/lib/map";

type ShipMapProps = {
  map: ShipMap;
  crew: CrewMember[];
  localId?: string | null;
  localRoomId: string;
  localPosition: { x: number; y: number };
  onTileSelect?: (x: number, y: number, roomId: string) => void;
  onDoorToggle?: (doorId: string) => void;
};

const getTileClass = (roomType?: string) => {
  if (!roomType) return "tile tile-void";
  if (roomType === "PRIVATE") return "tile tile-private";
  if (roomType === "ALL_HANDS") return "tile tile-allhands";
  return "tile tile-open";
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
  const bounds = getMapBounds(map);
  const gridStyle = {
    gridTemplateColumns: `repeat(${bounds.width}, var(--tile-size))`,
    gridTemplateRows: `repeat(${bounds.height}, var(--tile-size))`
  } as const;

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

  const tiles = [];
  for (let y = 1; y <= bounds.height; y += 1) {
    for (let x = 1; x <= bounds.width; x += 1) {
      const room = getRoomAt(map, x, y);
      const door = getDoorAt(map, x, y);
      const decor = getDecorAt(map, x, y);
      const isBlocked = Boolean(decor && !decor.walkable);
      const isChair = decor?.kind === "chair";
      const inRange =
        room?.id === localRoomId &&
        (highlightAllHands || getDistance({ x, y }, localPosition) <= HEARING_RANGE + 0.2);

      const neighborTop = getRoomAt(map, x, y - 1);
      const neighborRight = getRoomAt(map, x + 1, y);
      const neighborBottom = getRoomAt(map, x, y + 1);
      const neighborLeft = getRoomAt(map, x - 1, y);
      const doorTop = getDoorAt(map, x, y - 1);
      const doorRight = getDoorAt(map, x + 1, y);
      const doorBottom = getDoorAt(map, x, y + 1);
      const doorLeft = getDoorAt(map, x - 1, y);

      let wallTop = Boolean(room && (!neighborTop || neighborTop.id !== room.id));
      let wallRight = Boolean(room && (!neighborRight || neighborRight.id !== room.id));
      let wallBottom = Boolean(room && (!neighborBottom || neighborBottom.id !== room.id));
      let wallLeft = Boolean(room && (!neighborLeft || neighborLeft.id !== room.id));

      let doorSide: "top" | "right" | "bottom" | "left" | null = null;
      if (door && room) {
        if (neighborTop?.id === door.connectsTo) doorSide = "top";
        if (neighborRight?.id === door.connectsTo) doorSide = "right";
        if (neighborBottom?.id === door.connectsTo) doorSide = "bottom";
        if (neighborLeft?.id === door.connectsTo) doorSide = "left";
        if (door.open && doorSide) {
          if (doorSide === "top") wallTop = false;
          if (doorSide === "right") wallRight = false;
          if (doorSide === "bottom") wallBottom = false;
          if (doorSide === "left") wallLeft = false;
        }
      }

      if (room) {
        if (doorTop?.open && doorTop.connectsTo === room.id) wallTop = false;
        if (doorRight?.open && doorRight.connectsTo === room.id) wallRight = false;
        if (doorBottom?.open && doorBottom.connectsTo === room.id) wallBottom = false;
        if (doorLeft?.open && doorLeft.connectsTo === room.id) wallLeft = false;
      }

      const wallWidth = "3px";
      const thinWidth = "1px";
      const wallColor = "rgba(82, 214, 255, 0.45)";
      const doorColor = "rgba(255, 184, 107, 0.9)";
      tiles.push(
        <button
          key={`${x}-${y}`}
          type="button"
          className={`${getTileClass(room?.type)}${inRange ? " tile-in-range" : ""}${
            door ? ` tile-door ${door.open ? "open" : "closed"}` : ""
          }${isBlocked ? " tile-blocked" : ""}${isChair ? " tile-chair" : ""}`}
          style={{
            gridColumn: x,
            gridRow: y,
            borderTopWidth: wallTop ? wallWidth : thinWidth,
            borderRightWidth: wallRight ? wallWidth : thinWidth,
            borderBottomWidth: wallBottom ? wallWidth : thinWidth,
            borderLeftWidth: wallLeft ? wallWidth : thinWidth,
            borderTopColor:
              doorSide === "top" && door && !door.open ? doorColor : wallTop ? wallColor : undefined,
            borderRightColor:
              doorSide === "right" && door && !door.open ? doorColor : wallRight ? wallColor : undefined,
            borderBottomColor:
              doorSide === "bottom" && door && !door.open ? doorColor : wallBottom ? wallColor : undefined,
            borderLeftColor:
              doorSide === "left" && door && !door.open ? doorColor : wallLeft ? wallColor : undefined
          }}
          onClick={() => {
            if (door) {
              const key = door.doorId ?? door.id;
              onDoorToggle?.(key);
              return;
            }
            if (room) {
              onTileSelect?.(x, y, room.id);
            }
          }}
          disabled={!room || isBlocked}
          aria-label={room ? `Move to ${room.name} (${x}, ${y})` : "Void"}
        />
      );
    }
  }

  const orderedCrew = [...crew].sort((a, b) => {
    if (a.id === localId) return 1;
    if (b.id === localId) return -1;
    return a.name.localeCompare(b.name);
  });

  return (
    <div className="ship-map">
      <div className="ship-deck">
        <div className="ship-grid" style={gridStyle}>
          {tiles}
        </div>
        <div className="room-labels" style={gridStyle}>
          {map.rooms.map((room) => (
            <div
              key={room.id}
              className="room-label"
              style={{
                gridColumn: `${room.x} / span ${room.w}`,
                gridRow: `${room.y} / span ${room.h}`
              }}
            >
              <span className="room-name">{room.name}</span>
            </div>
          ))}
        </div>
        <div className="ship-decor" style={gridStyle}>
          {(map.decor ?? []).map((item) => (
            <div
              key={item.id}
              className={`decor decor-${item.kind}${item.walkable ? " walkable" : ""}`}
              style={{
                gridColumn: `${item.x} / span ${item.w}`,
                gridRow: `${item.y} / span ${item.h}`
              }}
            />
          ))}
        </div>
        <div className="ship-characters" style={gridStyle}>
          {orderedCrew.map((member) => {
            const seat = getDecorAt(map, member.x, member.y);
            const sitting = seat?.kind === "chair";
            return (
              <div
                key={member.id}
                className={`character${member.id === localId ? " self" : ""}${
                  inRangeIds.has(member.id) ? " in-range" : ""
                }${sitting ? " sitting" : ""}`}
                style={{
                  gridColumn: member.x,
                  gridRow: member.y
                }}
                title={member.name}
              >
                <span className="character-core" />
                <span className="character-label">{member.name}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
