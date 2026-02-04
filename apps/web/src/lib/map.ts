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

export type DecorKind = "desk" | "console" | "chair";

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
    { id: "nav", name: "Nav Loft", type: "OPEN", x: 5, y: 1, w: 5, h: 3, doorClosed: false },
    { id: "bridge", name: "Bridge", type: "ALL_HANDS", x: 10, y: 1, w: 6, h: 3, doorClosed: false },
    { id: "comms", name: "Comms Deck", type: "OPEN", x: 16, y: 1, w: 5, h: 3, doorClosed: false },
    { id: "corridor-left", name: "Port Corridor", type: "OPEN", x: 5, y: 4, w: 5, h: 3, doorClosed: false },
    { id: "briefing", name: "Briefing Room", type: "ALL_HANDS", x: 10, y: 4, w: 6, h: 3, doorClosed: false },
    { id: "corridor-right", name: "Starboard Corridor", type: "OPEN", x: 16, y: 4, w: 5, h: 3, doorClosed: false },
    { id: "commons", name: "Open Commons", type: "OPEN", x: 5, y: 7, w: 17, h: 7, doorClosed: false },
    { id: "quarters", name: "Crew Quarters", type: "PRIVATE", x: 1, y: 5, w: 4, h: 6, doorClosed: false },
    { id: "focus", name: "Focus Pods", type: "PRIVATE", x: 22, y: 5, w: 4, h: 6, doorClosed: false },
    { id: "lab", name: "Signal Lab", type: "OPEN", x: 22, y: 11, w: 4, h: 2, doorClosed: false },
    { id: "engine", name: "Engine Bay", type: "OPEN", x: 3, y: 14, w: 7, h: 4, doorClosed: false },
    { id: "canteen", name: "Canteen", type: "OPEN", x: 14, y: 14, w: 8, h: 4, doorClosed: false }
  ],
  doors: [
    {
      id: "door-nav-1",
      doorId: "door-nav",
      x: 7,
      y: 4,
      roomId: "corridor-left",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-nav-2",
      doorId: "door-nav",
      x: 8,
      y: 4,
      roomId: "corridor-left",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-bridge-1",
      doorId: "door-bridge",
      x: 12,
      y: 4,
      roomId: "briefing",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-bridge-2",
      doorId: "door-bridge",
      x: 13,
      y: 4,
      roomId: "briefing",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-comms-1",
      doorId: "door-comms",
      x: 17,
      y: 4,
      roomId: "corridor-right",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-comms-2",
      doorId: "door-comms",
      x: 18,
      y: 4,
      roomId: "corridor-right",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-left-commons-1",
      doorId: "door-left-commons",
      x: 7,
      y: 7,
      roomId: "commons",
      connectsTo: "corridor-left",
      open: true
    },
    {
      id: "door-left-commons-2",
      doorId: "door-left-commons",
      x: 8,
      y: 7,
      roomId: "commons",
      connectsTo: "corridor-left",
      open: true
    },
    {
      id: "door-briefing-commons-1",
      doorId: "door-briefing-commons",
      x: 12,
      y: 7,
      roomId: "commons",
      connectsTo: "briefing",
      open: true
    },
    {
      id: "door-briefing-commons-2",
      doorId: "door-briefing-commons",
      x: 13,
      y: 7,
      roomId: "commons",
      connectsTo: "briefing",
      open: true
    },
    {
      id: "door-right-commons-1",
      doorId: "door-right-commons",
      x: 17,
      y: 7,
      roomId: "commons",
      connectsTo: "corridor-right",
      open: true
    },
    {
      id: "door-right-commons-2",
      doorId: "door-right-commons",
      x: 18,
      y: 7,
      roomId: "commons",
      connectsTo: "corridor-right",
      open: true
    },
    {
      id: "door-quarters-1",
      doorId: "door-quarters",
      x: 5,
      y: 8,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-quarters-2",
      doorId: "door-quarters",
      x: 5,
      y: 9,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-focus-1",
      doorId: "door-focus",
      x: 21,
      y: 8,
      roomId: "commons",
      connectsTo: "focus",
      open: false
    },
    {
      id: "door-focus-2",
      doorId: "door-focus",
      x: 21,
      y: 9,
      roomId: "commons",
      connectsTo: "focus",
      open: false
    },
    {
      id: "door-lab",
      doorId: "door-lab",
      x: 21,
      y: 11,
      roomId: "commons",
      connectsTo: "lab",
      open: true
    },
    {
      id: "door-engine-1",
      doorId: "door-engine",
      x: 7,
      y: 13,
      roomId: "commons",
      connectsTo: "engine",
      open: true
    },
    {
      id: "door-engine-2",
      doorId: "door-engine",
      x: 8,
      y: 13,
      roomId: "commons",
      connectsTo: "engine",
      open: true
    },
    {
      id: "door-canteen-1",
      doorId: "door-canteen",
      x: 16,
      y: 13,
      roomId: "commons",
      connectsTo: "canteen",
      open: true
    },
    {
      id: "door-canteen-2",
      doorId: "door-canteen",
      x: 17,
      y: 13,
      roomId: "commons",
      connectsTo: "canteen",
      open: true
    }
  ],
  decor: [
    { id: "nav-console", kind: "console", x: 6, y: 2, w: 2, h: 1, walkable: false },
    { id: "nav-console-2", kind: "console", x: 8, y: 2, w: 1, h: 1, walkable: false },
    { id: "nav-chair-1", kind: "chair", x: 6, y: 3, w: 1, h: 1, walkable: true },
    { id: "nav-chair-2", kind: "chair", x: 8, y: 3, w: 1, h: 1, walkable: true },
    { id: "bridge-console", kind: "console", x: 12, y: 2, w: 2, h: 1, walkable: false },
    { id: "bridge-console-2", kind: "console", x: 10, y: 2, w: 1, h: 1, walkable: false },
    { id: "bridge-console-3", kind: "console", x: 14, y: 2, w: 1, h: 1, walkable: false },
    { id: "bridge-chair-1", kind: "chair", x: 11, y: 3, w: 1, h: 1, walkable: true },
    { id: "bridge-chair-2", kind: "chair", x: 13, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-console", kind: "console", x: 17, y: 2, w: 2, h: 1, walkable: false },
    { id: "comms-console-2", kind: "console", x: 19, y: 2, w: 1, h: 1, walkable: false },
    { id: "comms-chair-1", kind: "chair", x: 17, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-chair-2", kind: "chair", x: 19, y: 3, w: 1, h: 1, walkable: true },
    { id: "briefing-table", kind: "desk", x: 12, y: 5, w: 2, h: 1, walkable: false },
    { id: "briefing-chair-1", kind: "chair", x: 11, y: 6, w: 1, h: 1, walkable: true },
    { id: "briefing-chair-2", kind: "chair", x: 14, y: 6, w: 1, h: 1, walkable: true },
    { id: "briefing-chair-3", kind: "chair", x: 12, y: 6, w: 1, h: 1, walkable: true },
    { id: "briefing-chair-4", kind: "chair", x: 13, y: 6, w: 1, h: 1, walkable: true },
    { id: "commons-console-1", kind: "console", x: 6, y: 8, w: 2, h: 1, walkable: false },
    { id: "commons-console-2", kind: "console", x: 10, y: 8, w: 2, h: 1, walkable: false },
    { id: "commons-console-3", kind: "console", x: 14, y: 8, w: 2, h: 1, walkable: false },
    { id: "commons-console-4", kind: "console", x: 18, y: 8, w: 2, h: 1, walkable: false },
    { id: "commons-desk-1", kind: "desk", x: 8, y: 11, w: 2, h: 1, walkable: false },
    { id: "commons-desk-2", kind: "desk", x: 11, y: 11, w: 2, h: 1, walkable: false },
    { id: "commons-desk-3", kind: "desk", x: 15, y: 11, w: 2, h: 1, walkable: false },
    { id: "commons-desk-4", kind: "desk", x: 18, y: 11, w: 2, h: 1, walkable: false },
    { id: "commons-chair-1", kind: "chair", x: 8, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-2", kind: "chair", x: 10, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-3", kind: "chair", x: 11, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-4", kind: "chair", x: 13, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-5", kind: "chair", x: 15, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-6", kind: "chair", x: 17, y: 12, w: 1, h: 1, walkable: true },
    { id: "commons-chair-7", kind: "chair", x: 19, y: 12, w: 1, h: 1, walkable: true },
    { id: "quarters-bunk-1", kind: "desk", x: 1, y: 6, w: 2, h: 1, walkable: false },
    { id: "quarters-bunk-2", kind: "desk", x: 1, y: 8, w: 2, h: 1, walkable: false },
    { id: "quarters-console", kind: "console", x: 3, y: 6, w: 1, h: 1, walkable: false },
    { id: "quarters-chair", kind: "chair", x: 3, y: 7, w: 1, h: 1, walkable: true },
    { id: "focus-console-1", kind: "console", x: 22, y: 6, w: 2, h: 1, walkable: false },
    { id: "focus-console-2", kind: "console", x: 24, y: 6, w: 1, h: 1, walkable: false },
    { id: "focus-chair-1", kind: "chair", x: 23, y: 7, w: 1, h: 1, walkable: true },
    { id: "focus-chair-2", kind: "chair", x: 24, y: 7, w: 1, h: 1, walkable: true },
    { id: "lab-console-1", kind: "console", x: 22, y: 11, w: 2, h: 1, walkable: false },
    { id: "lab-console-2", kind: "console", x: 24, y: 11, w: 1, h: 1, walkable: false },
    { id: "lab-chair", kind: "chair", x: 23, y: 12, w: 1, h: 1, walkable: true },
    { id: "engine-rig", kind: "console", x: 5, y: 14, w: 3, h: 1, walkable: false },
    { id: "engine-rig-2", kind: "console", x: 3, y: 15, w: 2, h: 1, walkable: false },
    { id: "engine-rig-3", kind: "console", x: 7, y: 15, w: 2, h: 1, walkable: false },
    { id: "engine-rig-4", kind: "console", x: 4, y: 16, w: 2, h: 1, walkable: false },
    { id: "canteen-table-1", kind: "desk", x: 15, y: 15, w: 2, h: 1, walkable: false },
    { id: "canteen-table-2", kind: "desk", x: 18, y: 15, w: 2, h: 1, walkable: false },
    { id: "canteen-chair-1", kind: "chair", x: 14, y: 16, w: 1, h: 1, walkable: true },
    { id: "canteen-chair-2", kind: "chair", x: 17, y: 16, w: 1, h: 1, walkable: true },
    { id: "canteen-chair-3", kind: "chair", x: 20, y: 16, w: 1, h: 1, walkable: true }
  ]
};

export const mapFromApi = (data: ShipMap | null | undefined): ShipMap => {
  if (!data || !Array.isArray(data.rooms)) return demoMap;
  const rawDoors = Array.isArray((data as ShipMap).doors)
    ? (data as ShipMap).doors
    : demoMap.doors;
  const doors = rawDoors?.map((door) => ({
    ...door,
    open: Boolean(door.open)
  }));
  const rawDecor = Array.isArray((data as ShipMap).decor)
    ? (data as ShipMap).decor
    : demoMap.decor;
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
  { id: "npc-meeting", name: "Meeting Bot", status: "online", roomId: "briefing", x: 11, y: 5 },
  { id: "npc-commons", name: "Commons DJ", status: "online", roomId: "commons", x: 12, y: 10 }
];
