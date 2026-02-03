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
