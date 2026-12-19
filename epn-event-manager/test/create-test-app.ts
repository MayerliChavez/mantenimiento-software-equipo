import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import supertest from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/app.setup';

export type TestServer = Parameters<typeof supertest>[0];

/**
 * Levanta la aplicación completa con la misma configuración que main.ts,
 * pero con SQLite en memoria para no tocar db/events.sqlite.
 */
export async function createTestApp(): Promise<INestApplication> {
  process.env.DB_PATH = ':memory:';
  const moduleRef = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();

  const app = moduleRef.createNestApplication();
  configureApp(app);
  await app.init();
  return app;
}
