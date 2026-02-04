"use client";

import type { CrewMember, ShipMap } from "@/lib/map";

type HearingListsProps = {
  map: ShipMap;
  audible: CrewMember[];
};

const renderList = (list: CrewMember[], map: ShipMap) => {
  const roomLookup = new Map(map.rooms.map((room) => [room.id, room.name]));
  if (list.length === 0) {
    return <span className="muted">No one in range</span>;
  }
  return (
    <div className="hearing-list">
      {list.map((member) => (
        <div key={member.id} className="hearing-item">
          <span>{member.name}</span>
          <span className="tag">{roomLookup.get(member.roomId) ?? member.roomId}</span>
        </div>
      ))}
    </div>
  );
};

export default function HearingLists({ map, audible }: HearingListsProps) {
  return (
    <div className="hearing-lists">
      <div className="hearing-column">
        <span className="kicker">In range</span>
        {renderList(audible, map)}
      </div>
    </div>
  );
}
