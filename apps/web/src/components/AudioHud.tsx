"use client";

import { Room, RoomEvent } from "livekit-client";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ensureGuestId, getCallsign } from "@/lib/guest";
import { type CrewMember, getHearingVolume, type ShipMap } from "@/lib/map";

interface AudioHudProps {
  map: ShipMap;
  crew: CrewMember[];
  localRoomId: string;
  localPosition: { x: number; y: number };
}

export default function AudioHud({
  map,
  crew,
  localRoomId,
  localPosition,
}: AudioHudProps) {
  const [status, setStatus] = useState<
    "disconnected" | "connecting" | "connected" | "error"
  >("disconnected");
  const [micEnabled, setMicEnabled] = useState(true);
  const [deafened, setDeafened] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [pendingMicEnabled, setPendingMicEnabled] = useState(true);
  const [callsign, setCallsign] = useState<string | null>(null);
  const roomRef = useRef<Room | null>(null);
  const identityRef = useRef<string | null>(null);
  const crewRef = useRef<CrewMember[]>(crew);
  const mapRef = useRef(map);
  const localRef = useRef({
    roomId: localRoomId,
    x: localPosition.x,
    y: localPosition.y,
  });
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
    if (initialJoinPrompted.current) {
      return;
    }
    if (status !== "disconnected") {
      return;
    }
    if (!callsign) {
      return;
    }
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
    if (!joinModalOpen) {
      return;
    }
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
    if (typeof window === "undefined") {
      return;
    }
    const stored = window.localStorage.getItem(audioStorageKey);
    if (stored) {
      try {
        const parsed = JSON.parse(stored) as {
          micEnabled?: boolean;
          deafened?: boolean;
        };
        if (typeof parsed.micEnabled === "boolean") {
          setMicEnabled(parsed.micEnabled);
        }
        if (typeof parsed.deafened === "boolean") {
          setDeafened(parsed.deafened);
        }
      } catch {
        // ignore invalid storage
      }
    }
    const handleStorage = (event: StorageEvent) => {
      if (event.key !== audioStorageKey || !event.newValue) {
        return;
      }
      try {
        const parsed = JSON.parse(event.newValue) as {
          micEnabled?: boolean;
          deafened?: boolean;
        };
        if (typeof parsed.micEnabled === "boolean") {
          setMicEnabled(parsed.micEnabled);
        }
        if (typeof parsed.deafened === "boolean") {
          setDeafened(parsed.deafened);
        }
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
        y: localPosition.y,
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
      y: localMember.y,
    };
  }, [localMember]);

  useEffect(() => {
    deafenedRef.current = deafened;
  }, [deafened]);

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }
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
    if (!room) {
      return;
    }

    const local = localRef.current;
    const currentCrew = crewRef.current;
    const isDeafened = deafenedRef.current;

    room.remoteParticipants.forEach((participant) => {
      const remote = currentCrew.find(
        (member) => member.id === participant.identity
      );
      const volume =
        remote && !isDeafened
          ? getHearingVolume(mapRef.current, local, {
              roomId: remote.roomId,
              x: remote.x,
              y: remote.y,
            })
          : 0;

      participant.audioTrackPublications.forEach((publication) => {
        const track = publication.audioTrack;
        if (track && "setVolume" in track) {
          (track as { setVolume: (v: number) => void }).setVolume(volume);
        }
      });
    });
  };

  const connectAudio = async (desiredMicEnabled = micEnabled) => {
    if (status === "connecting" || status === "connected") {
      return;
    }
    if (!callsign) {
      return;
    }

    setStatus("connecting");
    setMicEnabled(desiredMicEnabled);
    try {
      const identity = identityRef.current ?? ensureGuestId();
      if (!identity) {
        throw new Error("missing_identity");
      }

      const response = await fetch(
        `/api/rtc/token?identity=${encodeURIComponent(identity)}&name=${encodeURIComponent(callsign)}`
      );
      if (!response.ok) {
        throw new Error("token_request_failed");
      }
      const { token, url } = await response.json();

      const room = new Room({
        adaptiveStream: true,
        dynacast: true,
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
    if (status !== "disconnected") {
      return;
    }
    setPendingMicEnabled(micEnabled);
    setJoinModalOpen(true);
  };

  const confirmJoin = () => {
    setJoinModalOpen(false);
    void connectAudio(pendingMicEnabled);
  };

  useEffect(() => {
    applyVolumes();
  }, [applyVolumes]);

  const statusColor =
    status === "connected"
      ? "bg-[#00ffcc]"
      : status === "connecting"
        ? "bg-[#fb923c] animate-pulse"
        : status === "error"
          ? "bg-[#ff6b6b]"
          : "bg-[#b5c0e6]/40";

  const statusLabel =
    status === "connected"
      ? "Live"
      : status === "connecting"
        ? "Connecting"
        : status === "error"
          ? "Not configured"
          : "Idle";

  return (
    <div className="hud grid gap-3">
      <div className="flex items-center justify-between">
        <div className="grid gap-1">
          <span className="text-[#b5c0e6] text-[0.65rem] uppercase tracking-[0.2em]">
            Room
          </span>
          <span className="font-semibold text-[#f6f8ff] text-sm">
            {map.rooms.find((room) => room.id === localRoomId)?.name ??
              "Bridge"}
          </span>
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/25 bg-[#0a0f1a]/80 px-2.5 py-1 text-[#b5c0e6] text-[0.65rem]">
          <span
            className={`inline-block h-1.5 w-1.5 rounded-full ${statusColor}`}
          />
          {statusLabel}
        </span>
      </div>

      <div className="flex gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] ${
            micEnabled
              ? "border-[#00ffcc]/25 text-[#00ffcc]"
              : "border-[#ff6b6b]/25 text-[#ff6b6b]"
          }`}
        >
          {micEnabled ? "Mic Open" : "Muted"}
        </span>
        <span
          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[0.65rem] ${
            deafened
              ? "border-[#ff6b6b]/25 text-[#ff6b6b]"
              : "border-[#00ffcc]/25 text-[#00ffcc]"
          }`}
        >
          {deafened ? "Deafened" : "Hearing"}
        </span>
      </div>

      <div className="flex gap-2">
        {status === "connected" ? (
          <button
            className="flex-1 rounded-lg border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-3 py-2 font-medium text-[#ff6b6b] text-xs transition-colors hover:bg-[#ff6b6b]/20"
            onClick={disconnectAudio}
          >
            Disconnect
          </button>
        ) : (
          <button
            className="flex-1 rounded-lg border border-[#00d9ff]/30 bg-[#00d9ff]/10 px-3 py-2 font-medium text-[#00d9ff] text-xs transition-colors hover:bg-[#00d9ff]/20 disabled:opacity-40"
            disabled={status === "connecting" || !callsign}
            onClick={openJoinModal}
          >
            {status === "connecting" ? "Connecting..." : "Join Audio"}
          </button>
        )}
        <button
          className={`rounded-lg border px-3 py-2 font-medium text-xs transition-colors ${
            micEnabled
              ? "border-[#00d9ff]/20 bg-[#0e1628]/80 text-[#b5c0e6] hover:bg-[#0e1628]"
              : "border-[#fb923c]/30 bg-[#fb923c]/10 text-[#fb923c] hover:bg-[#fb923c]/20"
          }`}
          onClick={toggleMute}
        >
          {micEnabled ? "Mute" : "Unmute"}
        </button>
        <button
          className={`rounded-lg border px-3 py-2 font-medium text-xs transition-colors ${
            deafened
              ? "border-[#fb923c]/30 bg-[#fb923c]/10 text-[#fb923c] hover:bg-[#fb923c]/20"
              : "border-[#00d9ff]/15 bg-transparent text-[#b5c0e6] hover:bg-[#0e1628]/60"
          }`}
          onClick={toggleDeafen}
        >
          {deafened ? "Undeafen" : "Deafen"}
        </button>
      </div>

      {joinModalOpen && typeof document !== "undefined"
        ? createPortal(
            <div
              aria-modal="true"
              className="fixed inset-0 z-[60] grid place-items-center bg-[#060a16]/85 p-6 backdrop-blur-sm"
              role="dialog"
            >
              <div className="w-full max-w-md rounded-2xl border border-[#00d9ff]/30 bg-[#10182e]/95 p-6 shadow-2xl shadow-[#040816]/60">
                <div className="mb-4 flex items-center justify-between">
                  <h3 className="font-[family-name:var(--font-display)] text-[#f6f8ff] text-sm uppercase tracking-wider">
                    Establish Link
                  </h3>
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-[#00d9ff]/20 bg-[#00d9ff]/5 px-2.5 py-1 text-[#b5c0e6] text-[0.6rem]">
                    Audio Channel
                  </span>
                </div>
                <p className="mb-4 text-[#b5c0e6] text-sm leading-relaxed">
                  Choose your mic state before connecting to the room.
                </p>
                <div className="mb-5 grid gap-3">
                  <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-[#00d9ff]/15 bg-[#0a0f1a]/60 px-4 py-3 transition-colors hover:border-[#00d9ff]/30">
                    <input
                      checked={pendingMicEnabled}
                      className="h-4 w-4 accent-[#00d9ff]"
                      onChange={(event) =>
                        setPendingMicEnabled(event.target.checked)
                      }
                      type="checkbox"
                    />
                    <span className="font-medium text-[#f6f8ff] text-sm">
                      Mic on
                    </span>
                  </label>
                  <span className="rounded-full border border-[#00d9ff]/15 px-3 py-1.5 text-center text-[#b5c0e6] text-xs">
                    You will join {pendingMicEnabled ? "unmuted" : "muted"}.
                  </span>
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    className="rounded-lg border border-[#00d9ff]/15 bg-transparent px-4 py-2 text-[#b5c0e6] text-sm transition-colors hover:bg-[#0e1628]/60"
                    onClick={() => setJoinModalOpen(false)}
                  >
                    Cancel
                  </button>
                  <button
                    className="rounded-lg border border-[#00d9ff]/40 bg-[#00d9ff]/15 px-4 py-2 font-medium text-[#00d9ff] text-sm transition-colors hover:bg-[#00d9ff]/25"
                    onClick={confirmJoin}
                  >
                    Establish Link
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
