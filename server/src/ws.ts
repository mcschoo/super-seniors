import { Server as HttpServer } from "node:http";
import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import jwt from "jsonwebtoken";
import { prisma } from "./db.js";
import { redis, redisSub } from "./redis.js";
import { env } from "./env.js";
import type { Role } from "@prisma/client";

let io: Server;
type SocketUser = { id: string; role: Role };

async function canJoinSession(user: SocketUser, sessionId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    select: { classroomId: true, classroom: { select: { teacherId: true } } },
  });
  if (!session) return false;
  if (user.role === "TEACHER") return session.classroom.teacherId === user.id;
  const enrolled = await prisma.enrollment.findUnique({
    where: { studentId_classroomId: { studentId: user.id, classroomId: session.classroomId } },
  });
  return !!enrolled;
}

export function setupSocketIO(httpServer: HttpServer): Server {
  io = new Server(httpServer, {
    cors: { origin: env.FRONTEND_URL, credentials: true },
    path: "/ws",
  });

  io.adapter(createAdapter(redis, redisSub));

  io.use((socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (!token || typeof token !== "string") return next(new Error("Unauthorized"));
      const payload = jwt.verify(token, env.JWT_SECRET) as { sub: string; role: Role };
      socket.data.user = { id: payload.sub, role: payload.role } satisfies SocketUser;
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    socket.on("session:join", async ({ sessionId }: { sessionId: string }) => {
      if (!sessionId || !socket.data.user) return;
      if (!(await canJoinSession(socket.data.user as SocketUser, sessionId))) return;
      await socket.join(`session:${sessionId}`);
      if ((socket.data.user as SocketUser).role === "TEACHER") await socket.join(`session:${sessionId}:teachers`);
    });

    socket.on("session:leave", async ({ sessionId }: { sessionId: string }) => {
      if (!sessionId) return;
      await socket.leave(`session:${sessionId}`);
      await socket.leave(`session:${sessionId}:teachers`);
    });

    socket.on("disconnect", () => {});
  });

  return io;
}

export function getIO(): Server {
  if (!io) throw new Error("Socket.IO not initialized — call setupSocketIO first");
  return io;
}
