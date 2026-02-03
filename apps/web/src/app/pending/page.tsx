import Link from "next/link";

export default function PendingPage() {
  return (
    <main style={{ padding: "64px 8vw", display: "grid", gap: 24 }}>
      <div className="panel" style={{ maxWidth: 720 }}>
        <div className="panel-header">
          <span className="panel-title">Awaiting clearance</span>
          <span className="badge">Pending</span>
        </div>
        <h2 style={{ marginTop: 0 }}>You are queued for approval</h2>
        <p style={{ color: "var(--muted)" }}>
          A (super)admin must approve your access before you can board the ship.
          Once approved, refresh this page or return to the bridge.
        </p>
        <div style={{ display: "flex", gap: 12 }}>
          <Link className="button secondary" href="/">
            Back to launch
          </Link>
          <Link className="button" href="/app">
            Check again
          </Link>
        </div>
      </div>
    </main>
  );
}
