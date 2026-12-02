import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

async function runWorker(request) {
  const ctx = createExecutionContext();
  const response = await worker.fetch(request, env, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

describe('kickoff API (D1 local)', () => {
  beforeEach(async () => {
    await env.DB.prepare('DELETE FROM kickoff_sync').run();
  });

  it('PUT then GET returns row (simulated client)', async () => {
    const putBody = {
      kickoff1: 100,
      half: '1',
      updated_at: '2025-06-01T12:00:00.000Z',
      client_id: 'c_test',
    };
    const putReq = new Request('https://example.com/api/v1/kickoff/examino%3Ademo', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(putBody),
    });
    const putRes = await runWorker(putReq);
    expect(putRes.status).toBe(200);

    const getReq = new Request('https://example.com/api/v1/kickoff/examino%3Ademo', { method: 'GET' });
    const getRes = await runWorker(getReq);
    const json = await getRes.json();
    expect(json.storage_key || json.row?.match_key).toBe('examino:demo');
    expect(json.row.kickoff1).toBe(100);
  });

  it('rejects unknown JSON fields', async () => {
    const req = new Request('https://example.com/api/v1/kickoff/room%3Ax', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ evil: true }),
    });
    const res = await runWorker(req);
    expect(res.status).toBe(400);
  });
});