import { Module } from '@nestjs/common';
import { LoggerModule } from './logger/logger.service';

@Module({
  providers: [LoggerModule],
  exports: [LoggerModule],
})
export class CommonModule {}
