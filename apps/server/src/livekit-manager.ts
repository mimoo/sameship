import { isAudible, type ShipMap } from "@sameship/shared";
import { RoomServiceClient } from "livekit-server-sdk";

interface PresenceState {
  userId: string;
  name: string;
  roomId: string;
  x: number;
  y: number;
}

let roomService: RoomServiceClient | null = null;
let livekitRoom = "sameship";

export const initLiveKit = () => {
  const apiKey = process.env.LIVEKIT_API_KEY;
  const apiSecret = process.env.LIVEKIT_API_SECRET;
  const url = process.env.LIVEKIT_URL;
  livekitRoom = process.env.LIVEKIT_ROOM ?? "sameship";

  if (!(apiKey && apiSecret && url)) {
    console.log(
      "[livekit-manager] LiveKit env not configured, subscription control disabled"
    );
    return;
  }

  roomService = new RoomServiceClient(url, apiKey, apiSecret);
  console.log(`[livekit-manager] Initialized for room: ${livekitRoom}`);
};

export const updateSubscriptions = async (
  map: ShipMap,
  presence: Map<string, PresenceState>
) => {
  if (!roomService) {
    return;
  }

  const members = Array.from(presence.values());

  for (const member of members) {
    const local = { roomId: member.roomId, x: member.x, y: member.y };
    const subscribeTo: string[] = [];
    const unsubscribeFrom: string[] = [];

    for (const other of members) {
      if (other.userId === member.userId) {
        continue;
      }
      const remote = { roomId: other.roomId, x: other.x, y: other.y };
      if (isAudible(map, local, remote)) {
        subscribeTo.push(other.userId);
      } else {
        unsubscribeFrom.push(other.userId);
      }
    }

    try {
      if (subscribeTo.length > 0 || unsubscribeFrom.length > 0) {
        // Get the participant's tracks to manage subscriptions
        const participants = await roomService.listParticipants(livekitRoom);
        const participant = participants.find(
          (p) => p.identity === member.userId
        );
        if (!participant) {
          continue;
        }

        // Update subscriptions for each relevant track
        for (const other of members) {
          if (other.userId === member.userId) {
            continue;
          }
          const otherParticipant = participants.find(
            (p) => p.identity === other.userId
          );
          if (!otherParticipant) {
            continue;
          }

          const shouldHear = subscribeTo.includes(other.userId);
          const trackSids = otherParticipant.tracks
            .filter((t) => t.type === 1) // AUDIO type
            .map((t) => t.sid);

          if (trackSids.length > 0) {
            await roomService?.updateSubscriptions(
              livekitRoom,
              member.userId,
              trackSids,
              shouldHear
            );
          }
        }
      }
    } catch {
      // Silently fail - LiveKit room may not have these participants
    }
  }
};
