import { Injectable, LoggerService } from '@nestjs/common';
import * as winston from 'winston';

@Injectable()
export class LoggerModule implements LoggerService {
  private logger: winston.Logger;

  constructor() {
    const fmt = winston.format.combine(
      winston.format.timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
      winston.format.errors({ stack: true }),
      winston.format.printf(({ level, message, timestamp, stack }) => {
        const stack_info = stack ? `\n${stack}` : '';
        return `[${timestamp}] [${level.toUpperCase()}] ${message}${stack_info}`;
      }),
    );

    this.logger = winston.createLogger({
      level: process.env.LOG_LEVEL || 'info',
      format: fmt,
      transports: [
        new winston.transports.Console({
          format: winston.format.combine(winston.format.colorize(), fmt),
        }),
        new winston.transports.File({
          filename: 'logs/error.log',
          level: 'error',
          format: fmt,
        }),
        new winston.transports.File({
          filename: 'logs/combined.log',
          format: fmt,
        }),
      ],
    });
  }

  log(msg: string, ctx?: string) {
    this.logger.info(msg, { context: ctx });
  }

  error(msg: string, trace?: string) {
    this.logger.error(msg, { trace });
  }

  warn(msg: string) {
    this.logger.warn(msg);
  }

  debug(msg: string) {
    this.logger.debug(msg);
  }

  verbose(msg: string) {
    this.logger.verbose(msg);
  }
}
