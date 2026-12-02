import { NestFactory } from '@nestjs/core';
import { AccountServiceModule } from './account-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AccountServiceModule);
  await app.listen(process.env.PORT ?? 3002);
}
await bootstrap();
