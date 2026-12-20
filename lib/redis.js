import { Redis } from "@upstash/redis";
import { getRedisConfig } from "./config.js";

let redisInstance;

export function getRedis() {
  if (!redisInstance) {
    const { url, token } = getRedisConfig();
    redisInstance = new Redis({ url, token });
  }
  return redisInstance;
}
