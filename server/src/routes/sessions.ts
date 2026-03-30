import type { FastifyInstance } from "fastify";
import crypto from "node:crypto";
import jwt from "jsonwebtoken";
import QRCode from "qrcode";
import { format, getISOWeek, getISOWeekYear, subDays } from "date-fns";
import { prisma } from "../db.js";
import { redis } from "../redis.js";
import { env } from "../env.js";
import { requireRole, authenticate } from "../middleware/auth.js";
import { CreateSessionSchema, BubbleCodeSchema, AttendanceStatusSchema, BulkAttendanceSchema } from "../types/index.js";
import { getIO } from "../ws.js";

const teacherOnly = requireRole("TEACHER");
const BEACON_TTL = 14400; // 4 hours
const QR_TTL = 14400;
const CODE_TTL = 600; // 10 minutes
const MAX_ATTEMPTS = 3;
const ATTEMPTS_TTL = 3600; // 1 hour
const ANALYTICS_TTL = 300; // 5 minutes

function generateBubbleCode(): number[] {
  const pool = [0, 1, 2, 3, 4, 5, 6, 7, 8];
  const code: number[] = [];
  for (let i = 0; i < 3; i++) {
    const idx = crypto.randomInt(pool.length);
    code.push(pool.splice(idx, 1)[0]);
  }
  return code;
}

interface QrJwtPayload { sessionId: string; classroomId: string; type: "qr" }

type SessionLite = { id: string; startTime: Date };
type AttendanceLite = { studentId: string; sessionId: string; status: "ATTENDING" | "NOT_ATTENDING"; checkedInAt: Date | null; sessionStart: Date };

function signQrToken(sessionId: string, classroomId: string): string {
  return jwt.sign({ sessionId, classroomId, type: "qr" } satisfies QrJwtPayload, env.JWT_SECRET, { expiresIn: "4h" });
}

async function verifyTeacherSession(sessionId: string, teacherId: string) {
  const session = await prisma.session.findUnique({
    where: { id: sessionId },
    include: { classroom: true },
  });
  if (!session || session.classroom.teacherId !== teacherId) return null;
  return session;
}

async function verifyEnrolledStudent(classroomId: string, studentId: string) {
  return prisma.enrollment.findUnique({
    where: { studentId_classroomId: { studentId, classroomId } },
    include: { student: { select: { id: true, name: true, studentId: true } } },
  });
}

async function verifyTeacherClassroom(classroomId: string, teacherId: string) {
  const classroom = await prisma.classroom.findUnique({ where: { id: classroomId }, select: { id: true, teacherId: true } });
  if (!classroom || classroom.teacherId !== teacherId) return null;
  return classroom;
}

function round1(n: number) { return Math.round(n * 10) / 10; }

