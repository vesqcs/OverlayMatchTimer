import { describe, it, expect, beforeEach } from 'vitest';
import { getFixtureCards, _clearCardCache } from '../src/cards-proxy.js';

describe('fixture cards (mocked upstream)', () => {
  beforeEach(() => _clearCardCache());

  it('returns normalized yellow cards from mocked fetch', async () => {
    const mockFetch = async () => ({
      ok: true,
      async json() {
        return {
          response: [
            {
              type: 'Card',
              detail: 'Yellow Card',
              time: { elapsed: 12, extra: null },
              team: { id: 10, name: 'A' },
              player: { name: 'Alpha Beta' },
            },
          ],
        };
      },
    });

    const env = { API_FOOTBALL_KEY: 'test', EVENTS_CACHE_TTL_SEC: '90' };
    const first = await getFixtureCards(env, 12345, { fetchFn: mockFetch });
    expect(first.events).toHaveLength(1);
    expect(first.cached).toBe(false);

    let fetchCount = 0;
    const countingFetch = async () => {
      fetchCount += 1;
      return mockFetch();
    };
    const second = await getFixtureCards(env, 12345, { fetchFn: countingFetch });
    expect(second.cached).toBe(true);
    expect(fetchCount).toBe(0);
  });
});