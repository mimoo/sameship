import type { Room, ShipMap } from "./types";

export const getMapBounds = (map: ShipMap) => {
  let width = 0;
  let height = 0;
  map.rooms.forEach((room) => {
    width = Math.max(width, room.x + room.w - 1);
    height = Math.max(height, room.y + room.h - 1);
  });
  return { width: Math.max(width, 1), height: Math.max(height, 1) };
};

export const getRoomAt = (map: ShipMap, x: number, y: number) =>
  map.rooms.find(
    (room) =>
      x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h
  );

export const getDoorAt = (map: ShipMap, x: number, y: number) =>
  map.doors?.find((door) => door.x === x && door.y === y);

export const getDecorAt = (map: ShipMap, x: number, y: number) =>
  map.decor?.find(
    (item) =>
      x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h
  );

export const isWalkableTile = (map: ShipMap, x: number, y: number) => {
  const decor = getDecorAt(map, x, y);
  if (decor && !decor.walkable) {
    return false;
  }
  return true;
};

export const getSpawnPosition = (map: ShipMap, roomId?: string) => {
  const room = roomId
    ? map.rooms.find((candidate) => candidate.id === roomId)
    : map.rooms[0];
  if (!room) {
    return { roomId: "", x: 1, y: 1 };
  }
  for (let y = room.y; y < room.y + room.h; y += 1) {
    for (let x = room.x; x < room.x + room.w; x += 1) {
      if (isWalkableTile(map, x, y)) {
        return { roomId: room.id, x, y };
      }
    }
  }
  return { roomId: room.id, x: room.x, y: room.y };
};

export const canTraverseDoor = (
  map: ShipMap,
  fromRoom: Room | undefined,
  toRoom: Room | undefined,
  fromPos: { x: number; y: number },
  toPos: { x: number; y: number }
) => {
  if (!(fromRoom && toRoom)) {
    return false;
  }
  if (fromRoom.id === toRoom.id) {
    return true;
  }
  const doors = map.doors ?? [];
  return doors.some(
    (door) =>
      door.open &&
      ((door.roomId === fromRoom.id &&
        door.connectsTo === toRoom.id &&
        door.x === fromPos.x &&
        door.y === fromPos.y) ||
        (door.roomId === toRoom.id &&
          door.connectsTo === fromRoom.id &&
          door.x === toPos.x &&
          door.y === toPos.y))
  );
};

export const HEARING_RANGE = 2;

export const getDistance = (
  a: { x: number; y: number },
  b: { x: number; y: number }
) => Math.hypot(a.x - b.x, a.y - b.y);

export const getHearingVolume = (
  map: ShipMap,
  local: { roomId: string; x: number; y: number },
  remote: { roomId: string; x: number; y: number }
) => {
  const localRoom = map.rooms.find((room) => room.id === local.roomId);
  const remoteRoom = map.rooms.find((room) => room.id === remote.roomId);

  if (!(localRoom && remoteRoom)) {
    return 0;
  }

  if (local.roomId !== remote.roomId) {
    return 0;
  }
  if (localRoom.type === "ALL_HANDS") {
    return 1;
  }

  const distance = getDistance(local, remote);
  if (distance > HEARING_RANGE) {
    return 0;
  }
  return Math.max(0.2, 1 - distance / (HEARING_RANGE + 1));
};

export const isAudible = (
  map: ShipMap,
  local: { roomId: string; x: number; y: number },
  remote: { roomId: string; x: number; y: number }
) => getHearingVolume(map, local, remote) > 0;
