import { describe, it, expect } from 'vitest';
import { validateMatchKey, sanitizeKickoffRow } from '../src/validate.js';
import { normalizeApiFootballEvents } from '../src/adapters/api-football.js';

describe('validateMatchKey', () => {
  it('accepts examino and room keys', () => {
    expect(validateMatchKey('examino:abc123').ok).toBe(true);
    expect(validateMatchKey('room:test-room').ok).toBe(true);
  });
  it('rejects empty and too long', () => {
    expect(validateMatchKey('').ok).toBe(false);
    expect(validateMatchKey('x'.repeat(201)).ok).toBe(false);
  });
});

describe('normalizeApiFootballEvents (simulated payload)', () => {
  it('maps yellow cards defensively', () => {
    const simulated = {
      response: [
        {
          type: 'Card',
          detail: 'Yellow Card',
          time: { elapsed: 23, extra: null },
          team: { id: 1, name: 'Home FC' },
          player: { name: 'John Doe' },
        },
        {
          type: 'Card',
          detail: 'Yellow Card',
          time: { elapsed: 45, extra: 2 },
          team: { id: 2, name: 'Away FC' },
        },
      ],
    };
    const events = normalizeApiFootballEvents(simulated);
    expect(events).toHaveLength(2);
    expect(events[0].player).toBe('John Doe');
    expect(events[1].player).toBeNull();
    expect(events[1].extra).toBe(2);
  });
});

describe('sanitizeKickoffRow', () => {
  it('keeps only expected fields', () => {
    const row = sanitizeKickoffRow(
      { kickoff1: 10, half: '1', updated_at: '2025-01-01T00:00:00.000Z', client_id: 'c_1' },
      'examino:1'
    );
    expect(row.match_key).toBe('examino:1');
    expect(row.kickoff1).toBe(10);
  });
});