function median(nums: number[]) {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

function summarizeRates(
  sessions: SessionLite[],
  rows: AttendanceLite[],
  studentIds: string[],
) {
  const bySession = new Map<string, AttendanceLite[]>();
  for (const r of rows) {
    const arr = bySession.get(r.sessionId) ?? [];
    arr.push(r);
    bySession.set(r.sessionId, arr);
  }

  const totalRows = rows.length;
  const totalAttending = rows.filter((r) => r.status === "ATTENDING").length;
  const attendanceRate = totalRows ? round1((totalAttending / totalRows) * 100) : 0;

  const latest = sessions[sessions.length - 1];
  const prev = sessions[sessions.length - 2];
  const rateForSession = (s?: SessionLite) => {
    if (!s) return 0;
    const sessionRows = bySession.get(s.id) ?? [];
    return sessionRows.length ? (sessionRows.filter((r) => r.status === "ATTENDING").length / sessionRows.length) * 100 : 0;
  };
  const attendanceRateChange = round1(rateForSession(latest) - rateForSession(prev));

  const latestRows = latest ? (bySession.get(latest.id) ?? []) : [];
  const lateArrivals = latestRows.filter((r) => r.status === "ATTENDING" && !!r.checkedInAt && r.checkedInAt > latest.startTime).length;

  const avgStudentsPerSession = sessions.length
    ? round1(sessions.reduce((sum, s) => sum + (bySession.get(s.id) ?? []).filter((r) => r.status === "ATTENDING").length, 0) / sessions.length)
    : 0;

  const velocity = latestRows
    .filter((r) => r.status === "ATTENDING" && !!r.checkedInAt)
    .map((r) => Math.max(0, Math.floor((r.checkedInAt!.getTime() - latest.startTime.getTime()) / 1000)));
  const checkInVelocityMedian = round1(median(velocity));

  const perStudent = new Map<string, { attended: number; total: number }>();
  const rowsBySessionStudent = new Map<string, AttendanceLite>();
  for (const r of rows) rowsBySessionStudent.set(`${r.sessionId}:${r.studentId}`, r);
  for (const sid of studentIds) perStudent.set(sid, { attended: 0, total: sessions.length });
  for (const s of sessions) {
    for (const sid of studentIds) {
      const rec = rowsBySessionStudent.get(`${s.id}:${sid}`);
      if (rec?.status === "ATTENDING") perStudent.get(sid)!.attended += 1;
    }
  }
  const atRiskCount = [...perStudent.values()].filter((v) => v.total > 0 && (v.attended / v.total) * 100 < 75).length;

  const consecutiveAbsences = studentIds.reduce((count, sid) => {
    let streak = 0;
    for (let i = sessions.length - 1; i >= 0; i--) {
      const rec = rowsBySessionStudent.get(`${sessions[i].id}:${sid}`);
      if (rec?.status === "ATTENDING") break;
      streak += 1;
    }
    return count + (streak >= 2 ? 1 : 0);
  }, 0);

  return {
    attendanceRate,
    attendanceRateChange,
    totalStudents: studentIds.length,
    lateArrivals,
    avgStudentsPerSession,
    atRiskCount,
    consecutiveAbsences,
    checkInVelocityMedian,
  };
}

export async function sessionRoutes(app: FastifyInstance) {
  // Classroom analytics summary cards
  app.get<{ Params: { classroomId: string } }>(
    "/api/classrooms/:classroomId/analytics/summary",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      if (!(await verifyTeacherClassroom(req.params.classroomId, req.user.sub))) return reply.status(404).send({ error: "Classroom not found" });
      const cacheKey = `analytics:summary:${req.params.classroomId}`;
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);

      const [sessions, enrollments, attendance] = await Promise.all([
        prisma.session.findMany({ where: { classroomId: req.params.classroomId }, orderBy: { startTime: "asc" }, select: { id: true, startTime: true } }),
        prisma.enrollment.findMany({ where: { classroomId: req.params.classroomId }, select: { studentId: true } }),
        prisma.attendance.findMany({
          where: { session: { classroomId: req.params.classroomId } },
          include: { session: { select: { startTime: true } } },
        }),
      ]);

      const payload = summarizeRates(
        sessions,
        attendance.map((a) => ({ studentId: a.studentId, sessionId: a.sessionId, status: a.status, checkedInAt: a.checkedInAt, sessionStart: a.session.startTime })),
        enrollments.map((e) => e.studentId),
      );

      await redis.set(cacheKey, JSON.stringify(payload), "EX", ANALYTICS_TTL);
      return payload;
    },
  );

  // Classroom analytics trends/charts
  app.get<{ Params: { classroomId: string }; Querystring: { range?: "7d" | "30d" | "all" } }>(
    "/api/classrooms/:classroomId/analytics/trends",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      if (!(await verifyTeacherClassroom(req.params.classroomId, req.user.sub))) return reply.status(404).send({ error: "Classroom not found" });
      const range = req.query.range ?? "30d";
      const cacheKey = `analytics:trends:${req.params.classroomId}:${range}`;
      const cached = await redis.get(cacheKey);
      if (cached) return JSON.parse(cached);

      const since = range === "7d" ? subDays(new Date(), 7) : range === "30d" ? subDays(new Date(), 30) : undefined;
      const sessions = await prisma.session.findMany({
        where: { classroomId: req.params.classroomId, ...(since ? { startTime: { gte: since } } : {}) },
        orderBy: { startTime: "asc" },
        select: { id: true, startTime: true },
      });
      const attendance = await prisma.attendance.findMany({ where: { sessionId: { in: sessions.map((s) => s.id) } } });
      const bySession = new Map<string, typeof attendance>();
      for (const a of attendance) {
        const arr = bySession.get(a.sessionId) ?? [];
        arr.push(a);
        bySession.set(a.sessionId, arr);
      }

      const byDay = new Map<string, number[]>();
      const byWeek = new Map<string, { attended: number; total: number }>();
      for (const s of sessions) {
        const rows = bySession.get(s.id) ?? [];
        const rate = rows.length ? round1((rows.filter((r) => r.status === "ATTENDING").length / rows.length) * 100) : 0;
        const day = format(s.startTime, "MMM d");
        const dayRates = byDay.get(day) ?? [];
        dayRates.push(rate);
        byDay.set(day, dayRates);

        const weekKey = `${getISOWeekYear(s.startTime)}-W${getISOWeek(s.startTime)}`;
        const week = byWeek.get(weekKey) ?? { attended: 0, total: 0 };
        week.attended += rows.filter((r) => r.status === "ATTENDING").length;
        week.total += rows.length;
        byWeek.set(weekKey, week);
      }

      const attendanceTrend = [...byDay.entries()].map(([date, rates]) => ({ date, rate: round1(rates.reduce((a, b) => a + b, 0) / rates.length) }));
      const sessionComparison = [...byWeek.entries()].map(([session, v]) => ({ session, attended: v.attended, total: v.total }));
      const payload = { attendanceTrend, sessionComparison };
      await redis.set(cacheKey, JSON.stringify(payload), "EX", ANALYTICS_TTL);
      return payload;
    },
  );

  // Classroom analytics students panel data
  app.get<{ Params: { classroomId: string }; Querystring: { filter: "late" | "total" | "atRisk" | "consecutive" } }>(
    "/api/classrooms/:classroomId/analytics/students",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      if (!(await verifyTeacherClassroom(req.params.classroomId, req.user.sub))) return reply.status(404).send({ error: "Classroom not found" });
      const filter = req.query.filter;
      if (!["late", "total", "atRisk", "consecutive"].includes(filter)) return reply.status(400).send({ error: "Invalid filter" });

      const [sessions, enrollments, rows] = await Promise.all([
        prisma.session.findMany({ where: { classroomId: req.params.classroomId }, orderBy: { startTime: "asc" }, select: { id: true, startTime: true } }),
        prisma.enrollment.findMany({
          where: { classroomId: req.params.classroomId },
          include: { student: { select: { id: true, name: true, studentId: true } } },
        }),
        prisma.attendance.findMany({
          where: { session: { classroomId: req.params.classroomId } },
          include: { session: { select: { id: true, startTime: true } } },
        }),
      ]);

      const bySessionStudent = new Map(rows.map((r) => [`${r.sessionId}:${r.studentId}`, r]));
      const latest = sessions[sessions.length - 1];
      const students = enrollments.map((e) => {
        const total = sessions.length || 1;
        const attended = sessions.reduce((sum, s) => {
          const rec = bySessionStudent.get(`${s.id}:${e.studentId}`);
          return sum + (rec?.status === "ATTENDING" ? 1 : 0);
        }, 0);
        const cumulativeRate = round1((attended / total) * 100);
        const latestRec = latest ? bySessionStudent.get(`${latest.id}:${e.studentId}`) : undefined;
        const lateMin = latestRec?.checkedInAt ? Math.max(0, Math.round((latestRec.checkedInAt.getTime() - latest.startTime.getTime()) / 60000)) : 0;
        let streak = 0;
        for (let i = sessions.length - 1; i >= 0; i--) {
          const rec = bySessionStudent.get(`${sessions[i].id}:${e.studentId}`);
          if (rec?.status === "ATTENDING") break;
          streak++;
        }
        const lastSeenSession = [...sessions].reverse().find((s) => (bySessionStudent.get(`${s.id}:${e.studentId}`)?.status === "ATTENDING"));
        return {
          id: e.student.id,
          name: e.student.name,
          studentId: e.student.studentId ?? "",
          cumulativeRate,
          isLate: !!latestRec?.checkedInAt && latestRec.checkedInAt > latest.startTime,
          lateMin,
          streak,
          lastSeen: lastSeenSession ? format(lastSeenSession.startTime, "MMM d") : "Never",
        };
      });

      const filtered = students
        .filter((s) => filter === "total" || (filter === "late" && s.isLate) || (filter === "atRisk" && s.cumulativeRate < 75) || (filter === "consecutive" && s.streak >= 2))
        .map((s) => ({
          id: s.id,
          name: s.name,
          studentId: s.studentId,
          meta: filter === "late" ? `+${s.lateMin} min` : filter === "consecutive" ? `${s.streak} in a row` : `${s.cumulativeRate}%`,
          badge: filter === "atRisk" ? `${round1(75 - s.cumulativeRate)}% below threshold` : filter === "consecutive" ? `Last seen ${s.lastSeen}` : filter === "late" ? `${s.lateMin} min late` : s.cumulativeRate >= 85 ? "Excellent" : s.cumulativeRate < 75 ? "At-Risk" : "Good",
          cumulativeRate: s.cumulativeRate,
        }));

      return { students: filtered };
    },
  );

  // Create a new session
  app.post("/api/sessions", { preHandler: [teacherOnly] }, async (req, reply) => {
    const { classroomId, startTime } = CreateSessionSchema.parse(req.body);
    const classroom = await prisma.classroom.findUnique({ where: { id: classroomId } });
    if (!classroom || classroom.teacherId !== req.user.sub) {
      return reply.status(404).send({ error: "Classroom not found" });
    }
    const session = await prisma.session.create({
      data: { classroomId, startTime: new Date(startTime) },
    });
    return reply.status(201).send({ sessionId: session.id });
  });

  // Start beacon broadcasting
  app.post<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/beacon/start",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });

      const bleBeaconId = crypto.randomUUID();
      await prisma.session.update({ where: { id: session.id }, data: { bleBeaconId, isLive: true } });

      const beaconData = JSON.stringify({
        classroomId: session.classroomId,
        classroomName: session.classroom.name,
        bleBeaconId,
        teacherId: req.user.sub,
        startedAt: new Date().toISOString(),
      });
      await redis.set(`beacon:${session.id}`, beaconData, "EX", BEACON_TTL);
      await redis.publish("beacon:started", JSON.stringify({ sessionId: session.id, classroomName: session.classroom.name }));
      try { getIO().to(`session:${session.id}`).emit("beacon:status", { sessionId: session.id, isLive: true, classroomName: session.classroom.name }); } catch {}

      return { bleBeaconId, isLive: true };
    },
  );

  // Stop beacon broadcasting
  app.post<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/beacon/stop",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });

      await prisma.session.update({ where: { id: session.id }, data: { isLive: false } });
      await redis.del(`beacon:${session.id}`, `qr:${session.id}`);
      await redis.publish("beacon:stopped", JSON.stringify({ sessionId: session.id }));
      try {
        getIO().to(`session:${session.id}`).emit("beacon:status", { sessionId: session.id, isLive: false });
        getIO().to(`session:${session.id}`).emit("session:ended", { sessionId: session.id });
      } catch {}

      return { isLive: false };
    },
  );

  // Discover live beacons (student)
  app.get("/api/beacons/discover", { preHandler: [authenticate] }, async (req) => {
    const enrollments = await prisma.enrollment.findMany({
      where: { studentId: req.user.sub },
      select: { classroomId: true },
    });
    const enrolledIds = new Set(enrollments.map((e) => e.classroomId));

    const beacons: Array<{ sessionId: string; classroomName: string; bleBeaconId: string }> = [];
    let cursor = "0";
    do {
      const [next, keys] = await redis.scan(cursor, "MATCH", "beacon:*", "COUNT", 100);
      cursor = next;
      for (const key of keys) {
        const raw = await redis.get(key);
        if (!raw) continue;
        const data = JSON.parse(raw);
        if (enrolledIds.has(data.classroomId)) {
          beacons.push({
            sessionId: key.replace("beacon:", ""),
            classroomName: data.classroomName,
            bleBeaconId: data.bleBeaconId,
          });
        }
      }
    } while (cursor !== "0");

    return { beacons };
  });

  // Student connects to a session (BLE)
  app.post<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/connect",
    { preHandler: [authenticate] },
    async (req, reply) => {
      const session = await prisma.session.findUnique({ where: { id: req.params.sessionId } });
      if (!session || !session.isLive) {
        return reply.status(404).send({ error: "Session not found or not live" });
      }

      const enrolled = await prisma.enrollment.findUnique({
        where: { studentId_classroomId: { studentId: req.user.sub, classroomId: session.classroomId } },
      });
      if (!enrolled) {
        return reply.status(403).send({ error: "Not enrolled in this classroom" });
      }

      await prisma.attendance.upsert({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.user.sub } },
        update: {},
        create: { sessionId: session.id, studentId: req.user.sub, method: "BLE_AUTO" },
      });

      try {
        const user = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { name: true, studentId: true } });
        getIO().to(`session:${session.id}:teachers`).emit("student:connected", { studentId: req.user.sub, name: user?.name });
        getIO().to(`session:${session.id}`).emit("attendance:update", {
          id: req.user.sub,
          name: user?.name,
          studentId: user?.studentId,
          status: "not-attending",
          timestamp: undefined,
          method: "BLE_AUTO",
        });
      } catch {}

      return { connected: true, sessionId: session.id };
    },
  );

  // Session attendance snapshot for initial load / reconnect
  app.get<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/attendance",
    { preHandler: [authenticate] },
    async (req, reply) => {
      const session = await prisma.session.findUnique({
        where: { id: req.params.sessionId },
        include: { classroom: { select: { teacherId: true } } },
      });
      if (!session) return reply.status(404).send({ error: "Session not found" });

      const isTeacher = req.user.role === "TEACHER" && session.classroom.teacherId === req.user.sub;
      if (!isTeacher) {
        const enrolled = await prisma.enrollment.findUnique({
          where: { studentId_classroomId: { studentId: req.user.sub, classroomId: session.classroomId } },
        });
        if (!enrolled) return reply.status(403).send({ error: "Not authorized for this session" });
      }

      if (isTeacher) {
        const [enrollments, rows] = await Promise.all([
          prisma.enrollment.findMany({
            where: { classroomId: session.classroomId },
            include: { student: { select: { id: true, name: true, studentId: true } } },
          }),
          prisma.attendance.findMany({ where: { sessionId: session.id } }),
        ]);
        const byStudent = new Map(rows.map((r) => [r.studentId, r]));
        return {
          students: enrollments.map((e) => {
            const a = byStudent.get(e.studentId);
            return {
              id: e.student.id,
              name: e.student.name,
              studentId: e.student.studentId ?? "",
              status: a?.status === "ATTENDING" ? "attending" : "not-attending",
              timestamp: a?.checkedInAt?.toISOString(),
              method: a?.method ?? undefined,
            };
          }),
        };
      }

      const row = await prisma.attendance.findUnique({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.user.sub } },
      });
      const me = await prisma.user.findUnique({
        where: { id: req.user.sub },
        select: { id: true, name: true, studentId: true },
      });

      return {
        students: !me ? [] : [{
          id: me.id,
          name: me.name,
          studentId: me.studentId ?? "",
          status: row?.status === "ATTENDING" ? "attending" : "not-attending",
          timestamp: row?.checkedInAt?.toISOString(),
          method: row?.method ?? undefined,
        }],
      };
    },
  );

  // Teacher manually overrides a single student's attendance status
  app.patch<{ Params: { sessionId: string; studentId: string } }>(
    "/api/sessions/:sessionId/attendance/:studentId",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const { status } = AttendanceStatusSchema.parse(req.body);
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });

      const enrollment = await verifyEnrolledStudent(session.classroomId, req.params.studentId);
      if (!enrollment) return reply.status(404).send({ error: "Student not found in this classroom" });

      const mapped = status === "attending" ? "ATTENDING" : "NOT_ATTENDING";
      const existing = await prisma.attendance.findUnique({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.params.studentId } },
      });
      const timestamp = new Date().toISOString();
      if (existing?.status === mapped) {
        return { studentId: req.params.studentId, status, timestamp, markedByTeacher: true };
      }

      if (existing) {
        const count = await prisma.attendance.updateMany({
          where: { id: existing.id, updatedAt: existing.updatedAt },
          data: {
            status: mapped,
            method: "MANUAL",
            markedByTeacher: true,
            checkedInAt: status === "attending" ? new Date() : null,
          },
        });
        if (!count.count) return reply.status(409).send({ error: "Attendance changed by another request. Please retry." });
      } else {
        await prisma.attendance.create({
          data: {
            sessionId: session.id,
            studentId: req.params.studentId,
            status: mapped,
            method: "MANUAL",
            markedByTeacher: true,
            checkedInAt: status === "attending" ? new Date() : null,
          },
        });
      }

      try {
        getIO().to(`session:${session.id}`).emit("attendance:update", {
          id: enrollment.student.id,
          name: enrollment.student.name,
          studentId: enrollment.student.studentId,
          status,
          timestamp,
          method: "MANUAL",
          markedByTeacher: true,
        });
      } catch {}

      return { studentId: req.params.studentId, status, timestamp, markedByTeacher: true };
    },
  );

  // Teacher bulk attendance override
  app.patch<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/attendance",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const { updates } = BulkAttendanceSchema.parse(req.body);
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });

      const enrolled = await prisma.enrollment.findMany({
        where: { classroomId: session.classroomId },
        include: { student: { select: { id: true, name: true, studentId: true } } },
      });
      const map = new Map(enrolled.map((e) => [e.studentId, e.student]));
      const invalid = updates.find((u) => !map.has(u.studentId));
      if (invalid) return reply.status(404).send({ error: `Student not found in classroom: ${invalid.studentId}` });

      const now = new Date();
      const changed = await prisma.$transaction(async (tx) => {
        const out: Array<{ id: string; name: string; studentId: string | null; status: "attending" | "not-attending"; timestamp?: string; method: "MANUAL"; markedByTeacher: true }> = [];
        for (const u of updates) {
          const mapped = u.status === "attending" ? "ATTENDING" : "NOT_ATTENDING";
          const current = await tx.attendance.findUnique({
            where: { sessionId_studentId: { sessionId: session.id, studentId: u.studentId } },
          });
          if (current?.status === mapped) continue;
          await tx.attendance.upsert({
            where: { sessionId_studentId: { sessionId: session.id, studentId: u.studentId } },
            update: { status: mapped, method: "MANUAL", markedByTeacher: true, checkedInAt: u.status === "attending" ? now : null },
            create: { sessionId: session.id, studentId: u.studentId, status: mapped, method: "MANUAL", markedByTeacher: true, checkedInAt: u.status === "attending" ? now : null },
          });
          const s = map.get(u.studentId)!;
          out.push({ id: s.id, name: s.name, studentId: s.studentId, status: u.status, timestamp: now.toISOString(), method: "MANUAL", markedByTeacher: true });
        }
        return out;
      });

      try {
        for (const payload of changed) getIO().to(`session:${session.id}`).emit("attendance:update", payload);
        if (changed.length) getIO().to(`session:${session.id}`).emit("attendance:bulk-update", { updates: changed });
      } catch {}

      return { updates: changed };
    },
  );

  // --- QR Code endpoints ---

  // Generate QR code PNG image for a live session (teacher only)
  app.get<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/qr",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });
      if (!session.isLive) return reply.status(400).send({ error: "Session is not live" });

      const cached = await redis.getBuffer(`qr:${session.id}`);
      if (cached) {
        reply.header("Content-Type", "image/png").header("Cache-Control", "private, max-age=300");
        return reply.send(cached);
      }

      const token = signQrToken(session.id, session.classroomId);
      const url = `${env.FRONTEND_URL}/join/${token}`;
      const pngBuffer = await QRCode.toBuffer(url, { width: 480, margin: 2 });

      await redis.set(`qr:${session.id}`, Buffer.from(pngBuffer), "EX", QR_TTL);

      reply.header("Content-Type", "image/png").header("Cache-Control", "private, max-age=300");
      return reply.send(pngBuffer);
    },
  );

  // Return the QR deep-link URL as JSON (teacher only)
  app.get<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/qr-url",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });
      if (!session.isLive) return reply.status(400).send({ error: "Session is not live" });

      const token = signQrToken(session.id, session.classroomId);
      const url = `${env.FRONTEND_URL}/join/${token}`;
      const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000).toISOString();

      return { url, expiresAt };
    },
  );

  // Student joins a session via QR token
  app.post<{ Params: { token: string } }>(
    "/api/join/:token",
    { preHandler: [authenticate] },
    async (req, reply) => {
      let payload: QrJwtPayload;
      try {
        payload = jwt.verify(req.params.token, env.JWT_SECRET) as QrJwtPayload;
        if (payload.type !== "qr") throw new Error("invalid token type");
      } catch {
        return reply.status(401).send({ error: "Invalid or expired QR token" });
      }

      const session = await prisma.session.findUnique({
        where: { id: payload.sessionId },
        include: { classroom: { select: { name: true } } },
      });
      if (!session || !session.isLive) {
        return reply.status(404).send({ error: "Session is no longer live" });
      }

      const enrolled = await prisma.enrollment.findUnique({
        where: { studentId_classroomId: { studentId: req.user.sub, classroomId: payload.classroomId } },
      });
      if (!enrolled) {
        return reply.status(403).send({ error: "Not enrolled in this classroom" });
      }

      await prisma.attendance.upsert({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.user.sub } },
        update: { method: "QR_CODE" },
        create: { sessionId: session.id, studentId: req.user.sub, method: "QR_CODE" },
      });

      try {
        const user = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { name: true, studentId: true } });
        getIO().to(`session:${session.id}:teachers`).emit("student:connected", { studentId: req.user.sub, name: user?.name, method: "QR_CODE" });
        getIO().to(`session:${session.id}`).emit("attendance:update", {
          id: req.user.sub,
          name: user?.name,
          studentId: user?.studentId,
          status: "not-attending",
          timestamp: undefined,
          method: "QR_CODE",
        });
      } catch {}

      return { connected: true, sessionId: session.id, classroomName: session.classroom.name };
    },
  );

  // --- Bubble Code endpoints ---

  // Teacher generates a new bubble code
  app.post<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/code/generate",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });
      if (!session.isLive) return reply.status(400).send({ error: "Session is not live" });

      const codeSequence = generateBubbleCode();
      const expiresAt = new Date(Date.now() + CODE_TTL * 1000);

      await prisma.session.update({
        where: { id: session.id },
        data: { codeSequence, codeExpiresAt: expiresAt },
      });

      await redis.set(
        `code:${session.id}`,
        JSON.stringify({ sequence: codeSequence, expiresAt: expiresAt.toISOString() }),
        "EX",
        CODE_TTL,
      );

      try { getIO().to(`session:${session.id}:teachers`).emit("code:regenerated", { codeSequence, expiresAt: expiresAt.toISOString() }); } catch {}

      return { codeSequence, expiresAt: expiresAt.toISOString() };
    },
  );

  // Teacher retrieves the current bubble code
  app.get<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/code",
    { preHandler: [teacherOnly] },
    async (req, reply) => {
      const session = await verifyTeacherSession(req.params.sessionId, req.user.sub);
      if (!session) return reply.status(404).send({ error: "Session not found" });

      const cached = await redis.get(`code:${session.id}`);
      if (cached) {
        const { sequence, expiresAt } = JSON.parse(cached);
        return { codeSequence: sequence, expiresAt };
      }

      if (!session.codeSequence.length || !session.codeExpiresAt) {
        return reply.status(404).send({ error: "No code generated yet" });
      }

      if (session.codeExpiresAt < new Date()) {
        return reply.status(410).send({ error: "Code has expired. Generate a new one." });
      }

      return { codeSequence: session.codeSequence, expiresAt: session.codeExpiresAt.toISOString() };
    },
  );

  // Student verifies a bubble code
  app.post<{ Params: { sessionId: string } }>(
    "/api/sessions/:sessionId/code/verify",
    { preHandler: [authenticate] },
    async (req, reply) => {
      const { sequence } = BubbleCodeSchema.parse(req.body);

      const session = await prisma.session.findUnique({ where: { id: req.params.sessionId } });
      if (!session || !session.isLive) {
        return reply.status(404).send({ error: "Session not found or not live" });
      }

      const enrolled = await prisma.enrollment.findUnique({
        where: { studentId_classroomId: { studentId: req.user.sub, classroomId: session.classroomId } },
      });
      if (!enrolled) return reply.status(403).send({ error: "Not enrolled in this classroom" });

      const attemptKey = `attempts:${session.id}:${req.user.sub}`;
      const attempts = await redis.incr(attemptKey);
      if (attempts === 1) await redis.expire(attemptKey, ATTEMPTS_TTL);
      if (attempts > MAX_ATTEMPTS) {
        return reply.status(429).send({ error: "Too many attempts. Please wait for a new code." });
      }

      let correctSeq: number[];
      let expiresAt: Date;
      const cached = await redis.get(`code:${session.id}`);
      if (cached) {
        const parsed = JSON.parse(cached);
        correctSeq = parsed.sequence;
        expiresAt = new Date(parsed.expiresAt);
      } else if (session.codeSequence.length && session.codeExpiresAt) {
        correctSeq = session.codeSequence;
        expiresAt = session.codeExpiresAt;
      } else {
        return reply.status(404).send({ error: "No code has been generated yet" });
      }

      if (expiresAt < new Date()) {
        return reply.status(410).send({ error: "Code has expired. Ask your instructor for a new code." });
      }

      const correct = sequence.length === correctSeq.length && sequence.every((v, i) => v === correctSeq[i]);

      if (!correct) {
        return { correct: false, attemptsRemaining: MAX_ATTEMPTS - attempts };
      }

      await prisma.attendance.upsert({
        where: { sessionId_studentId: { sessionId: session.id, studentId: req.user.sub } },
        update: { status: "ATTENDING", method: "BUBBLE_CODE", checkedInAt: new Date() },
        create: { sessionId: session.id, studentId: req.user.sub, status: "ATTENDING", method: "BUBBLE_CODE", checkedInAt: new Date() },
      });

      try {
        const user = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { name: true, studentId: true } });
        getIO().to(`session:${session.id}`).emit("attendance:update", {
          id: req.user.sub,
          name: user?.name,
          studentId: user?.studentId,
          status: "attending",
          timestamp: new Date().toISOString(),
          method: "BUBBLE_CODE",
        });
      } catch {}

      return { correct: true, message: "Attendance recorded" };
    },
  );
}
