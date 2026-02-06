import { prisma } from "@/lib/db";
import { demoMap } from "@/lib/map";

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

export const GET = async () => {
  try {
    const active = await prisma.map.findFirst({
      where: { isActive: true },
      include: { rooms: true, doors: true, decor: true },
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
            doorClosed: room.doorClosed ?? false,
          })),
        },
        doors: {
          create: (demoMap.doors ?? []).map((door) => ({
            doorId: door.doorId ?? door.id,
            x: door.x,
            y: door.y,
            roomA: door.roomId,
            roomB: door.connectsTo,
            open: door.open,
          })),
        },
        decor: {
          create: (demoMap.decor ?? []).map((item) => ({
            kind: item.kind,
            x: item.x,
            y: item.y,
            w: item.w,
            h: item.h,
            walkable: item.walkable,
          })),
        },
      },
      include: { rooms: true, doors: true, decor: true },
    });

    return Response.json({ map: toResponse(created) });
  } catch {
    return Response.json({
      map: toResponse({ ...demoMap, doors: [], decor: [] }),
      warning: "db_unavailable",
    });
  }
};
