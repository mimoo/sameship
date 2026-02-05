export type RoomType = "OPEN" | "PRIVATE" | "ALL_HANDS";

export type Room = {
  id: string;
  name: string;
  type: RoomType;
  x: number;
  y: number;
  w: number;
  h: number;
  doorClosed?: boolean;
};

export type DoorTile = {
  id: string;
  doorId?: string;
  x: number;
  y: number;
  roomId: string;
  connectsTo: string;
  open: boolean;
};

export type DecorKind =
  | "desk"
  | "console"
  | "chair"
  | "rack"
  | "medpod"
  | "crate"
  | "sofa"
  | "plant"
  | "terminal"
  | "locker"
  | "holo"
  | "reactor"
  | "window"
  | "server"
  | "beacon";

export type Decor = {
  id: string;
  kind: DecorKind;
  x: number;
  y: number;
  w: number;
  h: number;
  walkable: boolean;
};

export type ShipMap = {
  id: string;
  name: string;
  rooms: Room[];
  doors?: DoorTile[];
  decor?: Decor[];
};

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
    (room) => x >= room.x && x < room.x + room.w && y >= room.y && y < room.y + room.h
  );

export const getDoorAt = (map: ShipMap, x: number, y: number) =>
  map.doors?.find((door) => door.x === x && door.y === y);

export const getDecorAt = (map: ShipMap, x: number, y: number) =>
  map.decor?.find(
    (item) => x >= item.x && x < item.x + item.w && y >= item.y && y < item.y + item.h
  );

export const isWalkableTile = (map: ShipMap, x: number, y: number) => {
  const decor = getDecorAt(map, x, y);
  if (decor && !decor.walkable) return false;
  return true;
};

