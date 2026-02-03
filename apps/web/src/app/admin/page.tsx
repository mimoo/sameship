import Link from "next/link";
import AdminTable from "@/components/AdminTable";

export default function AdminPage() {
  return (
    <main style={{ padding: "32px 8vw", display: "grid", gap: 24 }}>
      <div className="panel">
        <div className="panel-header">
          <span className="panel-title">Admin panel</span>
          <Link className="button secondary" href="/app">
            Back to ship
          </Link>
        </div>
        <p style={{ color: "var(--muted)", marginTop: 0 }}>
          Approve crew, manage roles, and keep the ship secure. Superadmins can
          promote admins and configure access policies.
        </p>
        <AdminTable />
      </div>
    </main>
  );
}
