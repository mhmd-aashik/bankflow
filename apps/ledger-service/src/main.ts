import { NestFactory } from '@nestjs/core';
import { LedgerServiceModule } from './ledger-service.module.js';

async function bootstrap() {
  const app = await NestFactory.create(LedgerServiceModule);

  app.enableShutdownHooks();

  await app.listen(process.env.PORT ?? 3003);
}
await bootstrap();
