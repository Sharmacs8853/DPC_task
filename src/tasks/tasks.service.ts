import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Task, TaskDocument, TaskStatus } from './task.schema';
import { Model } from 'mongoose';
import { CreateTaskDto } from './dto/create-task.dto';
import { QueueService } from '../queue/queue.service';
import { CacheService } from '../cache/cache.service';

@Injectable()
export class TasksService {
  private TTL = 60;
  private PREFIX = 'task';
  private LIST_PREFIX = 'tasks:list';

  constructor(
    @InjectModel(Task.name) private taskModel: Model<TaskDocument>,
    private queue: QueueService,
    private cache: CacheService,
  ) {}

  async createTask(dto: CreateTaskDto) {
    if (dto.idempotencyKey) {
      const existing = await this.taskModel.findOne({
        idempotencyKey: dto.idempotencyKey,
      });

      if (existing) {
        return {
          status: 200,
          message: 'Task already exists',
          data: { id: existing._id },
        };
      }
    }

    const task = await this.taskModel.create({
      type: dto.type,
      status: TaskStatus.PENDING,
      attempts: 0,
      result: null,
      idempotencyKey: dto.idempotencyKey,
    });

    await this.queue.addTaskJob({
      taskId: task._id?.toString(),
    });

    await this.cache.invalidatePattern(`${this.LIST_PREFIX}:*`);

    return {
      status: 201,
      message: 'Task created',
      data: { id: task._id },
    };
  }

  async getTaskById(id: string) {
    const key = this.cache.getCacheKey(this.PREFIX, id);
    
    let task = await this.cache.get<any>(key);
    if (task) return task;

    task = await this.taskModel.findById(id);
    if (!task) throw new NotFoundException(`Task ${id} not found`);

    await this.cache.set(key, task, this.TTL);
    return task;
  }

  async getAllTasks(status?: TaskStatus) {
    const key = this.cache.getCacheKey(this.LIST_PREFIX, status || 'all');

    let tasks = await this.cache.get<any[]>(key);
    if (tasks) return tasks;

    const query = status ? { status } : {};
    tasks = await this.taskModel.find(query).sort({ createdAt: -1 });

    await this.cache.set(key, tasks, this.TTL);
    return tasks;
  }

  async invalidateCache(id: string) {
    const key = this.cache.getCacheKey(this.PREFIX, id);
    await this.cache.del(key);
    await this.cache.invalidatePattern(`${this.LIST_PREFIX}:*`);
  }
}