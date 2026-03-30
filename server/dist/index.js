import Fastify from "fastify";
import cors from "@fastify/cors";
import rateLimit from "@fastify/rate-limit";
import { env } from "./env.js";
import { prisma } from "./db.js";
import { redis } from "./redis.js";
import { setupSocketIO } from "./ws.js";
import { errorHandler } from "./middleware/error-handler.js";
import { healthRoutes } from "./routes/health.js";
import { authRoutes } from "./routes/auth.js";
import { classroomRoutes } from "./routes/classrooms.js";
import { sessionRoutes } from "./routes/sessions.js";
const app = Fastify({ logger: true });
await app.register(cors, { origin: env.FRONTEND_URL, credentials: true });
await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
app.setErrorHandler(errorHandler);
await app.register(healthRoutes);
await app.register(async (scope) => {
    scope.addHook("onRoute", (opts) => {
        opts.config = { ...opts.config, rateLimit: { max: 10, timeWindow: "1 minute" } };
    });
    await scope.register(authRoutes);
});
await app.register(classroomRoutes);
await app.register(sessionRoutes);
const start = async () => {
    try {
        await prisma.$connect();
        app.log.info("Database connected");
        await redis.ping();
        app.log.info("Redis connected");
        setupSocketIO(app.server);
        await app.listen({ port: env.PORT, host: "0.0.0.0" });
        app.log.info(`Server listening on port ${env.PORT}`);
    }
    catch (err) {
        app.log.error(err);
        process.exit(1);
    }
};
const shutdown = async () => {
    app.log.info("Shutting down...");
    await app.close();
    await prisma.$disconnect();
    redis.disconnect();
    process.exit(0);
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
start();
//# sourceMappingURL=index.js.map