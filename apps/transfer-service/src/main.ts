import { NestFactory } from '@nestjs/core';
import { TransferServiceModule } from './transfer-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(TransferServiceModule);
  await app.listen(process.env.PORT ?? 3001);
}
await bootstrap();
