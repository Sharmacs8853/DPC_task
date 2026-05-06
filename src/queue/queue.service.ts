import { Injectable } from '@nestjs/common';
import { Queue } from 'bullmq';
import { redisConnection } from './redis.connection';

@Injectable()
export class QueueService {
  private queue: Queue;

  constructor() {
    this.queue = new Queue('task-queue', { connection: redisConnection });
  }

  async addTaskJob(data: any) {
    await this.queue.add('process-task', data, {
      attempts: 3,
      backoff: { type: 'fixed', delay: 2000 },
    });
  }
}
