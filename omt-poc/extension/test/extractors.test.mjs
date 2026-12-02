import assert from 'node:assert/strict';
import {
  extractExamino,
  extractXeatre,
  extractInplay,
  resolveMatchContext,
  parseXeatreInnerPlaylistUrl,
} from '../../lib/match-extractors.mjs';

const EXAMINO_HREF =
  'https://examino.statsperform.io/play/dvr/dm-0e47a81a-018c-474b-b911-8522c7e125e9/?st=1796251500000';

const ex = extractExamino({
  href: EXAMINO_HREF,
  pathname: '/play/dvr/dm-0e47a81a-018c-474b-b911-8522c7e125e9/',
  search: '?st=1796251500000',
  title: 'Barcelona v Atlético de Madrid',
});
assert.equal(ex.matchKey, 'examino:dm-0e47a81a-018c-474b-b911-8522c7e125e9');
assert.equal(ex.metadata.home, 'Barcelona');
assert.equal(ex.metadata.away, 'Atlético de Madrid');
assert.equal(ex.metadata.kickoffMs, 1796251500000);
assert.equal(ex.metadata.dateUtc, '2026-12-02');

function xeatrePageFor(src, wowzaStart) {
  const m3u8 =
    `https://cdn.vops.gcp.xeatre.cloud/liveedge-lowlatency-origin-wza-05/${src}/playlist.m3u8` +
    `?wUzz3Tsnestarttime=1&wUzz3Tsneendtime=2&wUzz3TsneCustomParameter=4815` +
    `&wUzz3Tsnehash=REDACTED_TEST_DUMMY&wowzadvrplayliststart=${wowzaStart}&DVR`;
  return 'https://statsperform.media.xeatre.cloud/dvrplayer.html?url=' + encodeURIComponent(m3u8) + '&live=true';
}

const match1Page = xeatrePageFor('src-0301', '20261202201500');
const match2Page = xeatrePageFor('src-2802', '20261202193000');

const parsed = parseXeatreInnerPlaylistUrl(new URL(match1Page).searchParams.get('url'));
assert.equal(parsed.src, 'src-0301');
assert.equal(parsed.wowzaDvrPlaylistStart, '20261202201500');
assert.equal(parsed.customParameter, undefined);

const key1 = extractXeatre({ href: match1Page });
const key2 = extractXeatre({ href: match2Page });
assert.equal(key1.matchKey, 'xeatre:src-0301:20261202201500');
assert.equal(key2.matchKey, 'xeatre:src-2802:20261202193000');
assert.notEqual(key1.matchKey, key2.matchKey);

const keyBackup = extractXeatre({ href: match1Page.replace('src-0301', 'src-6903') });
assert.equal(keyBackup.matchKey, 'xeatre:src-6903:20261202201500');
assert.notEqual(key1.matchKey, keyBackup.matchKey);

const m3u8NoWowza = new URL(match1Page).searchParams.get('url').replace(/&wowzadvrplayliststart=[^&]+/, '');
const page2 = 'https://statsperform.media.xeatre.cloud/dvrplayer.html?url=' + encodeURIComponent(m3u8NoWowza) + '&live=true';
const fb = extractXeatre({ href: page2 }, { nowMs: Date.parse('2026-12-02T21:00:00Z') });
assert.match(fb.matchKey, /^xeatre:src-0301:2026-12-02:w\d+$/);

assert.equal(extractInplay(), null);
assert.equal(resolveMatchContext({ hostname: 'inplayip.tv', pathname: '/schedule', href: 'https://inplayip.tv/schedule' }, {}), null);

const manual = resolveMatchContext(
  { hostname: 'examino.statsperform.io', pathname: '/play/dvr/x/', href: EXAMINO_HREF, title: 'Barcelona v Atlético de Madrid' },
  { manualRoom: 'barca-atleti-shared' }
);
assert.equal(manual.matchKey, 'room:barca-atleti-shared');

console.log('extractors.test.mjs: ok');