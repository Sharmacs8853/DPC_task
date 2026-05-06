// queue/test.queue.ts
import { Queue } from 'bullmq';
import { redisConnection } from './redis.connection';

const queue = new Queue('task-queue', {
  connection: redisConnection,
});

async function testQueue() {
  await queue.add('process-task', {
    name: 'Test Job',
  }, {
    attempts: 3,
  });

  console.log('✅ Job added');
}

testQueue();