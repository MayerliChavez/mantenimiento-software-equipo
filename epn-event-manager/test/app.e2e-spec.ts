import { INestApplication } from '@nestjs/common';
import supertest from 'supertest';
import { DataSource } from 'typeorm';
import { createTestApp, TestServer } from './create-test-app';

describe('App (e2e)', () => {
  let app: INestApplication;
  let server: TestServer;
  let previousCorsOrigin: string | undefined;

  beforeEach(async () => {
    // Las pruebas no dependen del CORS_ORIGIN que tenga el entorno.
    previousCorsOrigin = process.env.CORS_ORIGIN;
    delete process.env.CORS_ORIGIN;
    app = await createTestApp();
    server = app.getHttpServer() as TestServer;
  });

  afterEach(async () => {
    if (previousCorsOrigin === undefined) {
      delete process.env.CORS_ORIGIN;
    } else {
      process.env.CORS_ORIGIN = previousCorsOrigin;
    }
    await app.close();
  });

  it('/ (GET)', () => {
    return supertest(server).get('/').expect(200).expect('Hello World!');
  });

  it('/health reports the database as up', async () => {
    const response = await supertest(server).get('/health').expect(200);
    expect(response.body).toEqual({
      status: 'ok',
      database: 'up',
      timestamp: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T.*Z$/) as string,
    });
  });

  it('/health returns 503 when the database is not reachable', async () => {
    await app.get(DataSource).destroy();
    const response = await supertest(server).get('/health').expect(503);
    expect(response.body).toMatchObject({ status: 'error', database: 'down' });
  });

  it('does not enable CORS by default', async () => {
    const response = await supertest(server)
      .get('/health')
      .set('Origin', 'http://localhost:5173')
      .expect(200);
    expect(response.headers).not.toHaveProperty('access-control-allow-origin');
  });

  it('allows only the origins listed in CORS_ORIGIN', async () => {
    process.env.CORS_ORIGIN = 'http://localhost:5173, http://localhost:4200';
    const corsApp = await createTestApp();
    try {
      const corsServer = corsApp.getHttpServer() as TestServer;
      await supertest(corsServer)
        .options('/events')
        .set('Origin', 'http://localhost:5173')
        .set('Access-Control-Request-Method', 'POST')
        .expect(204)
        .expect('Access-Control-Allow-Origin', 'http://localhost:5173');

      const denied = await supertest(corsServer)
        .get('/health')
        .set('Origin', 'http://otro-origen.com');
      expect(denied.headers).not.toHaveProperty('access-control-allow-origin');
    } finally {
      await corsApp.close();
    }
  });
});
