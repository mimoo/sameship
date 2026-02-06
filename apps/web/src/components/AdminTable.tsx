"use client";

import { useCallback, useEffect, useState } from "react";

interface User {
  id: string;
  name: string | null;
  email: string | null;
  role: string;
  status: string;
}

export default function AdminTable() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);

  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/users");
      if (!res.ok) {
        throw new Error(
          res.status === 403 ? "Access denied" : "Failed to load users"
        );
      }
      const data = await res.json();
      setUsers(data.users ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchUsers();
  }, [fetchUsers]);

  const updateStatus = async (userId: string, status: string) => {
    setActionLoading(userId);
    try {
      const res = await fetch("/api/admin/approvals", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, status }),
      });
      if (!res.ok) {
        throw new Error("Failed to update");
      }
      const data = await res.json();
      setUsers((prev) =>
        prev.map((user) => (user.id === data.user.id ? data.user : user))
      );
    } catch {
      // Refetch on error to stay in sync
      void fetchUsers();
    } finally {
      setActionLoading(null);
    }
  };

  if (loading) {
    return (
      <div className="grid gap-3 py-4">
        {[1, 2, 3].map((i) => (
          <div
            className="h-12 animate-pulse rounded-lg bg-[#0e1628]/60"
            key={i}
          />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 px-4 py-3 text-[#ff6b6b] text-sm">
        {error}
        <button
          className="ml-3 rounded-md border border-[#ff6b6b]/30 px-2 py-1 text-xs transition-colors hover:bg-[#ff6b6b]/20"
          onClick={() => void fetchUsers()}
        >
          Retry
        </button>
      </div>
    );
  }

  if (users.length === 0) {
    return (
      <p className="py-4 text-center text-[#b5c0e6] text-sm">
        No crew members found.
      </p>
    );
  }

  const statusBadge = (s: string) => {
    const base =
      "inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[0.65rem] font-medium";
    switch (s) {
      case "APPROVED":
        return (
          <span
            className={`${base} border border-[#00ffcc]/30 bg-[#00ffcc]/10 text-[#00ffcc]`}
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#00ffcc]" />
            Approved
          </span>
        );
      case "PENDING":
        return (
          <span
            className={`${base} border border-[#fb923c]/30 bg-[#fb923c]/10 text-[#fb923c]`}
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#fb923c]" />
            Pending
          </span>
        );
      case "REJECTED":
        return (
          <span
            className={`${base} border border-[#ff6b6b]/30 bg-[#ff6b6b]/10 text-[#ff6b6b]`}
          >
            <span className="inline-block h-1.5 w-1.5 rounded-full bg-[#ff6b6b]" />
            Rejected
          </span>
        );
      default:
        return (
          <span className={`${base} border border-[#b5c0e6]/20 text-[#b5c0e6]`}>
            {s}
          </span>
        );
    }
  };

  return (
    <div className="overflow-x-auto">
      <table className="admin-table w-full text-sm">
        <thead>
          <tr className="border-[#00d9ff]/10 border-b">
            <th className="px-3 py-3 text-left font-medium text-[#b5c0e6] text-xs uppercase tracking-wider">
              Name
            </th>
            <th className="px-3 py-3 text-left font-medium text-[#b5c0e6] text-xs uppercase tracking-wider">
              Email
            </th>
            <th className="px-3 py-3 text-left font-medium text-[#b5c0e6] text-xs uppercase tracking-wider">
              Role
            </th>
            <th className="px-3 py-3 text-left font-medium text-[#b5c0e6] text-xs uppercase tracking-wider">
              Status
            </th>
            <th className="px-3 py-3 text-right font-medium text-[#b5c0e6] text-xs uppercase tracking-wider">
              Action
            </th>
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr
              className="border-[#00d9ff]/5 border-b transition-colors hover:bg-[#0e1628]/40"
              key={user.id}
            >
              <td className="px-3 py-3 font-medium text-[#f6f8ff]">
                {user.name ?? "---"}
              </td>
              <td className="px-3 py-3 text-[#b5c0e6]">
                {user.email ?? "---"}
              </td>
              <td className="px-3 py-3">
                <span className="rounded-md border border-[#a855f7]/25 bg-[#a855f7]/10 px-2 py-0.5 font-medium text-[#a855f7] text-[0.65rem]">
                  {user.role}
                </span>
              </td>
              <td className="px-3 py-3">{statusBadge(user.status)}</td>
              <td className="px-3 py-3 text-right">
                {user.status === "PENDING" || user.status === "REJECTED" ? (
                  <button
                    className="rounded-lg border border-[#00ffcc]/30 bg-[#00ffcc]/10 px-3 py-1.5 font-medium text-[#00ffcc] text-xs transition-colors hover:bg-[#00ffcc]/20 disabled:opacity-40"
                    disabled={actionLoading === user.id}
                    onClick={() => void updateStatus(user.id, "APPROVED")}
                  >
                    {actionLoading === user.id ? "..." : "Approve"}
                  </button>
                ) : (
                  <button
                    className="rounded-lg border border-[#ff6b6b]/25 bg-transparent px-3 py-1.5 font-medium text-[#ff6b6b]/80 text-xs transition-colors hover:bg-[#ff6b6b]/10 disabled:opacity-40"
                    disabled={actionLoading === user.id}
                    onClick={() => void updateStatus(user.id, "REJECTED")}
                  >
                    {actionLoading === user.id ? "..." : "Revoke"}
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
