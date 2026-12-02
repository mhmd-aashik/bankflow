import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',

  schema: './apps/transfer-service/src/database/schema.ts',

  out: './apps/transfer-service/drizzle',

  dbCredentials: {
    url: process.env.TRANSFER_DATABASE_URL!,
  },
});
