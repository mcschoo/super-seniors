import jwt from "jsonwebtoken";
import { env } from "../env.js";
export async function authenticate(req, reply) {
    const header = req.headers.authorization;
    if (!header?.startsWith("Bearer ")) {
        return reply.status(401).send({ error: "Unauthorized" });
    }
    try {
        const decoded = jwt.verify(header.slice(7), env.JWT_SECRET);
        req.user = decoded;
    }
    catch {
        return reply.status(401).send({ error: "Unauthorized" });
    }
}
export const requireRole = (...roles) => async (req, reply) => {
    await authenticate(req, reply);
    if (reply.sent)
        return;
    if (!roles.includes(req.user.role)) {
        return reply.status(403).send({ error: "Forbidden" });
    }
};
export function signToken(payload) {
    return jwt.sign(payload, env.JWT_SECRET, { expiresIn: "24h" });
}
//# sourceMappingURL=auth.js.map