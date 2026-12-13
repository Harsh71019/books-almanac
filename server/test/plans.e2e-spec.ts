import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { authedRequest, loginAsAdmin } from './helpers/auth.helper';
import { buildBook } from './helpers/factories';
import { createTestApp } from './helpers/test-app';

describe('Year Plans E2E', () => {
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

  it('sets a year plan, adds recommended and shelf books, updates progress, and syncs to books', async () => {
    const jwtClient = authedRequest(app, jwtToken);

    // Mint an AI API key to verify AI can push recommendations to the year plan
    const keyRes = await jwtClient.post('/api/api-keys').send({ name: 'Planner AI' }).expect(201);
    const apiKey = keyRes.body.key as string;

    // 1. Set target & theme for 2026
    const putRes = await jwtClient
      .put('/api/plans/2026')
      .send({ targetBooks: 12, theme: 'Systems & Classics' })
      .expect(200);
    expect(putRes.body.year).toBe(2026);
    expect(putRes.body.targetBooks).toBe(12);
    expect(putRes.body.theme).toBe('Systems & Classics');

    // 2. AI adds a recommended book via X-API-Key
    const recRes = await request(app.getHttpServer())
      .post('/api/plans/2026/items')
      .set('X-API-Key', apiKey)
      .send({
        title: 'Designing Data-Intensive Applications',
        authors: ['Martin Kleppmann'],
        pageCount: 600,
        bucket: 'recommended',
        recommendedBy: 'AI',
        note: 'Core distributed systems foundation'
      })
      .expect(201);

    expect(recRes.body.items).toHaveLength(1);
    const recItem = recRes.body.items[0];
    expect(recItem.bucket).toBe('recommended');
    expect(recItem.bookId).toBeNull();

    // 3. Create a shelf book and add it as Must Read
    const shelfBookRes = await jwtClient
      .post('/api/books')
      .send(buildBook({ title: 'Dune', pageCount: 500, status: 'want_to_read' }))
      .expect(201);
    const duneId = shelfBookRes.body.id as string;

    const addShelfRes = await jwtClient
      .post('/api/plans/2026/items')
      .send({ bookId: duneId, bucket: 'must_read' })
      .expect(201);
    expect(addShelfRes.body.items).toHaveLength(2);
    const dunePlanItem = addShelfRes.body.items.find((i: any) => i.bookId === duneId);

    // 4. Update progress on the recommended book -> promotes to reading & creates a Book
    const progressRes = await jwtClient
      .patch(`/api/plans/2026/items/${recItem.id}`)
      .send({ currentPage: 150, bucket: 'must_read' })
      .expect(200);

    const updatedRec = progressRes.body.items.find((i: any) => i.id === recItem.id);
    expect(updatedRec.status).toBe('reading');
    expect(updatedRec.currentPage).toBe(150);
    expect(updatedRec.pct).toBe(25);
    expect(updatedRec.bucket).toBe('must_read');
    expect(updatedRec.bookId).toBeTruthy();

    // 5. Mark Dune as finished -> syncs status='read' back to the Book document
    const finishRes = await jwtClient
      .patch(`/api/plans/2026/items/${dunePlanItem.id}`)
      .send({ status: 'read', rating: 5 })
      .expect(200);
    expect(finishRes.body.summary.completedCount).toBe(1);

    const syncedDune = await jwtClient.get(`/api/books/${duneId}`).expect(200);
    expect(syncedDune.body.status).toBe('read');
    expect(syncedDune.body.rating).toBe(5);
    expect(syncedDune.body.currentPage).toBe(500);

    // 6. Remove an item from the plan
    const delRes = await jwtClient
      .delete(`/api/plans/2026/items/${recItem.id}`)
      .expect(200);
    expect(delRes.body.items).toHaveLength(1);
  });
});
