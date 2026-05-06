import { Body, Controller, Get, Param, Post, Query } from '@nestjs/common';
import { TasksService } from './tasks.service';
import { CreateTaskDto } from './dto/create-task.dto';
import { TaskStatus } from './task.schema';

@Controller('tasks')
export class TasksController {
  constructor(private tasks: TasksService) {}

  @Post()
  async create(@Body() dto: CreateTaskDto) {
    return this.tasks.createTask(dto);
  }

  @Get()
  async list(@Query('status') status?: TaskStatus) {
    const data = await this.tasks.getAllTasks(status);
    return { status: 200, message: 'Tasks retrieved', data };
  }

  @Get(':id')
  async getOne(@Param('id') id: string) {
    const data = await this.tasks.getTaskById(id);
    return { status: 200, message: 'Task retrieved', data };
  }
}