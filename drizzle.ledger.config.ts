import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',

  schema: './apps/account-service/src/database/schema.ts',

  out: './apps/account-service/drizzle',

  dbCredentials: {
    url: process.env.LEDGER_DATABASE_URL!,
  },
});
