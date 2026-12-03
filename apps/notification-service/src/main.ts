import { NestFactory } from '@nestjs/core';
import { NotificationServiceModule } from './notification-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(NotificationServiceModule);

  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3004);
}
await bootstrap();
