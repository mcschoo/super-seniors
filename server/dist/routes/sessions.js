import crypto from "node:crypto";
import { prisma } from "../db.js";
import { redis } from "../redis.js";
import { requireRole, authenticate } from "../middleware/auth.js";
import { CreateSessionSchema } from "../types/index.js";
import { getIO } from "../ws.js";
const teacherOnly = requireRole("TEACHER");
const BEACON_TTL = 14400; // 4 hours
export async function sessionRoutes(app) {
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
    app.post("/api/sessions/:sessionId/beacon/start", { preHandler: [teacherOnly] }, async (req, reply) => {
        const session = await prisma.session.findUnique({
            where: { id: req.params.sessionId },
            include: { classroom: true },
        });
        if (!session || session.classroom.teacherId !== req.user.sub) {
            return reply.status(404).send({ error: "Session not found" });
        }
        const bleBeaconId = crypto.randomUUID();
        await prisma.session.update({
            where: { id: session.id },
            data: { bleBeaconId, isLive: true },
        });
        const beaconData = JSON.stringify({
            classroomId: session.classroomId,
            classroomName: session.classroom.name,
            bleBeaconId,
            teacherId: req.user.sub,
            startedAt: new Date().toISOString(),
        });
        await redis.set(`beacon:${session.id}`, beaconData, "EX", BEACON_TTL);
        await redis.publish("beacon:started", JSON.stringify({ sessionId: session.id, classroomName: session.classroom.name }));
        try {
            getIO().emit("beacon:status", { sessionId: session.id, isLive: true, classroomName: session.classroom.name });
        }
        catch { }
        return { bleBeaconId, isLive: true };
    });
    // Stop beacon broadcasting
    app.post("/api/sessions/:sessionId/beacon/stop", { preHandler: [teacherOnly] }, async (req, reply) => {
        const session = await prisma.session.findUnique({
            where: { id: req.params.sessionId },
            include: { classroom: true },
        });
        if (!session || session.classroom.teacherId !== req.user.sub) {
            return reply.status(404).send({ error: "Session not found" });
        }
        await prisma.session.update({ where: { id: session.id }, data: { isLive: false } });
        await redis.del(`beacon:${session.id}`);
        await redis.publish("beacon:stopped", JSON.stringify({ sessionId: session.id }));
        try {
            getIO().emit("beacon:status", { sessionId: session.id, isLive: false });
        }
        catch { }
        return { isLive: false };
    });
    // Discover live beacons (student)
    app.get("/api/beacons/discover", { preHandler: [authenticate] }, async (req) => {
        const enrollments = await prisma.enrollment.findMany({
            where: { studentId: req.user.sub },
            select: { classroomId: true },
        });
        const enrolledIds = new Set(enrollments.map((e) => e.classroomId));
        const beacons = [];
        let cursor = "0";
        do {
            const [next, keys] = await redis.scan(cursor, "MATCH", "beacon:*", "COUNT", 100);
            cursor = next;
            for (const key of keys) {
                const raw = await redis.get(key);
                if (!raw)
                    continue;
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
    // Student connects to a session
    app.post("/api/sessions/:sessionId/connect", { preHandler: [authenticate] }, async (req, reply) => {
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
            const user = await prisma.user.findUnique({ where: { id: req.user.sub }, select: { name: true } });
            getIO().to(`session:${session.id}`).emit("student:connected", { studentId: req.user.sub, name: user?.name });
        }
        catch { }
        return { connected: true, sessionId: session.id };
    });
}
//# sourceMappingURL=sessions.js.map