import type { ShipMap } from "./types";

// --- Client → Server messages ---

export interface ClientJoinMessage {
  type: "join";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
}

export interface ClientMoveMessage {
  type: "move";
  userId: string;
  name?: string;
  x: number;
  y: number;
  roomId: string;
}

export interface ClientLeaveMessage {
  type: "leave";
  userId: string;
}

export interface ClientDoorToggleMessage {
  type: "door_toggle";
  userId: string;
  doorId: string;
}

export type ClientMessage =
  | ClientJoinMessage
  | ClientMoveMessage
  | ClientLeaveMessage
  | ClientDoorToggleMessage;

// --- Server → Client messages ---

export interface ServerSnapshotMessage {
  type: "snapshot";
  members: Array<{
    userId: string;
    name: string;
    roomId: string;
    x: number;
    y: number;
  }>;
  map?: ShipMap;
}

export interface ServerMemberJoinedMessage {
  type: "member_joined";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
}

export interface ServerMemberMovedMessage {
  type: "member_moved";
  userId: string;
  name?: string;
  roomId: string;
  x: number;
  y: number;
}

export interface ServerMemberLeftMessage {
  type: "member_left";
  userId: string;
}

export interface ServerDoorStateMessage {
  type: "door_state";
  doorId: string;
  open: boolean;
}

export interface ServerErrorMessage {
  type: "error";
  message: string;
}

export interface ServerSystemMessage {
  type: "system";
  message: string;
}

// Legacy types for backward compat during migration
export interface ServerLegacyJoinMessage {
  type: "join";
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
}

export interface ServerLegacyMoveMessage {
  type: "move";
  userId: string;
  name?: string;
  roomId: string;
  x: number;
  y: number;
}

export interface ServerLegacyLeaveMessage {
  type: "leave";
  userId: string;
}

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
