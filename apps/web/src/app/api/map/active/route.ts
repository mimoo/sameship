import { prisma } from "@/lib/db";
import { demoMap } from "@/lib/map";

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

export const GET = async () => {
  try {
    const active = await prisma.map.findFirst({
      where: { isActive: true },
      include: { rooms: true }
    });

    if (active) {
      return Response.json({ map: toResponse(active) });
    }

    const created = await prisma.map.create({
      data: {
        name: demoMap.name,
        isActive: true,
        rooms: {
          create: demoMap.rooms.map((room) => ({
            name: room.name,
            type: room.type,
            x: room.x,
            y: room.y,
            w: room.w,
            h: room.h,
            doorClosed: room.doorClosed ?? false
          }))
        }
      },
      include: { rooms: true }
    });

    return Response.json({ map: toResponse(created) });
  } catch {
    return Response.json({ map: toResponse(demoMap), warning: "db_unavailable" });
  }
};
