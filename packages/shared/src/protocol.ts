import type { CrewMember, DoorTile, ShipMap } from "./types";

// --- Client → Server messages ---

export type ClientJoinMessage = {
  type: "join";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
};

export type ClientMoveMessage = {
  type: "move";
  userId: string;
  name?: string;
  x: number;
  y: number;
  roomId: string;
};

export type ClientLeaveMessage = {
  type: "leave";
  userId: string;
};

export type ClientDoorToggleMessage = {
  type: "door_toggle";
  userId: string;
  doorId: string;
};

export type ClientMessage =
  | ClientJoinMessage
  | ClientMoveMessage
  | ClientLeaveMessage
  | ClientDoorToggleMessage;

// --- Server → Client messages ---

export type ServerSnapshotMessage = {
  type: "snapshot";
  members: Array<{
    userId: string;
    name: string;
    roomId: string;
    x: number;
    y: number;
  }>;
  map?: ShipMap;
};

export type ServerMemberJoinedMessage = {
  type: "member_joined";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
};

export type ServerMemberMovedMessage = {
  type: "member_moved";
  userId: string;
  name?: string;
  roomId: string;
  x: number;
  y: number;
};

export type ServerMemberLeftMessage = {
  type: "member_left";
  userId: string;
};

export type ServerDoorStateMessage = {
  type: "door_state";
  doorId: string;
  open: boolean;
};

export type ServerErrorMessage = {
  type: "error";
  message: string;
};

export type ServerSystemMessage = {
  type: "system";
  message: string;
};

// Legacy types for backward compat during migration
export type ServerLegacyJoinMessage = {
  type: "join";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
};

export type ServerLegacyMoveMessage = {
  type: "move";
  userId: string;
  name?: string;
  roomId: string;
  x: number;
  y: number;
};

export type ServerLegacyLeaveMessage = {
  type: "leave";
  userId: string;
};

export type ServerMessage =
  | ServerSnapshotMessage
  | ServerMemberJoinedMessage
  | ServerMemberMovedMessage
  | ServerMemberLeftMessage
  | ServerDoorStateMessage
  | ServerErrorMessage
  | ServerSystemMessage
  | ServerLegacyJoinMessage
  | ServerLegacyMoveMessage
  | ServerLegacyLeaveMessage;
