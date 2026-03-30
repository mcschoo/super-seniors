import { z } from "zod";
export declare const RoleEnum: z.ZodEnum<["STUDENT", "TEACHER"]>;
export declare const RegisterSchema: z.ZodEffects<z.ZodObject<{
    username: z.ZodString;
    password: z.ZodString;
    role: z.ZodEnum<["STUDENT", "TEACHER"]>;
    name: z.ZodString;
    studentId: z.ZodOptional<z.ZodString>;
}, "strip", z.ZodTypeAny, {
    username: string;
    password: string;
    role: "STUDENT" | "TEACHER";
    name: string;
    studentId?: string | undefined;
}, {
    username: string;
    password: string;
    role: "STUDENT" | "TEACHER";
    name: string;
    studentId?: string | undefined;
}>, {
    username: string;
    password: string;
    role: "STUDENT" | "TEACHER";
    name: string;
    studentId?: string | undefined;
}, {
    username: string;
    password: string;
    role: "STUDENT" | "TEACHER";
    name: string;
    studentId?: string | undefined;
}>;
export declare const LoginSchema: z.ZodObject<{
    username: z.ZodString;
    password: z.ZodString;
}, "strip", z.ZodTypeAny, {
    username: string;
    password: string;
}, {
    username: string;
    password: string;
}>;
export declare const CreateClassroomSchema: z.ZodObject<{
    name: z.ZodString;
    students: z.ZodDefault<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        studentId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        studentId: string;
    }, {
        name: string;
        studentId: string;
    }>, "many">>;
}, "strip", z.ZodTypeAny, {
    name: string;
    students: {
        name: string;
        studentId: string;
    }[];
}, {
    name: string;
    students?: {
        name: string;
        studentId: string;
    }[] | undefined;
}>;
export declare const UpdateClassroomSchema: z.ZodObject<{
    name: z.ZodOptional<z.ZodString>;
    addStudents: z.ZodOptional<z.ZodArray<z.ZodObject<{
        name: z.ZodString;
        studentId: z.ZodString;
    }, "strip", z.ZodTypeAny, {
        name: string;
        studentId: string;
    }, {
        name: string;
        studentId: string;
    }>, "many">>;
    removeStudentIds: z.ZodOptional<z.ZodArray<z.ZodString, "many">>;
}, "strip", z.ZodTypeAny, {
    name?: string | undefined;
    addStudents?: {
        name: string;
        studentId: string;
    }[] | undefined;
    removeStudentIds?: string[] | undefined;
}, {
    name?: string | undefined;
    addStudents?: {
        name: string;
        studentId: string;
    }[] | undefined;
    removeStudentIds?: string[] | undefined;
}>;
export declare const CreateSessionSchema: z.ZodObject<{
    classroomId: z.ZodString;
    startTime: z.ZodString;
}, "strip", z.ZodTypeAny, {
    classroomId: string;
    startTime: string;
}, {
    classroomId: string;
    startTime: string;
}>;
export declare const BubbleCodeSchema: z.ZodObject<{
    sequence: z.ZodEffects<z.ZodArray<z.ZodNumber, "many">, number[], number[]>;
}, "strip", z.ZodTypeAny, {
    sequence: number[];
}, {
    sequence: number[];
}>;
export declare const AttendanceStatusSchema: z.ZodObject<{
    status: z.ZodEnum<["attending", "not-attending"]>;
}, "strip", z.ZodTypeAny, {
    status: "attending" | "not-attending";
}, {
    status: "attending" | "not-attending";
}>;
export declare const BulkAttendanceSchema: z.ZodObject<{
    updates: z.ZodArray<z.ZodObject<{
        studentId: z.ZodString;
        status: z.ZodEnum<["attending", "not-attending"]>;
    }, "strip", z.ZodTypeAny, {
        status: "attending" | "not-attending";
        studentId: string;
    }, {
        status: "attending" | "not-attending";
        studentId: string;
    }>, "many">;
}, "strip", z.ZodTypeAny, {
    updates: {
        status: "attending" | "not-attending";
        studentId: string;
    }[];
}, {
    updates: {
        status: "attending" | "not-attending";
        studentId: string;
    }[];
}>;
//# sourceMappingURL=index.d.ts.map