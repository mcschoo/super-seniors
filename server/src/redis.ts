import Redis from "ioredis";
import { env } from "./env.js";

export const redis = new Redis.default(env.REDIS_URL, {
  maxRetriesPerRequest: null,
  enableReadyCheck: true,
});

export const redisSub = redis.duplicate();

redis.on("error", (err: Error) => console.error("[redis]", err.message));
redisSub.on("error", (err: Error) => console.error("[redis-sub]", err.message));
