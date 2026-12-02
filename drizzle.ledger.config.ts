import 'dotenv/config';
import { defineConfig } from 'drizzle-kit';

export default defineConfig({
  dialect: 'postgresql',

  schema: './apps/ledger-service/src/database/schema.ts',

  out: './apps/ledger-service/drizzle',

  dbCredentials: {
    url: process.env.LEDGER_DATABASE_URL!,
  },
});
