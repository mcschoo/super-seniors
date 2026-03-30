import type { FastifyReply, FastifyRequest } from "fastify";
import type { Role } from "@prisma/client";
export interface JwtPayload {
    sub: string;
    role: Role;
}
declare module "fastify" {
    interface FastifyRequest {
        user: JwtPayload;
    }
}
export declare function authenticate(req: FastifyRequest, reply: FastifyReply): Promise<undefined>;
export declare const requireRole: (...roles: Role[]) => (req: FastifyRequest, reply: FastifyReply) => Promise<undefined>;
export declare function signToken(payload: JwtPayload): string;
//# sourceMappingURL=auth.d.ts.map