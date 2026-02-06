import Link from "next/link";
import CallsignEntry from "@/components/CallsignEntry";

const features = [
  {
    title: "Spatial audio only",
    body: "Proximity-based WebRTC audio, tuned for focus-first coordination."
  },
  {
    title: "Custom spaceship map",
    body: "Drag-and-drop rooms, door logic, and themed environments."
  },
  {
    title: "Live presence",
    body: "See crew movement in real time with room-level context."
  },
  {
    title: "All-hands mode",
    body: "One room, full-volume, no spatial falloff."
  },
  {
    title: "Admin controls",
    body: "Role-based access with explicit approval flows."
  },
  {
    title: "Desktop widget",
    body: "Always-on-top Tauri companion with audio quick actions."
  }
];

export default function HomePage() {
  return (
    <main className="min-h-screen">
      <section className="mx-auto max-w-6xl px-[8vw] pt-24 pb-16">
        <div className="mb-16 grid gap-8">
          <div className="flex items-center justify-between gap-4 flex-wrap">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#00d9ff]/30 bg-[#00d9ff]/10 px-4 py-1.5 text-xs font-medium tracking-wide text-[#f6f8ff]">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ffcc] animate-pulse" />
              Sameship &middot; Nebula Sprint
            </span>
            <div className="flex gap-3">
              <Link
                className="button secondary text-sm"
                href="/editor"
              >
                Map editor
              </Link>
              <Link
                className="button text-sm"
                href="/app"
              >
                Enter ship
              </Link>
            </div>
          </div>

          <h1 className="font-[family-name:var(--font-display)] text-[clamp(1.6rem,4vw,3.2rem)] leading-tight tracking-tight text-[#f6f8ff]">
            A self-hosted virtual office for small crews, built like a cozy space RPG.
          </h1>

          <p className="max-w-2xl text-base leading-relaxed text-[#b5c0e6]">
            The ship is your office: roam the bridge, retreat to focus pods, or jump
            into all-hands when it is time to sync. Designed for ~20 teammates with
            audio-only presence, pixel-ish charm, and zero surveillance.
          </p>

          <CallsignEntry />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group rounded-2xl border border-[#00d9ff]/15 bg-[#0a1022]/80 p-5 shadow-lg shadow-[#030818]/40 transition-colors hover:border-[#00d9ff]/30"
            >
              <h3 className="mb-2 text-sm font-semibold text-[#f6f8ff]">{feature.title}</h3>
              <p className="text-sm leading-relaxed text-[#b5c0e6]">{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-[8vw] pb-16">
        <div className="panel grid gap-4">
          <span className="kicker">Ship log</span>
          <h2 className="m-0 font-[family-name:var(--font-display)] text-lg text-[#f6f8ff]">
            Planned next modules
          </h2>
          <p className="max-w-2xl text-sm leading-relaxed text-[#b5c0e6]">
            We will wire a self-hosted SFU (LiveKit or mediasoup), realtime presence
            sockets, and a drag-and-drop editor with save/publish flows. The visual
            direction is inspired by Octopath Traveler: soft pixels, warm gradients,
            and glowing edges.
          </p>
        </div>
      </section>

      <footer className="border-t border-[#00d9ff]/10 px-[8vw] py-8 text-sm text-[#b5c0e6]">
        Built for the ZKSecurity crew &middot; Sameship is self-hosted by default.
      </footer>
    </main>
  );
}
