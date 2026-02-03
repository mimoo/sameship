const demoUsers = [
  {
    id: "1",
    name: "Aya",
    email: "aya@crew.com",
    role: "MEMBER",
    status: "APPROVED"
  },
  {
    id: "2",
    name: "Kiran",
    email: "kiran@crew.com",
    role: "ADMIN",
    status: "APPROVED"
  },
  {
    id: "3",
    name: "Mira",
    email: "mira@crew.com",
    role: "MEMBER",
    status: "PENDING"
  }
];

export default function AdminTable() {
  return (
    <table className="admin-table">
      <thead>
        <tr>
          <th>Name</th>
          <th>Email</th>
          <th>Role</th>
          <th>Status</th>
          <th>Action</th>
        </tr>
      </thead>
      <tbody>
        {demoUsers.map((user) => (
          <tr key={user.id}>
            <td>{user.name}</td>
            <td>{user.email}</td>
            <td>{user.role}</td>
            <td>{user.status}</td>
            <td>
              {user.status === "PENDING" ? (
                <button className="button secondary">Approve</button>
              ) : (
                <button className="button ghost">Revoke</button>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
