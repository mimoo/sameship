import { prisma } from "@/lib/db";
import type { RoomType } from "@/lib/map";

const toResponse = (map: {
  id: string;
  name: string;
  rooms: any[];
  doors?: any[];
  decor?: any[];
}) => ({
  id: map.id,
  name: map.name,
  rooms: map.rooms.map((room) => ({
    id: room.id,
    name: room.name,
    type: room.type,
    x: room.x,
    y: room.y,
    w: room.w,
    h: room.h,
    doorClosed: room.doorClosed ?? false,
  })),
  doors: (map.doors ?? []).map((door) => ({
    id: door.id,
    doorId: door.doorId,
    x: door.x,
    y: door.y,
    roomId: door.roomA,
    connectsTo: door.roomB,
    open: door.open ?? true,
  })),
  decor: (map.decor ?? []).map((item) => ({
    id: item.id,
    kind: item.kind,
    x: item.x,
    y: item.y,
    w: item.w ?? 1,
    h: item.h ?? 1,
    walkable: item.walkable ?? false,
  })),
});

export const POST = async (request: Request) => {
  const data = await request.json();

  if (!(data && Array.isArray(data.rooms))) {
    return Response.json({ error: "invalid_payload" }, { status: 400 });
  }

  const name = typeof data.name === "string" ? data.name : "Untitled ship";

  const rooms = data.rooms.map((room: any) => ({
    name: String(room.name ?? "Room"),
    type: (room.type as RoomType) ?? "OPEN",
    x: Number(room.x ?? 1),
    y: Number(room.y ?? 1),
    w: Number(room.w ?? 1),
    h: Number(room.h ?? 1),
    doorClosed: Boolean(room.doorClosed),
  }));

  const doors = (Array.isArray(data.doors) ? data.doors : []).map(
    (door: any) => ({
      doorId: String(door.doorId ?? door.id ?? ""),
      x: Number(door.x ?? 0),
      y: Number(door.y ?? 0),
      roomA: String(door.roomId ?? ""),
      roomB: String(door.connectsTo ?? ""),
      open: Boolean(door.open),
    })
  );

  const decor = (Array.isArray(data.decor) ? data.decor : []).map(
    (item: any) => ({
      kind: String(item.kind ?? "desk"),
      x: Number(item.x ?? 0),
      y: Number(item.y ?? 0),
      w: Number(item.w ?? 1),
      h: Number(item.h ?? 1),
      walkable: Boolean(item.walkable),
    })
  );

  try {
    await prisma.map.updateMany({
      data: { isActive: false },
    });

    const created = await prisma.map.create({
      data: {
        name,
        isActive: true,
        rooms: { create: rooms },
        doors: { create: doors },
        decor: { create: decor },
      },
      include: { rooms: true, doors: true, decor: true },
    });

    return Response.json({ map: toResponse(created) });
  } catch {
    return Response.json(
      {
        error: "db_unavailable",
        map: { id: "local", name, rooms, doors: [], decor: [] },
      },
      { status: 503 }
    );
  }
};
