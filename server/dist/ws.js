import { Server } from "socket.io";
import { createAdapter } from "@socket.io/redis-adapter";
import { redis, redisSub } from "./redis.js";
import { env } from "./env.js";
let io;
export function setupSocketIO(httpServer) {
    io = new Server(httpServer, {
        cors: { origin: env.FRONTEND_URL, credentials: true },
        path: "/ws",
    });
    io.adapter(createAdapter(redis, redisSub));
    io.on("connection", (socket) => {
        console.log(`[ws] connected: ${socket.id}`);
        socket.on("disconnect", () => console.log(`[ws] disconnected: ${socket.id}`));
    });
    return io;
}
export function getIO() {
    if (!io)
        throw new Error("Socket.IO not initialized — call setupSocketIO first");
    return io;
}
//# sourceMappingURL=ws.js.map