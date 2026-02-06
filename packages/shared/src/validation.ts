import { canTraverseDoor, getRoomAt, isWalkableTile } from "./map";
import type { ShipMap } from "./types";

export interface MoveValidation {
  valid: boolean;
  reason?: string;
}

export const validateMove = (
  map: ShipMap,
  from: { x: number; y: number },
  to: { x: number; y: number }
): MoveValidation => {
  const dx = Math.abs(to.x - from.x);
  const dy = Math.abs(to.y - from.y);
  const stepDistance = Math.hypot(dx, dy);

  if (stepDistance > 1.5) {
    return { valid: false, reason: "Move rejected: step distance too large" };
  }

  const toRoom = getRoomAt(map, to.x, to.y);
  if (!toRoom) {
    return {
      valid: false,
      reason: "Move rejected: target is outside any room",
    };
  }

  if (!isWalkableTile(map, to.x, to.y)) {
    return { valid: false, reason: "Move rejected: target tile is blocked" };
  }

  const fromRoom = getRoomAt(map, from.x, from.y);
  if (!canTraverseDoor(map, fromRoom, toRoom, from, to)) {
    return {
      valid: false,
      reason: "Move rejected: door is closed or no path between rooms",
    };
  }

  return { valid: true };
};

export interface DoorToggleValidation {
  valid: boolean;
  reason?: string;
}

export const validateDoorToggle = (
  map: ShipMap,
  userPos: { x: number; y: number },
  doorId: string
): DoorToggleValidation => {
  const doors = map.doors ?? [];
  const doorTiles = doors.filter((d) => (d.doorId ?? d.id) === doorId);

  if (doorTiles.length === 0) {
    return { valid: false, reason: "Door toggle rejected: door not found" };
  }

  const isAdjacent = doorTiles.some(
    (door) => Math.abs(door.x - userPos.x) + Math.abs(door.y - userPos.y) <= 1
  );

  if (!isAdjacent) {
    return {
      valid: false,
      reason: "Door toggle rejected: not adjacent to door",
    };
  }

  return { valid: true };
};
