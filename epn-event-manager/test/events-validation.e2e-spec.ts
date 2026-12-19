import { INestApplication } from '@nestjs/common';
import supertest from 'supertest';
import { createTestApp, TestServer } from './create-test-app';

const libro = {
  source: 'crud-libros',
  entity: 'libro',
  action: 'CREATE',
  title: 'Libro creado',
  description: 'Se creó "Cien años de soledad"',
  payload: { id: 1, titulo: 'Cien años de soledad' },
};

describe('Event validation (e2e)', () => {
  let app: INestApplication;
  let server: TestServer;

  beforeEach(async () => {
    app = await createTestApp();
    server = app.getHttpServer() as TestServer;
  });

  afterEach(async () => {
    await app.close();
  });

  const post = (body: object) => supertest(server).post('/events').send(body);

  it('accepts a valid event and normalizes the action', async () => {
    await post({ ...libro, action: ' create ' }).expect(201, { ok: true });
    const response = await supertest(server).get('/events').expect(200);
    expect(response.body).toMatchObject([
      { action: 'CREATE', source: 'crud-libros', _table: 'create_events' },
    ]);
  });

  it.each([
    ['missing fields', {}],
    ['unknown property', { ...libro, extra: true }],
    ['unsupported action', { ...libro, action: 'DROP' }],
    ['blank title', { ...libro, title: '   ' }],
    ['non-object payload', { ...libro, payload: 'texto' }],
    ['payload over 10 KB', { ...libro, payload: { x: 'a'.repeat(11000) } }],
    ['query_term on a CREATE', { ...libro, query_term: 'soledad' }],
  ])('rejects %s with 400', async (_case, body) => {
    await post(body).expect(400);
  });

  it('stores query_term on QUERY events', async () => {
    await post({ ...libro, action: 'QUERY', query_term: 'soledad' }).expect(
      201,
    );
    const response = await supertest(server).get('/events').expect(200);
    expect(response.body).toMatchObject([
      { _table: 'query_events', query_term: 'soledad' },
    ]);
  });

  it('filters by source and entity across all tables', async () => {
    await post(libro).expect(201);
    await post({ ...libro, action: 'DELETE' }).expect(201);
    await post({ ...libro, source: 'otro', entity: 'autor' }).expect(201);

    const bySource = await supertest(server)
      .get('/events/source/crud-libros')
      .expect(200);
    expect(bySource.body).toHaveLength(2);

    const byEntity = await supertest(server)
      .get('/events/entity/autor')
      .expect(200);
    expect(byEntity.body).toMatchObject([{ source: 'otro', entity: 'autor' }]);
  });

  it('rejects route params longer than the allowed length', async () => {
    await supertest(server)
      .get(`/events/entity/${'x'.repeat(101)}`)
      .expect(400);
    await supertest(server)
      .get(`/events/source/${'x'.repeat(151)}`)
      .expect(400);
  });
});
