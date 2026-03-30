import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "../db.js";
import { requireRole } from "../middleware/auth.js";
import { CreateClassroomSchema, UpdateClassroomSchema } from "../types/index.js";
const teacherOnly = requireRole("TEACHER");
async function verifyOwnership(req, reply) {
    await teacherOnly(req, reply);
    if (reply.sent)
        return null;
    const classroom = await prisma.classroom.findUnique({ where: { id: req.params.id } });
    if (!classroom || classroom.teacherId !== req.user.sub) {
        reply.status(404).send({ error: "Classroom not found" });
        return null;
    }
    return classroom;
}
function formatStudents(enrollments) {
    return enrollments.map((e) => ({
        id: e.student.id,
        name: e.student.name,
        studentId: e.student.studentId ?? e.student.id,
    }));
}
async function upsertAndEnroll(tx, students, classroomId) {
    const tempHash = await bcrypt.hash(crypto.randomBytes(16).toString("hex"), 12);
    const enrolled = [];
    for (const s of students) {
        const user = await tx.user.upsert({
            where: { studentId: s.studentId },
            update: {},
            create: { username: s.studentId, password: tempHash, role: "STUDENT", name: s.name, studentId: s.studentId },
        });
        await tx.enrollment.upsert({
            where: { studentId_classroomId: { studentId: user.id, classroomId } },
            update: {},
            create: { studentId: user.id, classroomId },
        });
        enrolled.push({ id: user.id, name: user.name, studentId: user.studentId ?? user.id });
    }
    return enrolled;
}
export async function classroomRoutes(app) {
    app.get("/api/classrooms", { preHandler: [teacherOnly] }, async (req) => {
        const classrooms = await prisma.classroom.findMany({
            where: { teacherId: req.user.sub },
            include: { _count: { select: { enrollments: true } } },
            orderBy: { createdAt: "desc" },
        });
        return {
            classrooms: classrooms.map((c) => ({
                id: c.id,
                name: c.name,
                studentCount: c._count.enrollments,
                createdAt: c.createdAt.toISOString(),
            })),
        };
    });
    app.get("/api/classrooms/:id", async (req, reply) => {
        const classroom = await verifyOwnership(req, reply);
        if (!classroom)
            return;
        const enrollments = await prisma.enrollment.findMany({
            where: { classroomId: classroom.id },
            include: { student: { select: { id: true, name: true, studentId: true } } },
        });
        return {
            id: classroom.id,
            name: classroom.name,
            students: formatStudents(enrollments),
            createdAt: classroom.createdAt.toISOString(),
        };
    });
    app.post("/api/classrooms", { preHandler: [teacherOnly] }, async (req, reply) => {
        const { name, students } = CreateClassroomSchema.parse(req.body);
        const result = await prisma.$transaction(async (tx) => {
            const classroom = await tx.classroom.create({ data: { name, teacherId: req.user.sub } });
            const enrolled = await upsertAndEnroll(tx, students, classroom.id);
            return { id: classroom.id, name: classroom.name, students: enrolled };
        });
        return reply.status(201).send(result);
    });
    app.patch("/api/classrooms/:id", async (req, reply) => {
        const classroom = await verifyOwnership(req, reply);
        if (!classroom)
            return;
        const { name, addStudents, removeStudentIds } = UpdateClassroomSchema.parse(req.body);
        const result = await prisma.$transaction(async (tx) => {
            if (name)
                await tx.classroom.update({ where: { id: classroom.id }, data: { name } });
            if (removeStudentIds?.length) {
                await tx.enrollment.deleteMany({
                    where: { classroomId: classroom.id, studentId: { in: removeStudentIds } },
                });
            }
            if (addStudents?.length)
                await upsertAndEnroll(tx, addStudents, classroom.id);
            const updated = await tx.classroom.findUniqueOrThrow({ where: { id: classroom.id } });
            const enrollments = await tx.enrollment.findMany({
                where: { classroomId: classroom.id },
                include: { student: { select: { id: true, name: true, studentId: true } } },
            });
            return {
                id: updated.id,
                name: updated.name,
                students: formatStudents(enrollments),
                createdAt: updated.createdAt.toISOString(),
            };
        });
        return result;
    });
    app.delete("/api/classrooms/:id", async (req, reply) => {
        const classroom = await verifyOwnership(req, reply);
        if (!classroom)
            return;
        await prisma.$transaction([
            prisma.attendance.deleteMany({ where: { session: { classroomId: classroom.id } } }),
            prisma.session.deleteMany({ where: { classroomId: classroom.id } }),
            prisma.enrollment.deleteMany({ where: { classroomId: classroom.id } }),
            prisma.classroom.delete({ where: { id: classroom.id } }),
        ]);
        return reply.status(204).send();
    });
}
//# sourceMappingURL=classrooms.js.map