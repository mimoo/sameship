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
    { id: "bridge", name: "Bridge", type: "ALL_HANDS", x: 1, y: 1, w: 6, h: 3 },
    { id: "engine", name: "Engine Bay", type: "OPEN", x: 1, y: 5, w: 4, h: 3 },
    { id: "lab", name: "Signal Lab", type: "OPEN", x: 6, y: 5, w: 4, h: 3 },
    { id: "captain", name: "Captain's Quarters", type: "PRIVATE", x: 1, y: 9, w: 3, h: 2, doorClosed: true },
    { id: "pod", name: "Focus Pod", type: "PRIVATE", x: 5, y: 9, w: 3, h: 2, doorClosed: false },
    { id: "canteen", name: "Canteen", type: "OPEN", x: 9, y: 1, w: 4, h: 3 }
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
  { id: "1", name: "Aya", status: "online", roomId: "bridge", x: 2, y: 2 },
  { id: "2", name: "Kiran", status: "online", roomId: "engine", x: 2, y: 6 },
  { id: "3", name: "Mira", status: "away", roomId: "lab", x: 7, y: 6 },
  { id: "4", name: "Soren", status: "online", roomId: "canteen", x: 10, y: 2 }
];
