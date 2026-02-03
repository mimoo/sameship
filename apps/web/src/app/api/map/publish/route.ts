import { prisma } from "@/lib/db";
import type { RoomType } from "@/lib/map";

const toResponse = (map: { id: string; name: string; rooms: Array<any> }) => ({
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
    doorClosed: room.doorClosed ?? false
  }))
});

export const POST = async (request: Request) => {
  const data = await request.json();

  if (!data || !Array.isArray(data.rooms)) {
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
    doorClosed: Boolean(room.doorClosed)
  }));

  try {
    await prisma.map.updateMany({
      data: { isActive: false }
    });

    const created = await prisma.map.create({
      data: {
        name,
        isActive: true,
        rooms: {
          create: rooms
        }
      },
      include: { rooms: true }
    });

    return Response.json({ map: toResponse(created) });
  } catch {
    return Response.json(
      { error: "db_unavailable", map: { id: "local", name, rooms } },
      { status: 503 }
    );
  }
};
