import { Injectable } from '@nestjs/common';
import { Redis } from 'ioredis';

@Injectable()
export class CacheService {
  private client: Redis;

  constructor() {
    this.client = new Redis({
      host: process.env.REDIS_HOST || 'localhost',
      port: parseInt(process.env.REDIS_PORT || '6379'),
    });
  }

  async get<T>(key: string): Promise<T | null> {
    try {
      const val = await this.client.get(key);
      return val ? JSON.parse(val) : null;
    } catch (err) {
      console.error(`Redis get failed for ${key}:`, err);
      return null;
    }
  }

  async set<T>(key: string, value: T, ttl = 60): Promise<void> {
    try {
      await this.client.setex(key, ttl, JSON.stringify(value));
    } catch (err) {
      console.error(`Redis set failed for ${key}:`, err);
    }
  }

  async del(key: string): Promise<void> {
    try {
      await this.client.del(key);
    } catch (err) {
      console.error(`Redis del failed:`, err);
    }
  }

  async invalidatePattern(pattern: string): Promise<void> {
    try {
      const keys = await this.client.keys(pattern);
      if (keys.length > 0) await this.client.del(...keys);
    } catch (err) {
      console.error(`Pattern invalidation failed:`, err);
    }
  }

  getCacheKey(prefix: string, id?: string): string {
    return id ? `${prefix}:${id}` : prefix;
  }
}
