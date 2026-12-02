import { describe, it, expect, beforeEach } from 'vitest';
import { resolveFixtureId, _clearFixtureResolveCache } from '../src/adapters/fixture-resolve.js';
import { pickFixtureByTeams } from '../src/team-match.js';

describe('fixture resolve (mock API-Football)', () => {
  beforeEach(() => _clearFixtureResolveCache());

  it('resolves Barcelona v Atlético from one fixtures?date= response', async () => {
    const mockFetch = async (url) => {
      expect(url).toContain('fixtures?date=2026-12-02');
      return {
        ok: true,
        async json() {
          return {
            response: [
              {
                fixture: { id: 1200001 },
                teams: { home: { name: 'Barcelona' }, away: { name: 'Atletico Madrid' } },
              },
            ],
          };
        },
      };
    };

    const env = { API_FOOTBALL_KEY: 'test' };
    const first = await resolveFixtureId(
      env,
      { home: 'Barcelona', away: 'Atlético de Madrid', kickoffMs: 1796251500000 },
      mockFetch
    );
    expect(first.fixtureId).toBe(1200001);
    expect(first.cached).toBe(false);

    let callCount = 0;
    const counting = async () => {
      callCount += 1;
      return mockFetch();
    };
    const second = await resolveFixtureId(
      env,
      { home: 'Barcelona', away: 'Atlético de Madrid', dateUtc: '2026-12-02' },
      counting
    );
    expect(second.fixtureId).toBe(1200001);
    expect(second.cached).toBe(true);
    expect(callCount).toBe(0);
  });
});

describe('pickFixtureByTeams', () => {
  it('matches accented away team names', () => {
    const id = pickFixtureByTeams(
      [{ fixture: { id: 42 }, teams: { home: { name: 'FC Barcelona' }, away: { name: 'Atletico Madrid' } } }],
      'Barcelona',
      'Atlético de Madrid'
    );
    expect(id).toBe(42);
  });
});