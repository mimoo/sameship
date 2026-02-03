export default function WidgetPage() {
  return (
    <main style={{ padding: 20, display: "grid", gap: 16 }}>
      <div className="panel" style={{ padding: 16 }}>
        <div className="panel-header">
          <span className="panel-title">Sameship widget</span>
          <span className="badge">Always on top</span>
        </div>
        <div style={{ display: "grid", gap: 10 }}>
          <strong>Bridge · All-hands</strong>
          <span className="tag">4 nearby voices</span>
          <div style={{ display: "flex", gap: 8 }}>
            <button className="button secondary">Mute</button>
            <button className="button ghost">Deafen</button>
          </div>
        </div>
      </div>
    </main>
  );
}
