"use client";

import { type CrewMember, type ShipMap, demoCrew } from "@/lib/map";

type CrewListProps = {
  map: ShipMap;
  crew?: CrewMember[];
};

export default function CrewList({ map, crew }: CrewListProps) {
  const list = crew && crew.length > 0 ? crew : demoCrew;
  const roomLookup = new Map(map.rooms.map((room) => [room.id, room.name]));
  return (
    <div className="crew-list grid gap-2">
      {list.map((member) => (
        <div
          key={member.id}
          className="crew-card flex items-center justify-between rounded-lg border border-[#00d9ff]/15 bg-[#0e1628]/80 px-3 py-2.5"
        >
          <div className="flex items-center gap-2.5">
            <span
              className={`inline-block h-2 w-2 rounded-full ${
                member.status === "online"
                  ? "bg-[#00ffcc] shadow-[0_0_6px_rgba(0,255,204,0.5)]"
                  : member.status === "away"
                    ? "bg-[#fb923c] shadow-[0_0_6px_rgba(251,146,60,0.5)]"
                    : "bg-[#b5c0e6]/40"
              }`}
            />
            <span className="text-sm font-medium text-[#f6f8ff]">{member.name}</span>
          </div>
          <span className="rounded-full border border-[#00d9ff]/20 bg-[#0a0f1a]/60 px-2 py-1 text-[0.65rem] text-[#b5c0e6]">
            {roomLookup.get(member.roomId)}
          </span>
        </div>
      ))}
    </div>
  );
}
