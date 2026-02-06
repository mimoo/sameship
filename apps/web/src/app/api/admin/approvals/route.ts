import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const PATCH = async (request: Request) => {
  const session = await getServerSession(authOptions);

  if (
    !session ||
    (session.user.role !== "ADMIN" && session.user.role !== "SUPERADMIN")
  ) {
    return Response.json({ error: "forbidden" }, { status: 403 });
  }

  const { userId, status, role } = await request.json();

  if (!(userId && status)) {
    return Response.json({ error: "missing_fields" }, { status: 400 });
  }

  const updated = await prisma.user.update({
    where: { id: userId },
    data: {
      status,
      ...(role ? { role } : {}),
    },
  });

  return Response.json({ user: updated });
};
