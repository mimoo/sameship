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

export type ShipMap = {
  id: string;
  name: string;
  rooms: Room[];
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

export const canTraverseDoor = (fromRoom: Room | undefined, toRoom: Room | undefined) => {
  if (!fromRoom || !toRoom) return false;
  if (fromRoom.id === toRoom.id) return true;
  if (fromRoom.doorClosed || toRoom.doorClosed) return false;
  return true;
};

export const HEARING_RANGE = 3;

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

  const anyAllHands = localRoom.type === "ALL_HANDS" || remoteRoom.type === "ALL_HANDS";
  if (anyAllHands) return 1;

  if (local.roomId !== remote.roomId) return 0;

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
    { id: "bridge", name: "Bridge", type: "ALL_HANDS", x: 9, y: 1, w: 8, h: 3, doorClosed: false },
    { id: "nav", name: "Nav Loft", type: "OPEN", x: 2, y: 1, w: 6, h: 3, doorClosed: false },
    { id: "comms", name: "Comms Deck", type: "OPEN", x: 18, y: 1, w: 6, h: 3, doorClosed: false },
    { id: "hall", name: "Main Corridor", type: "OPEN", x: 7, y: 4, w: 12, h: 7, doorClosed: false },
    { id: "quarters", name: "Crew Quarters", type: "PRIVATE", x: 2, y: 5, w: 6, h: 5, doorClosed: true },
    { id: "focus", name: "Focus Pods", type: "PRIVATE", x: 18, y: 5, w: 6, h: 4, doorClosed: true },
    { id: "lab", name: "Signal Lab", type: "OPEN", x: 18, y: 9, w: 6, h: 3, doorClosed: false },
    { id: "engine", name: "Engine Bay", type: "OPEN", x: 3, y: 11, w: 7, h: 4, doorClosed: false },
    { id: "canteen", name: "Canteen", type: "OPEN", x: 15, y: 11, w: 8, h: 4, doorClosed: false }
  ]
};

export const mapFromApi = (data: ShipMap | null | undefined): ShipMap => {
  if (!data || !Array.isArray(data.rooms)) return demoMap;
  return {
    ...data,
    rooms: data.rooms.map((room) => ({
      ...room,
      doorClosed: room.doorClosed ?? false
    }))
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
  { id: "1", name: "Aya", status: "online", roomId: "bridge", x: 12, y: 2 },
  { id: "2", name: "Kiran", status: "online", roomId: "engine", x: 4, y: 12 },
  { id: "3", name: "Mira", status: "away", roomId: "lab", x: 20, y: 10 },
  { id: "4", name: "Soren", status: "online", roomId: "canteen", x: 19, y: 12 }
];
