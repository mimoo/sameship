"use client";

import { getMapBounds, type ShipMap } from "@/lib/map";

type EditorCanvasProps = {
  map: ShipMap;
  selectedRoomId?: string | null;
  onSelect?: (roomId: string) => void;
};

export default function EditorCanvas({ map, selectedRoomId, onSelect }: EditorCanvasProps) {
  const bounds = getMapBounds(map);
  const gridStyle = {
    gridTemplateColumns: `repeat(${bounds.width}, var(--editor-tile))`,
    gridTemplateRows: `repeat(${bounds.height}, var(--editor-tile))`
  } as const;

  return (
    <div className="editor-canvas" style={gridStyle}>
      {map.rooms.map((room) => (
        <div
          key={room.id}
          className="editor-room"
          style={{
            gridColumn: `${room.x} / span ${room.w}`,
            gridRow: `${room.y} / span ${room.h}`,
            outline: room.id === selectedRoomId ? "2px solid var(--accent)" : "none",
            cursor: onSelect ? "pointer" : "default"
          }}
          onClick={() => onSelect?.(room.id)}
        >
          <strong>{room.name}</strong>
          <span className="tag">{room.type}</span>
        </div>
      ))}
    </div>
  );
}
