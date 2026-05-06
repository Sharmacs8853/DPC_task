import { Worker } from 'bullmq';
import { redisConnection } from './redis.connection';
import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import { Redis } from 'ioredis';

dotenv.config();

mongoose.connect(process.env.MONGO_URI as string);

const cache = new Redis({
  host: process.env.REDIS_HOST || 'localhost',
  port: parseInt(process.env.REDIS_PORT || '6379'),
});

const taskSchema = new mongoose.Schema({
  type: String,
  status: String,
  attempts: Number,
  result: Object,
}, { timestamps: true });
const Task = mongoose.model('Task', taskSchema);

const clearCache = async (id: string) => {
  await cache.del(`task:${id}`);
  const keys = await cache.keys('tasks:list:*');
  if (keys.length) await cache.del(...keys);
};

export const taskWorker = new Worker(
  'task-queue',
  async (job) => {
    const { taskId } = job.data;

    console.log(`Processing: ${taskId}`);

    const task = await Task.findByIdAndUpdate(
      taskId,
      { status: 'processing', $inc: { attempts: 1 } },
      { new: true }
    );

    const delay = Math.random() * 3000 + 2000;
    await new Promise(r => setTimeout(r, delay));

    const shouldFail = Math.random() < 0.3;

    if (shouldFail) {
      if ((task?.attempts ?? 0) >= 3) {
        await Task.findByIdAndUpdate(taskId, {
          status: 'failed',
          result: { error: 'Max retries reached' },
        });
        await clearCache(taskId);
      }
      throw new Error('Task failed');
    }

    await Task.findByIdAndUpdate(taskId, {
      status: 'completed',
      result: { message: 'Success' },
    });

    await clearCache(taskId);
    console.log(`Completed: ${taskId}`);

    return { ok: true };
  },
  {
    connection: redisConnection,
  },
);