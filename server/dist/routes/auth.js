import bcrypt from "bcryptjs";
import { prisma } from "../db.js";
import { RegisterSchema, LoginSchema } from "../types/index.js";
import { authenticate, signToken } from "../middleware/auth.js";
function userResponse(user) {
    const { id, username, role, name, studentId } = user;
    return { id, username, role, name, ...(studentId && { studentId }) };
}
export async function authRoutes(app) {
    app.post("/api/auth/register", async (req, reply) => {
        const data = RegisterSchema.parse(req.body);
        const hash = await bcrypt.hash(data.password, 12);
        const user = await prisma.user.create({
            data: {
                username: data.username,
                password: hash,
                role: data.role,
                name: data.name,
                studentId: data.studentId,
            },
        });
        const token = signToken({ sub: user.id, role: user.role });
        return reply.status(201).send({ user: userResponse(user), token });
    });
    app.post("/api/auth/login", async (req, reply) => {
        const { username, password } = LoginSchema.parse(req.body);
        const user = await prisma.user.findUnique({ where: { username } });
        if (!user || !(await bcrypt.compare(password, user.password))) {
            return reply.status(401).send({ error: "Invalid credentials" });
        }
        const token = signToken({ sub: user.id, role: user.role });
        return { user: userResponse(user), token };
    });
    app.get("/api/auth/me", { preHandler: [authenticate] }, async (req) => {
        const user = await prisma.user.findUniqueOrThrow({ where: { id: req.user.sub } });
        return userResponse(user);
    });
}
//# sourceMappingURL=auth.js.map