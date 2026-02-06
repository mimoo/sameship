import Link from "next/link";
import AdminTable from "@/components/AdminTable";

export default function AdminPage() {
  return (
    <main className="min-h-screen px-[8vw] py-8">
      <div className="mx-auto max-w-5xl">
        <div className="panel">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <h1 className="font-[family-name:var(--font-display)] text-[#f6f8ff] text-sm uppercase tracking-wider">
                Admin Panel
              </h1>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#a855f7]/30 bg-[#a855f7]/10 px-2.5 py-1 font-medium text-[#a855f7] text-[0.6rem]">
                Crew Management
              </span>
            </div>
            <div className="flex gap-2">
              <Link
                className="rounded-lg border border-[#00d9ff]/20 bg-[#0e1628]/80 px-3 py-2 font-medium text-[#b5c0e6] text-xs transition-colors hover:bg-[#0e1628]"
                href="/app"
              >
                Back to ship
              </Link>
            </div>
          </div>
          <p className="mb-5 text-[#b5c0e6] text-sm leading-relaxed">
            Approve crew, manage roles, and keep the ship secure. Superadmins
            can promote admins and configure access policies.
          </p>
          <AdminTable />
        </div>
      </div>
    </main>
  );
}
