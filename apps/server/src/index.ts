import { cors } from "@elysiajs/cors";
import type { ClientMessage, ShipMap } from "@sameship/shared";
import { getRoomAt, validateDoorToggle, validateMove } from "@sameship/shared";
import { Elysia } from "elysia";
import { loadMap } from "./map-loader";

interface PresenceState {
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
  updatedAt: number;
}

const shipMap: ShipMap = loadMap();
const presence = new Map<string, PresenceState>();

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",").map((value) =>
  value.trim()
);

const app = new Elysia()
  .use(cors({ origin: allowedOrigins?.length ? allowedOrigins : true }))
  .get("/health", () => ({ ok: true, now: new Date().toISOString() }))
  .get("/config", () => ({
    rtc: {
      provider: "unconfigured",
      note: "Set up LiveKit/mediasoup and expose tokens here.",
    },
  }))
  .ws("/presence", {
    open(ws) {
      ws.subscribe("presence");
      ws.send(
        JSON.stringify({
          type: "snapshot",
          members: Array.from(presence.values()),
          map: shipMap,
        })
      );
      ws.send(
        JSON.stringify({
          type: "system",
          message: "presence socket connected",
        })
      );
    },
    message(ws, message) {
      const parsed = typeof message === "string" ? message : message.toString();
      let payload: ClientMessage | null = null;

      try {
        payload = JSON.parse(parsed) as ClientMessage;
      } catch {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "invalid presence payload",
          })
        );
        return;
      }

      if (payload.type === "join") {
        const existing = presence.get(payload.userId);
        const room = getRoomAt(shipMap, payload.x, payload.y);
        const roomId = room?.id ?? payload.roomId;
        presence.set(payload.userId, {
          userId: payload.userId,
          name: payload.name ?? existing?.name ?? payload.userId,
          roomId,
          x: payload.x,
          y: payload.y,
          updatedAt: Date.now(),
        });
        (ws as { data?: { userId?: string } }).data = {
          userId: payload.userId,
        };

        // New protocol
        const joinedMsg = JSON.stringify({
          type: "member_joined",
          userId: payload.userId,
          name: payload.name,
          roomId,
          x: payload.x,
          y: payload.y,
        });
        ws.publish("presence", joinedMsg);
        ws.send(joinedMsg);

        // Legacy compat
        const legacyJoin = JSON.stringify({
          type: "join",
          userId: payload.userId,
          name: payload.name,
          roomId,
          x: payload.x,
          y: payload.y,
        });
        ws.publish("presence", legacyJoin);
      }

      if (payload.type === "move") {
        const current = presence.get(payload.userId);
        if (!current) {
          ws.send(JSON.stringify({ type: "error", message: "Not joined yet" }));
          return;
        }

        const from = { x: current.x, y: current.y };
        const to = { x: payload.x, y: payload.y };
        const validation = validateMove(shipMap, from, to);

        if (!validation.valid) {
          ws.send(
            JSON.stringify({
              type: "error",
              message: validation.reason ?? "Move rejected",
            })
          );
          return;
        }

        const room = getRoomAt(shipMap, to.x, to.y);
        const roomId = room?.id ?? payload.roomId;
        presence.set(payload.userId, {
          userId: payload.userId,
          name: payload.name ?? current.name,
          roomId,
          x: to.x,
          y: to.y,
          updatedAt: Date.now(),
        });

        // New protocol
        const movedMsg = JSON.stringify({
          type: "member_moved",
          userId: payload.userId,
          name: payload.name ?? current.name,
          roomId,
          x: to.x,
          y: to.y,
        });
        ws.publish("presence", movedMsg);
        ws.send(movedMsg);

        // Legacy compat
        const legacyMove = JSON.stringify({
          type: "move",
          userId: payload.userId,
          name: payload.name ?? current.name,
          roomId,
          x: to.x,
          y: to.y,
        });
        ws.publish("presence", legacyMove);
      }

      if (payload.type === "door_toggle") {
        const current = presence.get(payload.userId);
        if (!current) {
          ws.send(JSON.stringify({ type: "error", message: "Not joined yet" }));
          return;
        }

        const userPos = { x: current.x, y: current.y };
        const validation = validateDoorToggle(shipMap, userPos, payload.doorId);

        if (!validation.valid) {
          ws.send(
            JSON.stringify({
              type: "error",
              message: validation.reason ?? "Door toggle rejected",
            })
          );
          return;
        }

        // Toggle all door tiles with matching doorId
        const doors = shipMap.doors ?? [];
        const matchingDoors = doors.filter(
          (d) => (d.doorId ?? d.id) === payload.doorId
        );
        const newState = !matchingDoors[0]?.open;
        for (const door of matchingDoors) {
          door.open = newState;
        }

        // Broadcast door state to all
        const doorMsg = JSON.stringify({
          type: "door_state",
          doorId: payload.doorId,
          open: newState,
        });
        ws.publish("presence", doorMsg);
        ws.send(doorMsg);
      }

      if (payload.type === "leave") {
        presence.delete(payload.userId);

        // New protocol
        const leftMsg = JSON.stringify({
          type: "member_left",
          userId: payload.userId,
        });
        ws.publish("presence", leftMsg);

        // Legacy compat
        const legacyLeave = JSON.stringify({
          type: "leave",
          userId: payload.userId,
        });
        ws.publish("presence", legacyLeave);
      }
    },
    close(ws) {
      const userId = (ws as { data?: { userId?: string } }).data?.userId;
      if (userId) {
        presence.delete(userId);

        // New protocol
        ws.publish(
          "presence",
          JSON.stringify({
            type: "member_left",
            userId,
          })
        );

        // Legacy compat
        ws.publish(
          "presence",
          JSON.stringify({
            type: "leave",
            userId,
          })
        );
      }
    },
  });

const port = Number(process.env.PORT ?? 4001);
app.listen(port);

console.log(
  `Sameship server listening on http://localhost:${app.server?.port}`
);
