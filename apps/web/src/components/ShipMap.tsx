\"use client\";

import { type CrewMember, type ShipMap } from "@/lib/map";

const getRoomClass = (type: string) => {
  if (type === "PRIVATE") return "room private";
  if (type === "ALL_HANDS") return "room all-hands";
  return "room";
};

type ShipMapProps = {
  map: ShipMap;
  crew: CrewMember[];
  localRoomId: string;
  onRoomSelect?: (roomId: string) => void;
};

export default function ShipMap({ map, crew, localRoomId, onRoomSelect }: ShipMapProps) {
  const crewByRoom = crew.reduce<Record<string, CrewMember[]>>((acc, member) => {
    acc[member.roomId] = acc[member.roomId] ?? [];
    acc[member.roomId].push(member);
    return acc;
  }, {});

  return (
    <div className="ship-map">
      {map.rooms.map((room) => {
        const roomCrew = crewByRoom[room.id] ?? [];
        return (
          <div
            key={room.id}
            className={getRoomClass(room.type)}
            style={{
              gridColumn: `${room.x} / span ${room.w}`,
              gridRow: `${room.y} / span ${room.h}`,
              outline: room.id === localRoomId ? "2px solid var(--accent)" : "none",
              cursor: onRoomSelect ? "pointer" : "default"
            }}
            onClick={() => onRoomSelect?.(room.id)}
          >
            <h4>{room.name}</h4>
            <span>{room.type.replace("_", " ")}</span>
            {room.type === "PRIVATE" && (
              <span style={{ display: "block", marginTop: 6 }}>
                {room.doorClosed ? "Door sealed" : "Door open"}
              </span>
            )}
            {roomCrew.map((member, index) => (
              <div
                key={member.id}
                className="crew-dot"
                title={member.name}
                style={{
                  left: `${12 + index * 14}px`,
                  bottom: "12px"
                }}
              />
            ))}
          </div>
        );
      })}
    </div>
  );
}
