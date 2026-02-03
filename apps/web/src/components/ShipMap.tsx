"use client";

import {
  HEARING_RANGE,
  getDistance,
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
  onTileSelect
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
      const inRange =
        room?.id === localRoomId &&
        getDistance({ x, y }, localPosition) <= HEARING_RANGE + 0.35;
      const doorClosed = room?.doorClosed;
      tiles.push(
        <button
          key={`${x}-${y}`}
          type="button"
          className={`${getTileClass(room?.type)}${inRange ? " tile-in-range" : ""}${
            doorClosed ? " tile-locked" : ""
          }`}
          style={{ gridColumn: x, gridRow: y }}
          onClick={() => room && onTileSelect?.(x, y, room.id)}
          disabled={!room}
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
      <div className="ship-space" aria-hidden="true" />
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
              <span className={`room-door ${room.doorClosed ? "closed" : "open"}`}>
                {room.doorClosed ? "Door closed" : "Door open"}
              </span>
            </div>
          ))}
        </div>
        <div className="ship-characters" style={gridStyle}>
          {orderedCrew.map((member) => (
            <div
              key={member.id}
              className={`character${member.id === localId ? " self" : ""}${
                inRangeIds.has(member.id) ? " in-range" : ""
              }`}
              style={{
                gridColumn: member.x,
                gridRow: member.y
              }}
              title={member.name}
            >
              <span className="character-core" />
              <span className="character-label">{member.name}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
