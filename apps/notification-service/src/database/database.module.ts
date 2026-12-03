import { Module, Inject, Injectable, OnModuleDestroy } from '@nestjs/common';

import { ConfigService } from '@nestjs/config';

import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from './schema.js';

export const DATABASE = Symbol('DATABASE');
export const DATABASE_POOL = Symbol('DATABASE_POOL');

@Injectable()
class DatabaseLifecycle implements OnModuleDestroy {
  constructor(
    @Inject(DATABASE_POOL)
    private readonly pool: Pool,
  ) {}

  async onModuleDestroy() {
    await this.pool.end();
  }
}

@Module({
  providers: [
    {
      provide: DATABASE_POOL,

      inject: [ConfigService],

      useFactory: (config: ConfigService) => {
        return new Pool({
          connectionString: config.getOrThrow<string>('NOTIFICATION_DATABASE_URL'),

          max: 10,
        });
      },
    },

    {
      provide: DATABASE,

      inject: [DATABASE_POOL],

      useFactory: (pool: Pool) => {
        return drizzle(pool, { schema });
      },
    },

    DatabaseLifecycle,
  ],

  exports: [DATABASE, DATABASE_POOL],
})
export class DatabaseModule {}
