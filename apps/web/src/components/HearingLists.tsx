"use client";

import type { CrewMember, ShipMap } from "@/lib/map";

interface HearingListsProps {
  map: ShipMap;
  audible: CrewMember[];
}

const renderList = (list: CrewMember[], map: ShipMap) => {
  const roomLookup = new Map(map.rooms.map((room) => [room.id, room.name]));
  if (list.length === 0) {
    return <span className="text-[#b5c0e6]/60 text-sm">No one in range</span>;
  }
  return (
    <div className="hearing-list grid gap-1.5">
      {list.map((member) => (
        <div
          className="hearing-item flex items-center justify-between rounded-lg border border-[#00d9ff]/15 bg-[#0e1426]/70 px-3 py-2"
          key={member.id}
        >
          <div className="flex items-center gap-2">
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ffcc]" />
            <span className="text-[#f6f8ff] text-sm">{member.name}</span>
          </div>
          <span className="rounded-full border border-[#00d9ff]/15 bg-[#0a0f1a]/60 px-2 py-0.5 text-[#b5c0e6] text-[0.65rem]">
            {roomLookup.get(member.roomId) ?? member.roomId}
          </span>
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
