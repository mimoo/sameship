\"use client\";

import type { ShipMap } from "@/lib/map";

type EditorCanvasProps = {
  map: ShipMap;
  selectedRoomId?: string | null;
  onSelect?: (roomId: string) => void;
};

export default function EditorCanvas({ map, selectedRoomId, onSelect }: EditorCanvasProps) {
  return (
    <div className="editor-canvas">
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
