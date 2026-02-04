"use client";

import { Room, RoomEvent } from "livekit-client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { getHearingVolume, type CrewMember, type ShipMap } from "@/lib/map";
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
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [pendingMicEnabled, setPendingMicEnabled] = useState(true);
  const [callsign, setCallsign] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const identityRef = useRef<string | null>(null);
  const crewRef = useRef<CrewMember[]>(crew);
  const mapRef = useRef(map);
  const localRef = useRef({ roomId: localRoomId, x: localPosition.x, y: localPosition.y });
  const deafenedRef = useRef(deafened);
  const initialJoinPrompted = useRef(false);
  const audioStorageKey = "sameship:audio";

  useEffect(() => {
    setCallsign(getCallsign());
    identityRef.current = ensureGuestId();
  }, []);

  useEffect(() => {
    setPendingMicEnabled(micEnabled);
  }, [micEnabled]);

  useEffect(() => {
    if (initialJoinPrompted.current) return;
    if (status !== "disconnected") return;
    if (!callsign) return;
    initialJoinPrompted.current = true;
    setPendingMicEnabled(micEnabled);
    setJoinModalOpen(true);
  }, [callsign, micEnabled, status]);

  useEffect(() => {
    if (status !== "disconnected") {
      setJoinModalOpen(false);
    }
  }, [status]);

  useEffect(() => {
    if (!joinModalOpen) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setJoinModalOpen(false);
      }
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [joinModalOpen]);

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

  const connectAudio = async (desiredMicEnabled = micEnabled) => {
    if (status === "connecting" || status === "connected") return;
    if (!callsign) return;

    setStatus("connecting");
    setMicEnabled(desiredMicEnabled);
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
      await room.localParticipant.setMicrophoneEnabled(desiredMicEnabled);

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

  const openJoinModal = () => {
    if (status !== "disconnected") return;
    setPendingMicEnabled(micEnabled);
    setJoinModalOpen(true);
  };

  const confirmJoin = () => {
    setJoinModalOpen(false);
    void connectAudio(pendingMicEnabled);
  };

  useEffect(() => {
    applyVolumes();
  }, [crew, localMember, deafened]);

  const statusLabel =
    status === "connected"
      ? "Live"
      : status === "connecting"
        ? "Connecting"
        : status === "error"
          ? "Not configured"
          : "Idle";

  return (
    <div className="hud">
      <div className="hud-row">
        <div>
          <div className="kicker">Status</div>
          <strong>{map.rooms.find((room) => room.id === localRoomId)?.name ?? "Bridge"}</strong>
        </div>
        <span className="badge">{statusLabel}</span>
      </div>
      <div className="hud-row">
        <span className="tag">Mic: {micEnabled ? "Open" : "Muted"}</span>
        <span className="tag">{deafened ? "Deafened" : "Hearing"}</span>
      </div>
      <div className="hud-row">
        {status === "connected" ? (
          <button className="button secondary" onClick={disconnectAudio}>
            Leave audio
          </button>
        ) : (
          <button
            className="button secondary"
            onClick={openJoinModal}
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
      {joinModalOpen && typeof document !== "undefined"
        ? createPortal(
            <div className="audio-gate" role="dialog" aria-modal="true">
              <div className="audio-gate-card">
                <div className="panel-header">
                  <span className="panel-title">Join audio</span>
                </div>
                <p className="muted">
                  Choose your mic state before connecting to the room.
                </p>
                <div className="audio-gate-options">
                  <label className="toggle-row">
                    <input
                      type="checkbox"
                      checked={pendingMicEnabled}
                      onChange={(event) => setPendingMicEnabled(event.target.checked)}
                    />
                    <span>Mic on</span>
                  </label>
                  <span className="tag">
                    You will join {pendingMicEnabled ? "unmuted" : "muted"}.
                  </span>
                </div>
                <div className="audio-gate-actions">
                  <button className="button ghost" onClick={() => setJoinModalOpen(false)}>
                    Cancel
                  </button>
                  <button className="button secondary" onClick={confirmJoin}>
                    Join audio
                  </button>
                </div>
              </div>
            </div>,
            document.body
          )
        : null}
    </div>
  );
}
