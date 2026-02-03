import { Elysia } from "elysia";
import { cors } from "@elysiajs/cors";

type PresenceMessage =
  | {
      type: "join";
      userId: string;
      name: string;
      roomId: string;
      x: number;
      y: number;
    }
  | {
      type: "move";
      userId: string;
      name?: string;
      x: number;
      y: number;
      roomId: string;
    }
  | {
      type: "leave";
      userId: string;
    };

type PresenceState = {
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
  updatedAt: number;
};

const presence = new Map<string, PresenceState>();

const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",").map((value) => value.trim());

const app = new Elysia()
  .use(cors({ origin: allowedOrigins?.length ? allowedOrigins : true }))
  .get("/health", () => ({ ok: true, now: new Date().toISOString() }))
  .get("/config", () => ({
    rtc: {
      provider: "unconfigured",
      note: "Set up LiveKit/mediasoup and expose tokens here."
    }
  }))
  .ws("/presence", {
    open(ws) {
      ws.subscribe("presence");
      ws.send(
        JSON.stringify({
          type: "snapshot",
          members: Array.from(presence.values())
        })
      );
      ws.send(
        JSON.stringify({
          type: "system",
          message: "presence socket connected"
        })
      );
    },
    message(ws, message) {
      const parsed = typeof message === "string" ? message : message.toString();
      let payload: PresenceMessage | null = null;

      try {
        payload = JSON.parse(parsed) as PresenceMessage;
      } catch {
        ws.send(
          JSON.stringify({
            type: "error",
            message: "invalid presence payload"
          })
        );
        return;
      }

      if (payload.type === "join" || payload.type === "move") {
        const existing = presence.get(payload.userId);
        presence.set(payload.userId, {
          userId: payload.userId,
          name: payload.name ?? existing?.name ?? payload.userId,
          roomId: payload.roomId,
          x: payload.x,
          y: payload.y,
          updatedAt: Date.now()
        });
        (ws as { data?: { userId?: string } }).data = { userId: payload.userId };
      }

      if (payload.type === "leave") {
        presence.delete(payload.userId);
      }

      ws.publish("presence", JSON.stringify(payload));
    },
    close(ws) {
      const userId = (ws as { data?: { userId?: string } }).data?.userId;
      if (userId) {
        presence.delete(userId);
        ws.publish(
          "presence",
          JSON.stringify({
            type: "leave",
            userId
          })
        );
      }
      ws.send(
        JSON.stringify({
          type: "system",
          message: "presence socket closed"
        })
      );
    }
  });

const port = Number(process.env.PORT ?? 4001);
app.listen(port);

console.log(`Sameship server listening on http://localhost:${app.server?.port}`);
