import { env, createExecutionContext, waitOnExecutionContext } from 'cloudflare:test';
import { describe, it, expect, beforeEach } from 'vitest';
import worker from '../src/index.js';

const KEY_MAIN = 'xeatre:src-0301:20261202201500';
const KEY_BACKUP = 'xeatre:src-6903:20261202201500';

async function runWorker(request) {
  const ctx = createExecutionContext();
  const response = await worker.fetch(request, env, ctx);
  await waitOnExecutionContext(ctx);
  return response;
}

describe('key alias (Xeatre backup feed mock)', () => {
  beforeEach(async () => {
    await env.DB.prepare('DELETE FROM kickoff_sync').run();
    await env.DB.prepare('DELETE FROM key_alias').run();
  });

  it('maps src-6903 to src-0301 row (same wowza time)', async () => {
    const putMain = new Request(`https://example.com/api/v1/kickoff/${encodeURIComponent(KEY_MAIN)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        kickoff1: 42,
        half: '1',
        updated_at: '2026-12-02T20:15:00.000Z',
        client_id: 'c_main',
      }),
    });
    expect((await runWorker(putMain)).status).toBe(200);

    const putAlias = new Request(`https://example.com/api/v1/alias/${encodeURIComponent(KEY_BACKUP)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_key: KEY_MAIN }),
    });
    expect((await runWorker(putAlias)).status).toBe(200);

    const getBackup = new Request(`https://example.com/api/v1/kickoff/${encodeURIComponent(KEY_BACKUP)}`, {
      method: 'GET',
    });
    const res = await runWorker(getBackup);
    const json = await res.json();
    expect(json.storage_key).toBe(KEY_MAIN);
    expect(json.aliased).toBe(true);
    expect(json.row.kickoff1).toBe(42);
    expect(json.row.match_key).toBe(KEY_MAIN);
  });

  it('rejects self-alias and direct cycle', async () => {
    const self = new Request(`https://example.com/api/v1/alias/${encodeURIComponent(KEY_BACKUP)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_key: KEY_BACKUP }),
    });
    expect((await runWorker(self)).status).toBe(400);

    const a = new Request(`https://example.com/api/v1/alias/${encodeURIComponent(KEY_BACKUP)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_key: KEY_MAIN }),
    });
    await runWorker(a);

    const cycle = new Request(`https://example.com/api/v1/alias/${encodeURIComponent(KEY_MAIN)}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ target_key: KEY_BACKUP }),
    });
    expect((await runWorker(cycle)).status).toBe(400);
  });
});