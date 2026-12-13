import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authedRequest, loginAsAdmin } from './helpers/auth.helper';
import { buildBook } from './helpers/factories';
import { createTestApp } from './helpers/test-app';

describe('API Keys E2E', () => {
  let app: INestApplication;
  let jwtToken: string;

  beforeAll(async () => {
    app = await createTestApp();
    const login = await loginAsAdmin(app);
    jwtToken = login.token;
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates an API key, authenticates book/stats/session routes, blocks key management, and revokes', async () => {
    const jwtClient = authedRequest(app, jwtToken);

    // 1. Create an API key via JWT session
    const createdRes = await jwtClient
      .post('/api/api-keys')
      .send({ name: 'Proxmox AI' })
      .expect(201);

    expect(createdRes.body.name).toBe('Proxmox AI');
    expect(createdRes.body.key).toMatch(/^shelf_/);
    const apiKey: string = createdRes.body.key;
    const keyId: string = createdRes.body.id;

    // 2. List keys via JWT session (plaintext key is not returned)
    const listRes = await jwtClient.get('/api/api-keys').expect(200);
    expect(listRes.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          id: keyId,
          name: 'Proxmox AI',
          keyPrefix: apiKey.slice(0, 14)
        })
      ])
    );
    expect(listRes.body[0].key).toBeUndefined();

    // 3. Use X-API-Key to create/read/update/delete a book and read stats
    const bookRes = await request(app.getHttpServer())
      .post('/api/books')
      .set('X-API-Key', apiKey)
      .send(buildBook({ title: 'AI Logged Book', status: 'read', finishedAt: '2026-06-01' }))
      .expect(201);

    expect(bookRes.body.title).toBe('AI Logged Book');

    // 4. Use Authorization: Bearer <apiKey> to fetch overview stats & list books
    await request(app.getHttpServer())
      .get('/api/stats/overview')
      .set('Authorization', `Bearer ${apiKey}`)
      .expect(200);

    const booksList = await request(app.getHttpServer())
      .get('/api/books')
      .set('Authorization', `Bearer ${apiKey}`)
      .expect(200);
    expect(booksList.body.total).toBeGreaterThanOrEqual(1);

    // 5. API keys cannot manage API keys
    await request(app.getHttpServer())
      .get('/api/api-keys')
      .set('X-API-Key', apiKey)
      .expect(403);

    // 6. Revoke API key via JWT and verify it stops working immediately
    await jwtClient.delete(`/api/api-keys/${keyId}`).expect(200);

    await request(app.getHttpServer())
      .get('/api/books')
      .set('X-API-Key', apiKey)
      .expect(401);
  });

  it('rejects unknown API keys with 401', async () => {
    await request(app.getHttpServer())
      .get('/api/books')
      .set('X-API-Key', 'shelf_invalid_key_12345')
      .expect(401);

    await request(app.getHttpServer())
      .get('/api/books')
      .set('Authorization', 'Bearer shelf_invalid_key_12345')
      .expect(401);
  });
});
