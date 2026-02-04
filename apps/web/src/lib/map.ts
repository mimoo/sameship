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

export type DecorKind = "desk" | "console" | "chair" | "rack" | "medpod" | "crate" | "sofa";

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
    { id: "nav", name: "Nav Loft", type: "OPEN", x: 4, y: 1, w: 5, h: 3, doorClosed: false },
    { id: "bridge", name: "Bridge", type: "ALL_HANDS", x: 9, y: 1, w: 6, h: 3, doorClosed: false },
    { id: "comms", name: "Comms Deck", type: "OPEN", x: 15, y: 1, w: 5, h: 3, doorClosed: false },
    { id: "sensor", name: "Sensor Nook", type: "OPEN", x: 20, y: 1, w: 4, h: 3, doorClosed: false },
    { id: "corridor-port", name: "Port Corridor", type: "OPEN", x: 4, y: 4, w: 4, h: 2, doorClosed: false },
    { id: "corridor-core", name: "Core Corridor", type: "OPEN", x: 8, y: 4, w: 8, h: 2, doorClosed: false },
    { id: "corridor-starboard", name: "Starboard Corridor", type: "OPEN", x: 16, y: 4, w: 4, h: 2, doorClosed: false },
    { id: "obs-hall", name: "Observation Hall", type: "OPEN", x: 20, y: 4, w: 4, h: 2, doorClosed: false },
    { id: "quarters", name: "Crew Quarters", type: "PRIVATE", x: 1, y: 5, w: 3, h: 6, doorClosed: false },
    { id: "focus", name: "Focus Pods", type: "PRIVATE", x: 24, y: 5, w: 3, h: 5, doorClosed: false },
    { id: "commons", name: "Open Commons", type: "OPEN", x: 4, y: 6, w: 16, h: 7, doorClosed: false },
    { id: "lounge", name: "Lounge", type: "OPEN", x: 20, y: 6, w: 4, h: 3, doorClosed: false },
    { id: "lab", name: "Signal Lab", type: "OPEN", x: 20, y: 9, w: 4, h: 4, doorClosed: false },
    { id: "med", name: "Med Bay", type: "PRIVATE", x: 1, y: 11, w: 3, h: 3, doorClosed: false },
    { id: "server", name: "Server Bay", type: "OPEN", x: 24, y: 10, w: 3, h: 3, doorClosed: false },
    { id: "engine", name: "Engine Bay", type: "OPEN", x: 4, y: 13, w: 7, h: 4, doorClosed: false },
    { id: "canteen", name: "Canteen", type: "OPEN", x: 12, y: 13, w: 8, h: 4, doorClosed: false },
    { id: "cargo", name: "Cargo Hold", type: "OPEN", x: 20, y: 13, w: 6, h: 4, doorClosed: false }
  ],
  doors: [
    {
      id: "door-nav-1",
      doorId: "door-nav",
      x: 5,
      y: 4,
      roomId: "corridor-port",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-nav-2",
      doorId: "door-nav",
      x: 6,
      y: 4,
      roomId: "corridor-port",
      connectsTo: "nav",
      open: true
    },
    {
      id: "door-bridge-1",
      doorId: "door-bridge",
      x: 11,
      y: 4,
      roomId: "corridor-core",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-bridge-2",
      doorId: "door-bridge",
      x: 12,
      y: 4,
      roomId: "corridor-core",
      connectsTo: "bridge",
      open: true
    },
    {
      id: "door-comms-1",
      doorId: "door-comms",
      x: 17,
      y: 4,
      roomId: "corridor-starboard",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-comms-2",
      doorId: "door-comms",
      x: 18,
      y: 4,
      roomId: "corridor-starboard",
      connectsTo: "comms",
      open: true
    },
    {
      id: "door-sensor-1",
      doorId: "door-sensor",
      x: 21,
      y: 4,
      roomId: "obs-hall",
      connectsTo: "sensor",
      open: true
    },
    {
      id: "door-sensor-2",
      doorId: "door-sensor",
      x: 22,
      y: 4,
      roomId: "obs-hall",
      connectsTo: "sensor",
      open: true
    },
    {
      id: "door-commons-port-1",
      doorId: "door-commons-port",
      x: 5,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-port",
      open: true
    },
    {
      id: "door-commons-port-2",
      doorId: "door-commons-port",
      x: 6,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-port",
      open: true
    },
    {
      id: "door-commons-core-1",
      doorId: "door-commons-core",
      x: 11,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-core",
      open: true
    },
    {
      id: "door-commons-core-2",
      doorId: "door-commons-core",
      x: 12,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-core",
      open: true
    },
    {
      id: "door-commons-starboard-1",
      doorId: "door-commons-starboard",
      x: 17,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-starboard",
      open: true
    },
    {
      id: "door-commons-starboard-2",
      doorId: "door-commons-starboard",
      x: 18,
      y: 6,
      roomId: "commons",
      connectsTo: "corridor-starboard",
      open: true
    },
    {
      id: "door-lounge-obs-1",
      doorId: "door-lounge-obs",
      x: 21,
      y: 6,
      roomId: "lounge",
      connectsTo: "obs-hall",
      open: true
    },
    {
      id: "door-lounge-obs-2",
      doorId: "door-lounge-obs",
      x: 22,
      y: 6,
      roomId: "lounge",
      connectsTo: "obs-hall",
      open: true
    },
    {
      id: "door-quarters-1",
      doorId: "door-quarters",
      x: 4,
      y: 8,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-quarters-2",
      doorId: "door-quarters",
      x: 4,
      y: 9,
      roomId: "commons",
      connectsTo: "quarters",
      open: false
    },
    {
      id: "door-med-commons-1",
      doorId: "door-med-commons",
      x: 4,
      y: 11,
      roomId: "commons",
      connectsTo: "med",
      open: false
    },
    {
      id: "door-med-commons-2",
      doorId: "door-med-commons",
      x: 4,
      y: 12,
      roomId: "commons",
      connectsTo: "med",
      open: false
    },
    {
      id: "door-med-quarters",
      doorId: "door-med-quarters",
      x: 2,
      y: 11,
      roomId: "med",
      connectsTo: "quarters",
      open: true
    },
    {
      id: "door-lounge-commons-1",
      doorId: "door-lounge-commons",
      x: 19,
      y: 7,
      roomId: "commons",
      connectsTo: "lounge",
      open: true
    },
    {
      id: "door-lounge-commons-2",
      doorId: "door-lounge-commons",
      x: 19,
      y: 8,
      roomId: "commons",
      connectsTo: "lounge",
      open: true
    },
    {
      id: "door-lab-commons-1",
      doorId: "door-lab-commons",
      x: 19,
      y: 10,
      roomId: "commons",
      connectsTo: "lab",
      open: true
    },
    {
      id: "door-lab-commons-2",
      doorId: "door-lab-commons",
      x: 19,
      y: 11,
      roomId: "commons",
      connectsTo: "lab",
      open: true
    },
    {
      id: "door-focus-lounge-1",
      doorId: "door-focus-lounge",
      x: 23,
      y: 7,
      roomId: "lounge",
      connectsTo: "focus",
      open: false
    },
    {
      id: "door-focus-lounge-2",
      doorId: "door-focus-lounge",
      x: 23,
      y: 8,
      roomId: "lounge",
      connectsTo: "focus",
      open: false
    },
    {
      id: "door-server-focus-1",
      doorId: "door-server-focus",
      x: 24,
      y: 10,
      roomId: "server",
      connectsTo: "focus",
      open: true
    },
    {
      id: "door-server-focus-2",
      doorId: "door-server-focus",
      x: 25,
      y: 10,
      roomId: "server",
      connectsTo: "focus",
      open: true
    },
    {
      id: "door-lab-server-1",
      doorId: "door-lab-server",
      x: 23,
      y: 10,
      roomId: "lab",
      connectsTo: "server",
      open: true
    },
    {
      id: "door-lab-server-2",
      doorId: "door-lab-server",
      x: 23,
      y: 11,
      roomId: "lab",
      connectsTo: "server",
      open: true
    },
    {
      id: "door-engine-1",
      doorId: "door-engine",
      x: 6,
      y: 13,
      roomId: "engine",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-engine-2",
      doorId: "door-engine",
      x: 7,
      y: 13,
      roomId: "engine",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-canteen-1",
      doorId: "door-canteen",
      x: 14,
      y: 13,
      roomId: "canteen",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-canteen-2",
      doorId: "door-canteen",
      x: 15,
      y: 13,
      roomId: "canteen",
      connectsTo: "commons",
      open: true
    },
    {
      id: "door-cargo-1",
      doorId: "door-cargo",
      x: 22,
      y: 13,
      roomId: "cargo",
      connectsTo: "lab",
      open: true
    },
    {
      id: "door-cargo-2",
      doorId: "door-cargo",
      x: 23,
      y: 13,
      roomId: "cargo",
      connectsTo: "lab",
      open: true
    }
  ],
  decor: [
    { id: "nav-console-1", kind: "console", x: 5, y: 2, w: 2, h: 1, walkable: false },
    { id: "nav-console-2", kind: "console", x: 7, y: 2, w: 1, h: 1, walkable: false },
    { id: "nav-chair-1", kind: "chair", x: 5, y: 3, w: 1, h: 1, walkable: true },
    { id: "nav-chair-2", kind: "chair", x: 7, y: 3, w: 1, h: 1, walkable: true },
    { id: "bridge-console-1", kind: "console", x: 10, y: 2, w: 2, h: 1, walkable: false },
    { id: "bridge-console-2", kind: "console", x: 12, y: 2, w: 2, h: 1, walkable: false },
    { id: "bridge-chair-1", kind: "chair", x: 10, y: 3, w: 1, h: 1, walkable: true },
    { id: "bridge-chair-2", kind: "chair", x: 13, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-console-1", kind: "console", x: 16, y: 2, w: 2, h: 1, walkable: false },
    { id: "comms-console-2", kind: "console", x: 18, y: 2, w: 1, h: 1, walkable: false },
    { id: "comms-chair-1", kind: "chair", x: 16, y: 3, w: 1, h: 1, walkable: true },
    { id: "comms-chair-2", kind: "chair", x: 18, y: 3, w: 1, h: 1, walkable: true },
    { id: "sensor-console", kind: "console", x: 21, y: 2, w: 2, h: 1, walkable: false },
    { id: "sensor-chair", kind: "chair", x: 22, y: 3, w: 1, h: 1, walkable: true },
    { id: "quarters-bunk-1", kind: "sofa", x: 1, y: 6, w: 2, h: 1, walkable: false },
    { id: "quarters-bunk-2", kind: "sofa", x: 1, y: 8, w: 2, h: 1, walkable: false },
    { id: "quarters-locker", kind: "rack", x: 3, y: 6, w: 1, h: 1, walkable: false },
    { id: "quarters-chair", kind: "chair", x: 2, y: 9, w: 1, h: 1, walkable: true },
    { id: "focus-console-1", kind: "console", x: 24, y: 6, w: 2, h: 1, walkable: false },
    { id: "focus-console-2", kind: "console", x: 25, y: 8, w: 1, h: 1, walkable: false },
    { id: "focus-chair-1", kind: "chair", x: 24, y: 7, w: 1, h: 1, walkable: true },
    { id: "focus-chair-2", kind: "chair", x: 26, y: 7, w: 1, h: 1, walkable: true },
    { id: "commons-console-1", kind: "console", x: 7, y: 7, w: 2, h: 1, walkable: false },
    { id: "commons-console-2", kind: "console", x: 11, y: 7, w: 2, h: 1, walkable: false },
    { id: "commons-console-3", kind: "console", x: 15, y: 7, w: 2, h: 1, walkable: false },
    { id: "commons-desk-1", kind: "desk", x: 6, y: 9, w: 2, h: 1, walkable: false },
    { id: "commons-desk-2", kind: "desk", x: 9, y: 9, w: 2, h: 1, walkable: false },
    { id: "commons-desk-3", kind: "desk", x: 13, y: 9, w: 2, h: 1, walkable: false },
    { id: "commons-desk-4", kind: "desk", x: 16, y: 9, w: 2, h: 1, walkable: false },
    { id: "commons-chair-1", kind: "chair", x: 6, y: 10, w: 1, h: 1, walkable: true },
    { id: "commons-chair-2", kind: "chair", x: 8, y: 10, w: 1, h: 1, walkable: true },
    { id: "commons-chair-3", kind: "chair", x: 10, y: 10, w: 1, h: 1, walkable: true },
    { id: "commons-chair-4", kind: "chair", x: 13, y: 10, w: 1, h: 1, walkable: true },
    { id: "commons-chair-5", kind: "chair", x: 15, y: 10, w: 1, h: 1, walkable: true },
    { id: "commons-sofa-1", kind: "sofa", x: 5, y: 12, w: 3, h: 1, walkable: false },
    { id: "commons-sofa-2", kind: "sofa", x: 10, y: 12, w: 3, h: 1, walkable: false },
    { id: "commons-rack", kind: "rack", x: 17, y: 11, w: 2, h: 1, walkable: false },
    { id: "lounge-sofa-1", kind: "sofa", x: 20, y: 7, w: 2, h: 1, walkable: false },
    { id: "lounge-sofa-2", kind: "sofa", x: 22, y: 7, w: 1, h: 1, walkable: false },
    { id: "lounge-table", kind: "desk", x: 21, y: 8, w: 1, h: 1, walkable: false },
    { id: "lab-rack-1", kind: "rack", x: 20, y: 10, w: 2, h: 1, walkable: false },
    { id: "lab-rack-2", kind: "rack", x: 22, y: 10, w: 1, h: 1, walkable: false },
    { id: "lab-console", kind: "console", x: 21, y: 11, w: 2, h: 1, walkable: false },
    { id: "lab-chair", kind: "chair", x: 22, y: 12, w: 1, h: 1, walkable: true },
    { id: "medpod-1", kind: "medpod", x: 1, y: 12, w: 2, h: 1, walkable: false },
    { id: "medpod-2", kind: "medpod", x: 1, y: 13, w: 2, h: 1, walkable: false },
    { id: "med-console", kind: "console", x: 3, y: 12, w: 1, h: 1, walkable: false },
    { id: "server-rack-1", kind: "rack", x: 24, y: 11, w: 1, h: 1, walkable: false },
    { id: "server-rack-2", kind: "rack", x: 25, y: 11, w: 1, h: 1, walkable: false },
    { id: "server-rack-3", kind: "rack", x: 26, y: 11, w: 1, h: 1, walkable: false },
    { id: "server-console", kind: "console", x: 24, y: 12, w: 2, h: 1, walkable: false },
    { id: "engine-rig-1", kind: "console", x: 5, y: 14, w: 2, h: 1, walkable: false },
    { id: "engine-rig-2", kind: "console", x: 7, y: 14, w: 2, h: 1, walkable: false },
    { id: "engine-crate", kind: "crate", x: 9, y: 15, w: 1, h: 1, walkable: false },
    { id: "engine-chair", kind: "chair", x: 6, y: 15, w: 1, h: 1, walkable: true },
    { id: "canteen-table-1", kind: "desk", x: 13, y: 14, w: 2, h: 1, walkable: false },
    { id: "canteen-table-2", kind: "desk", x: 16, y: 14, w: 2, h: 1, walkable: false },
    { id: "canteen-chair-1", kind: "chair", x: 12, y: 15, w: 1, h: 1, walkable: true },
    { id: "canteen-chair-2", kind: "chair", x: 15, y: 15, w: 1, h: 1, walkable: true },
    { id: "canteen-chair-3", kind: "chair", x: 18, y: 15, w: 1, h: 1, walkable: true },
    { id: "cargo-crate-1", kind: "crate", x: 21, y: 14, w: 2, h: 1, walkable: false },
    { id: "cargo-crate-2", kind: "crate", x: 23, y: 15, w: 2, h: 1, walkable: false },
    { id: "cargo-crate-3", kind: "crate", x: 24, y: 13, w: 1, h: 1, walkable: false },
    { id: "cargo-rack", kind: "rack", x: 20, y: 16, w: 2, h: 1, walkable: false }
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
  { id: "npc-meeting", name: "Meeting Bot", status: "online", roomId: "bridge", x: 12, y: 3 },
  { id: "npc-commons", name: "Commons DJ", status: "online", roomId: "commons", x: 14, y: 10 }
];
