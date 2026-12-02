import assert from 'node:assert/strict';
import { normalizeTeamName, teamsMatchScore, pickFixtureByTeams } from '../../lib/team-match.mjs';

assert.equal(normalizeTeamName('Atlético de Madrid'), 'atletico de madrid');
assert.equal(normalizeTeamName('FC Barcelona'), 'fc barcelona');

assert.equal(teamsMatchScore('Barcelona', 'Atlético de Madrid', 'FC Barcelona', 'Atletico Madrid'), 70);

const mockList = [
  {
    fixture: { id: 999001 },
    teams: { home: { name: 'Barcelona' }, away: { name: 'Atletico Madrid' } },
  },
  {
    fixture: { id: 999002 },
    teams: { home: { name: 'Real Madrid' }, away: { name: 'Sevilla' } },
  },
];

assert.equal(pickFixtureByTeams(mockList, 'Barcelona', 'Atlético de Madrid'), 999001);
assert.equal(pickFixtureByTeams(mockList, 'Bayern', 'Dortmund'), null);

console.log('team-match.test.mjs: ok');