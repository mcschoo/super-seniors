export async function healthRoutes(app) {
    app.get("/health", async () => ({
        status: "ok",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
    }));
}
//# sourceMappingURL=health.js.map