export const getSpawnPosition = (map: ShipMap, roomId?: string) => {
  const room = roomId ? map.rooms.find((candidate) => candidate.id === roomId) : map.rooms[0];
  if (!room) return { roomId: "", x: 1, y: 1 };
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
  if (!fromRoom || !toRoom) return false;
  if (fromRoom.id === toRoom.id) return true;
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

export const getDistance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
  Math.hypot(a.x - b.x, a.y - b.y);

export const getHearingVolume = (
  map: ShipMap,
  local: { roomId: string; x: number; y: number },
  remote: { roomId: string; x: number; y: number }
) => {
  const localRoom = map.rooms.find((room) => room.id === local.roomId);
  const remoteRoom = map.rooms.find((room) => room.id === remote.roomId);

  if (!localRoom || !remoteRoom) return 0;

  if (local.roomId !== remote.roomId) return 0;
  if (localRoom.type === "ALL_HANDS") return 1;

  const distance = getDistance(local, remote);
  if (distance > HEARING_RANGE) return 0;
  return Math.max(0.2, 1 - distance / (HEARING_RANGE + 1));
};

export const isAudible = (
  map: ShipMap,
  local: { roomId: string; x: number; y: number },
  remote: { roomId: string; x: number; y: number }
) => getHearingVolume(map, local, remote) > 0;

export const demoMap: ShipMap = {
  id: "sameship-alpha",
  name: "Nebula Sprint",
  rooms: [
    { id: "nav", name: "Nav", type: "OPEN", x: 3, y: 1, w: 4, h: 3, doorClosed: false },
    { id: "bridge", name: "Bridge", type: "ALL_HANDS", x: 7, y: 1, w: 6, h: 3, doorClosed: false },
    { id: "comms", name: "Comms", type: "OPEN", x: 13, y: 1, w: 4, h: 3, doorClosed: false },
    { id: "obs", name: "Observation", type: "OPEN", x: 17, y: 1, w: 4, h: 3, doorClosed: false },
    { id: "quarters", name: "Quarters", type: "PRIVATE", x: 1, y: 4, w: 2, h: 4, doorClosed: false },
    { id: "commons", name: "Commons", type: "OPEN", x: 3, y: 4, w: 14, h: 6, doorClosed: false },
    { id: "lounge", name: "Lounge", type: "OPEN", x: 17, y: 4, w: 4, h: 3, doorClosed: false },
    { id: "lab", name: "Lab", type: "OPEN", x: 17, y: 7, w: 4, h: 3, doorClosed: false },
    { id: "med", name: "Med Bay", type: "PRIVATE", x: 1, y: 8, w: 2, h: 2, doorClosed: false },
    { id: "engine", name: "Engine", type: "OPEN", x: 1, y: 10, w: 8, h: 3, doorClosed: false },
    { id: "canteen", name: "Canteen", type: "OPEN", x: 9, y: 10, w: 7, h: 3, doorClosed: false },
    { id: "cargo", name: "Cargo", type: "OPEN", x: 16, y: 10, w: 5, h: 3, doorClosed: false }
  ],
  doors: [
    {
      id: "door-nav-1",
      doorId: "door-nav",
      x: 4,
      y: 4,
      roomId: "commons",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-nav-2",
      doorId: "door-nav",
      x: 5,
      y: 4,
      roomId: "commons",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-bridge-1",
      doorId: "door-bridge",
      x: 9,
      y: 4,
      roomId: "commons",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-bridge-2",
      doorId: "door-bridge",
      x: 10,
      y: 4,
      roomId: "commons",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-comms-1",
      doorId: "door-comms",
      x: 13,
      y: 4,
      roomId: "commons",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-comms-2",
      doorId: "door-comms",
      x: 14,
      y: 4,
      roomId: "commons",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-obs-1",
      doorId: "door-obs",
      x: 18,
      y: 4,
      roomId: "lounge",
      connectsTo: "obs",
      open: true
    },
    {
      id: "door-obs-2",
      doorId: "door-obs",
      x: 19,
      y: 4,
      roomId: "lounge",
      connectsTo: "obs",
      open: true
    },
    {
      id: "door-quarters-1",
      doorId: "door-quarters",
      x: 3,
      y: 5,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-quarters-2",
      doorId: "door-quarters",
      x: 3,
      y: 6,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-med-1",
      doorId: "door-med",
      x: 3,
      y: 8,
      roomId: "commons",
      connectsTo: "med",
      open: false
    },
    {
      id: "door-med-2",
      doorId: "door-med",
      x: 3,
      y: 9,
      roomId: "commons",
      connectsTo: "med",
      open: false
    },
    {
      id: "door-lounge-1",
      doorId: "door-lounge",
      x: 17,
      y: 5,
      roomId: "lounge",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-lounge-2",
      doorId: "door-lounge",
      x: 17,
      y: 6,
      roomId: "lounge",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-lab-1",
      doorId: "door-lab",
      x: 17,
      y: 8,
      roomId: "lab",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-lab-2",
      doorId: "door-lab",
      x: 17,
      y: 9,
      roomId: "lab",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-engine-1",
      doorId: "door-engine",
      x: 5,
      y: 10,
      roomId: "engine",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-engine-2",
      doorId: "door-engine",
      x: 6,
      y: 10,
      roomId: "engine",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-canteen-1",
      doorId: "door-canteen",
      x: 11,
      y: 10,
      roomId: "canteen",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-canteen-2",
      doorId: "door-canteen",
      x: 12,
      y: 10,
      roomId: "canteen",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-cargo",
      doorId: "door-cargo",
      x: 16,
      y: 10,
      roomId: "cargo",
      connectsTo: "commons",
      open: true
    }
  ],
  decor: [
    { id: "nav-window", kind: "window", x: 3, y: 1, w: 1, h: 1, walkable: true },
    { id: "nav-console", kind: "console", x: 4, y: 2, w: 2, h: 1, walkable: false },
    { id: "nav-chair", kind: "chair", x: 5, y: 3, w: 1, h: 1, walkable: true },
    { id: "nav-plant", kind: "plant", x: 3, y: 3, w: 1, h: 1, walkable: false },
    { id: "bridge-window-1", kind: "window", x: 9, y: 1, w: 1, h: 1, walkable: true },
    { id: "bridge-window-2", kind: "window", x: 11, y: 1, w: 1, h: 1, walkable: true },
    { id: "bridge-console", kind: "console", x: 8, y: 2, w: 3, h: 1, walkable: false },
    { id: "bridge-chair-1", kind: "chair", x: 8, y: 3, w: 1, h: 1, walkable: true },
    { id: "bridge-chair-2", kind: "chair", x: 11, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-window", kind: "window", x: 14, y: 1, w: 1, h: 1, walkable: true },
    { id: "comms-console", kind: "console", x: 13, y: 2, w: 2, h: 1, walkable: false },
    { id: "comms-chair", kind: "chair", x: 14, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-terminal", kind: "terminal", x: 16, y: 2, w: 1, h: 1, walkable: false },
    { id: "obs-window", kind: "window", x: 18, y: 1, w: 1, h: 1, walkable: true },
    { id: "obs-console", kind: "console", x: 18, y: 2, w: 2, h: 1, walkable: false },
    { id: "obs-plant", kind: "plant", x: 17, y: 3, w: 1, h: 1, walkable: false },
    { id: "quarters-bunk", kind: "sofa", x: 1, y: 5, w: 2, h: 1, walkable: false },
    { id: "quarters-locker", kind: "rack", x: 1, y: 7, w: 1, h: 1, walkable: false },
    { id: "quarters-chair", kind: "chair", x: 2, y: 7, w: 1, h: 1, walkable: true },
    { id: "quarters-locker-2", kind: "locker", x: 2, y: 6, w: 1, h: 1, walkable: false },
    { id: "commons-holo", kind: "holo", x: 9, y: 6, w: 1, h: 1, walkable: false },
    { id: "commons-table-1", kind: "desk", x: 6, y: 7, w: 2, h: 1, walkable: false },
    { id: "commons-table-2", kind: "desk", x: 11, y: 7, w: 2, h: 1, walkable: false },
    { id: "commons-chair-1", kind: "chair", x: 6, y: 8, w: 1, h: 1, walkable: true },
    { id: "commons-chair-2", kind: "chair", x: 8, y: 8, w: 1, h: 1, walkable: true },
    { id: "commons-chair-3", kind: "chair", x: 11, y: 8, w: 1, h: 1, walkable: true },
    { id: "commons-chair-4", kind: "chair", x: 13, y: 8, w: 1, h: 1, walkable: true },
    { id: "commons-sofa", kind: "sofa", x: 9, y: 9, w: 3, h: 1, walkable: false },
    { id: "lounge-plant", kind: "plant", x: 17, y: 4, w: 1, h: 1, walkable: false },
    { id: "lounge-sofa", kind: "sofa", x: 18, y: 5, w: 2, h: 1, walkable: false },
    { id: "lounge-table", kind: "desk", x: 19, y: 6, w: 1, h: 1, walkable: false },
    { id: "lab-terminal", kind: "terminal", x: 17, y: 8, w: 1, h: 1, walkable: false },
    { id: "lab-rack", kind: "rack", x: 18, y: 8, w: 2, h: 1, walkable: false },
    { id: "lab-console", kind: "console", x: 19, y: 9, w: 2, h: 1, walkable: false },
    { id: "lab-server", kind: "server", x: 17, y: 9, w: 1, h: 1, walkable: false },
    { id: "medpod", kind: "medpod", x: 1, y: 8, w: 2, h: 1, walkable: false },
    { id: "engine-reactor", kind: "reactor", x: 4, y: 11, w: 2, h: 1, walkable: false },
    { id: "engine-rig", kind: "console", x: 2, y: 11, w: 2, h: 1, walkable: false },
    { id: "engine-crate", kind: "crate", x: 6, y: 11, w: 1, h: 1, walkable: false },
    { id: "engine-beacon", kind: "beacon", x: 8, y: 11, w: 1, h: 1, walkable: true },
    { id: "canteen-table", kind: "desk", x: 10, y: 11, w: 2, h: 1, walkable: false },
    { id: "canteen-chair-1", kind: "chair", x: 9, y: 12, w: 1, h: 1, walkable: true },
    { id: "canteen-chair-2", kind: "chair", x: 12, y: 12, w: 1, h: 1, walkable: true },
    { id: "canteen-plant", kind: "plant", x: 14, y: 12, w: 1, h: 1, walkable: false },
    { id: "cargo-locker", kind: "locker", x: 20, y: 10, w: 1, h: 1, walkable: false },
    { id: "cargo-crate-1", kind: "crate", x: 17, y: 11, w: 2, h: 1, walkable: false },
    { id: "cargo-crate-2", kind: "crate", x: 19, y: 12, w: 1, h: 1, walkable: false }
  ]
};

export const mapFromApi = (data: ShipMap | null | undefined): ShipMap => {
  if (!data || !Array.isArray(data.rooms)) return demoMap;
  const liveRooms = data.rooms;
  const liveRoomIds = new Set(liveRooms.map((room) => room.id));
  const demoToLive = new Map<string, string>();

  demoMap.rooms.forEach((demoRoom) => {
    const byName = liveRooms.find((room) => room.name === demoRoom.name);
    const byBounds = liveRooms.find(
      (room) =>
        room.x === demoRoom.x &&
        room.y === demoRoom.y &&
        room.w === demoRoom.w &&
        room.h === demoRoom.h
    );
    const match = byName ?? byBounds;
    if (match) demoToLive.set(demoRoom.id, match.id);
  });

  const normalizeRoomId = (roomId: string | undefined) => {
    if (!roomId) return roomId;
    if (liveRoomIds.has(roomId)) return roomId;
    return demoToLive.get(roomId) ?? roomId;
  };

  const rawDoorList = Array.isArray((data as ShipMap).doors) ? (data as ShipMap).doors : null;
  const rawDoors = rawDoorList && rawDoorList.length > 0 ? rawDoorList : demoMap.doors;
  const doors = rawDoors?.map((door) => ({
    ...door,
    roomId: normalizeRoomId(door.roomId),
    connectsTo: normalizeRoomId(door.connectsTo),
    open: Boolean(door.open)
  }));
  const rawDecorList = Array.isArray((data as ShipMap).decor) ? (data as ShipMap).decor : null;
  const rawDecor = rawDecorList && rawDecorList.length > 0 ? rawDecorList : demoMap.decor;
  const decor = rawDecor?.map((item) => ({
    ...item,
    walkable: Boolean(item.walkable)
  }));
  return {
    ...data,
    rooms: data.rooms.map((room) => ({
      ...room,
      doorClosed: room.doorClosed ?? false
    })),
    doors,
    decor
  };
};

export type CrewMember = {
  id: string;
  name: string;
  status: "online" | "away" | "offline";
  roomId: string;
  x: number;
  y: number;
};

export const demoCrew: CrewMember[] = [
  { id: "npc-meeting", name: "Meeting Bot", status: "online", roomId: "bridge", x: 9, y: 3 },
  { id: "npc-commons", name: "Commons DJ", status: "online", roomId: "commons", x: 10, y: 8 }
];
