"use client";

import { Room, RoomEvent } from "livekit-client";
import { useEffect, useMemo, useRef, useState } from "react";
import { getHearingVolume, isAudible, type CrewMember, type ShipMap } from "@/lib/map";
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
  const audioStorageKey = "sameship:audio";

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

  useEffect(() => {
    if (typeof window === "undefined") return;
    const stored = window.localStorage.getItem(audioStorageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as { micEnabled?: boolean; deafened?: boolean };
        if (typeof parsed.micEnabled === "boolean") setMicEnabled(parsed.micEnabled);
        if (typeof parsed.deafened === "boolean") setDeafened(parsed.deafened);
      } catch {
        // ignore invalid storage
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== audioStorageKey || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue) as { micEnabled?: boolean; deafened?: boolean };
        if (typeof parsed.micEnabled === "boolean") setMicEnabled(parsed.micEnabled);
        if (typeof parsed.deafened === "boolean") setDeafened(parsed.deafened);
      } catch {
        // ignore invalid storage
      }
    };
    window.addEventListener("storage", handleStorage);
    return () => window.removeEventListener("storage", handleStorage);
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

  useEffect(() => {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(
      audioStorageKey,
      JSON.stringify({ micEnabled, deafened })
    );
  }, [deafened, micEnabled]);

  useEffect(() => {
    if (roomRef.current) {
      void roomRef.current.localParticipant.setMicrophoneEnabled(micEnabled);
    }
  }, [micEnabled]);

  const nearbyCount = useMemo(() => {
    const identity = identityRef.current;
    const local = {
      roomId: localMember.roomId,
      x: localMember.x,
      y: localMember.y
    };
    return crew.filter(
      (member) => member.id !== identity && isAudible(map, local, member)
    ).length;
  }, [crew, localMember, map]);

  const applyVolumes = () => {
    const room = roomRef.current;
    if (!room) return;

    const local = localRef.current;
    const currentCrew = crewRef.current;
    const isDeafened = deafenedRef.current;

    room.remoteParticipants.forEach((participant) => {
      const remote = currentCrew.find((member) => member.id === participant.identity);
      const volume =
        remote && !isDeafened
          ? getHearingVolume(mapRef.current, local, {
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

  const toggleMute = () => {
    setMicEnabled((prev) => !prev);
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
