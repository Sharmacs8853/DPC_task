import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { LoggerModule } from './common/logger/logger.service';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    logger: new LoggerModule(),
  });

  const port = process.env.PORT ?? 3000;
  await app.listen(port);

  process.on('SIGTERM', () => app.close());
  process.on('SIGINT', () => app.close());

  console.log(`Server running on ${port}`);
}

bootstrap();

