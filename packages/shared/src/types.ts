export type RoomType = "OPEN" | "PRIVATE" | "ALL_HANDS";

export interface Room {
  id: string;
  name: string;
  type: RoomType;
  x: number;
  y: number;
  w: number;
  h: number;
  doorClosed?: boolean;
}

export interface DoorTile {
  id: string;
  doorId?: string;
  x: number;
  y: number;
  roomId: string;
  connectsTo: string;
  open: boolean;
}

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

export interface Decor {
  id: string;
  kind: DecorKind;
  x: number;
  y: number;
  w: number;
  h: number;
  walkable: boolean;
}

export interface ShipMap {
  id: string;
  name: string;
  rooms: Room[];
  doors?: DoorTile[];
  decor?: Decor[];
}

export interface CrewMember {
  id: string;
  name: string;
  status: "online" | "away" | "offline";
  roomId: string;
  x: number;
  y: number;
}
