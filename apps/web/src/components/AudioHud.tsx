"use client";

import { Room, RoomEvent } from "livekit-client";
import { useEffect, useMemo, useRef, useState } from "react";
import { type CrewMember, type ShipMap } from "@/lib/map";
import { ensureGuestId, getCallsign } from "@/lib/guest";

type AudioHudProps = {
  map: ShipMap;
  crew: CrewMember[];
  localRoomId: string;
  localPosition: { x: number; y: number };
};

export default function AudioHud({ map, crew, localRoomId, localPosition }: AudioHudProps) {
  const [status, setStatus] = useState<"disconnected" | "connecting" | "connected" | "error">(
    "disconnected"
  );
  const [micEnabled, setMicEnabled] = useState(true);
  const [deafened, setDeafened] = useState(false);
  const [callsign, setCallsign] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const identityRef = useRef<string | null>(null);
  const crewRef = useRef<CrewMember[]>(crew);
  const mapRef = useRef(map);
  const localRef = useRef({ roomId: localRoomId, x: localPosition.x, y: localPosition.y });
  const deafenedRef = useRef(deafened);

  useEffect(() => {
    setCallsign(getCallsign());
    identityRef.current = ensureGuestId();
  }, []);

  useEffect(() => {
    return () => {
      roomRef.current?.disconnect();
      roomRef.current = null;
    };
  }, []);

  const localMember = useMemo(() => {
    const identity = identityRef.current;
    const fromPresence = crew.find((member) => member.id === identity);
    return (
      fromPresence ?? {
        roomId: localRoomId,
        x: localPosition.x,
        y: localPosition.y
      }
    );
  }, [crew, localPosition.x, localPosition.y, localRoomId]);

  useEffect(() => {
    crewRef.current = crew;
  }, [crew]);

  useEffect(() => {
    mapRef.current = map;
  }, [map]);

  useEffect(() => {
    localRef.current = {
      roomId: localMember.roomId,
      x: localMember.x,
      y: localMember.y
    };
  }, [localMember]);

  useEffect(() => {
    deafenedRef.current = deafened;
  }, [deafened]);

  const nearbyCount = useMemo(() => {
    const identity = identityRef.current;
    return crew.filter(
      (member) => member.roomId === localRoomId && member.id !== identity
    ).length;
  }, [crew, localRoomId]);

  const applyVolumes = () => {
    const room = roomRef.current;
    if (!room) return;

    const local = localRef.current;
    const currentCrew = crewRef.current;
    const isDeafened = deafenedRef.current;

    const computeVolume = (
      local: { roomId: string; x: number; y: number },
      remote: { roomId: string; x: number; y: number }
    ) => {
      if (local.roomId !== remote.roomId) return 0;
      const roomType = mapRef.current.rooms.find((item) => item.id === local.roomId)?.type;
      if (roomType === "ALL_HANDS") return 1;
      const dx = local.x - remote.x;
      const dy = local.y - remote.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      return Math.max(0.2, 1 - distance / 8);
    };

    room.remoteParticipants.forEach((participant) => {
      const remote = currentCrew.find((member) => member.id === participant.identity);
      const volume =
        remote && !isDeafened
          ? computeVolume(local, {
              roomId: remote.roomId,
              x: remote.x,
              y: remote.y
            })
          : 0;

      participant.audioTrackPublications.forEach((publication) => {
        publication.audioTrack?.setVolume(volume);
      });
    });
  };

  const connectAudio = async () => {
    if (status === "connecting" || status === "connected") return;
    if (!callsign) return;

    setStatus("connecting");
    try {
      const identity = identityRef.current ?? ensureGuestId();
      if (!identity) throw new Error("missing_identity");

      const response = await fetch(
        `/api/rtc/token?identity=${encodeURIComponent(identity)}&name=${encodeURIComponent(callsign)}`
      );
      if (!response.ok) {
        throw new Error("token_request_failed");
      }
      const { token, url } = await response.json();

      const room = new Room({
        adaptiveStream: true,
        dynacast: true
      });

      room.on(RoomEvent.Disconnected, () => {
        setStatus("disconnected");
        roomRef.current = null;
      });

      room.on(RoomEvent.TrackSubscribed, applyVolumes);
      room.on(RoomEvent.ParticipantConnected, applyVolumes);
      room.on(RoomEvent.ParticipantDisconnected, applyVolumes);

      await room.connect(url, token, { autoSubscribe: true });
      await room.localParticipant.setMicrophoneEnabled(micEnabled);

      roomRef.current = room;
      setStatus("connected");
      applyVolumes();
    } catch {
      setStatus("error");
    }
  };

  const disconnectAudio = async () => {
    roomRef.current?.disconnect();
    roomRef.current = null;
    setStatus("disconnected");
  };

  const toggleMute = async () => {
    const next = !micEnabled;
    setMicEnabled(next);
    if (roomRef.current) {
      await roomRef.current.localParticipant.setMicrophoneEnabled(next);
    }
  };

  const toggleDeafen = () => {
    setDeafened((prev) => !prev);
  };

  useEffect(() => {
    applyVolumes();
  }, [crew, localMember, deafened]);

  return (
    <div className="hud">
      <div className="hud-row">
        <div>
          <div className="kicker">Audio status</div>
          <strong>{map.rooms.find((room) => room.id === localRoomId)?.name ?? "Bridge"}</strong>
        </div>
        <span className="badge">{status}</span>
      </div>
      <div className="hud-row">
        <span className="tag">Mic: {micEnabled ? "Open" : "Muted"}</span>
        <span className="tag">Spatial: {deafened ? "Off" : "On"}</span>
        <span className="tag">Nearby: {nearbyCount}</span>
      </div>
      <div className="hud-row">
        {status === "connected" ? (
          <button className="button secondary" onClick={disconnectAudio}>
            Leave audio
          </button>
        ) : (
          <button
            className="button secondary"
            onClick={connectAudio}
            disabled={status === "connecting" || !callsign}
          >
            Join audio
          </button>
        )}
        <button className="button" onClick={toggleMute}>
          {micEnabled ? "Mute" : "Unmute"}
        </button>
        <button className="button ghost" onClick={toggleDeafen}>
          {deafened ? "Undeafen" : "Deafen"}
        </button>
      </div>
      <div className="hud-row">
        <span className="kicker">Spatial mix</span>
        <span className="tag">Proximity falloff</span>
      </div>
      {status === "error" && (
        <div className="hud-row">
          <span className="tag">Check LiveKit + token endpoint</span>
        </div>
      )}
    </div>
  );
}
