import { z } from "zod";
export const RoleEnum = z.enum(["STUDENT", "TEACHER"]);
export const RegisterSchema = z.object({
    username: z.string().min(3).max(30).regex(/^[a-zA-Z0-9_]+$/),
    password: z.string().min(8).max(128),
    role: RoleEnum,
    name: z.string().min(1).max(100),
    studentId: z.string().min(1).max(50).optional(),
}).refine((d) => d.role !== "STUDENT" || d.studentId, { message: "studentId is required for students", path: ["studentId"] });
export const LoginSchema = z.object({
    username: z.string().min(1),
    password: z.string().min(1),
});
export const CreateClassroomSchema = z.object({
    name: z.string().min(1).max(100),
    students: z.array(z.object({
        name: z.string().min(1).max(100),
        studentId: z.string().min(1).max(50),
    })).default([]),
});
export const UpdateClassroomSchema = z.object({
    name: z.string().min(1).max(100).optional(),
    addStudents: z.array(z.object({
        name: z.string().min(1).max(100),
        studentId: z.string().min(1).max(50),
    })).optional(),
    removeStudentIds: z.array(z.string()).optional(),
});
export const CreateSessionSchema = z.object({
    classroomId: z.string().min(1),
    startTime: z.string().datetime(),
});
export const BubbleCodeSchema = z.object({
    sequence: z.array(z.number().int().min(0).max(8)).length(3)
        .refine((arr) => new Set(arr).size === 3, "All indices must be unique"),
});
export const AttendanceStatusSchema = z.object({
    status: z.enum(["attending", "not-attending"]),
});
export const BulkAttendanceSchema = z.object({
    updates: z.array(z.object({
        studentId: z.string().min(1),
        status: z.enum(["attending", "not-attending"]),
    })),
});
//# sourceMappingURL=index.js.map