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
    <main>
      <section className="hero">
        <div className="panel" style={{ display: "grid", gap: 24 }}>
          <div className="panel-header">
            <span className="badge">Sameship · Nebula Sprint</span>
            <div style={{ display: "flex", gap: 12 }}>
              <Link className="button secondary" href="/editor">
                Map editor
              </Link>
              <Link className="button" href="/app">
                Enter ship
              </Link>
            </div>
          </div>
          <h1>
            A self-hosted virtual office for small crews, built like a cozy space RPG.
          </h1>
          <p>
            The ship is your office: roam the bridge, retreat to focus pods, or jump
            into all-hands when it is time to sync. Designed for ~20 teammates with
            audio-only presence, pixel-ish charm, and zero surveillance.
          </p>
          <CallsignEntry />
        </div>

        <div className="hero-grid">
          {features.map((feature) => (
            <div className="card" key={feature.title}>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="hero" style={{ paddingTop: 0 }}>
        <div className="panel" style={{ display: "grid", gap: 16 }}>
          <span className="kicker">Ship log</span>
          <h2 style={{ margin: 0 }}>Planned next modules</h2>
          <p>
            We will wire a self-hosted SFU (LiveKit or mediasoup), realtime presence
            sockets, and a drag-and-drop editor with save/publish flows. The visual
            direction is inspired by Octopath Traveler: soft pixels, warm gradients,
            and glowing edges.
          </p>
        </div>
      </section>

      <footer className="footer">
        Built for the ZKSecurity crew · Sameship is self-hosted by default.
      </footer>
    </main>
  );
}
