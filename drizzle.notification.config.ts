import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',

  schema: './apps/notification-service/src/database/schema.ts',

  out: './apps/notification-service/drizzle',

  dbCredentials: {
    url: process.env.NOTIFICATION_DATABASE_URL!,
  },
});
