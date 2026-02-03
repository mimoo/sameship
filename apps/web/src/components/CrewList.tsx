\"use client\";

import { type CrewMember, type ShipMap, demoCrew } from "@/lib/map";

type CrewListProps = {
  map: ShipMap;
  crew?: CrewMember[];
};

export default function CrewList({ map, crew }: CrewListProps) {
  const list = crew && crew.length > 0 ? crew : demoCrew;
  const roomLookup = new Map(map.rooms.map((room) => [room.id, room.name]));
  return (
    <div className="crew-list">
      {list.map((member) => (
        <div key={member.id} className="crew-card">
          <div className="crew-meta">
            <strong>{member.name}</strong>
            <span className={`status ${member.status}`}>{member.status}</span>
          </div>
          <span className="tag">{roomLookup.get(member.roomId)}</span>
        </div>
      ))}
    </div>
  );
}
