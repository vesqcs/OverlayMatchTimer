import assert from 'node:assert/strict';

function normalizePath(pathname) {
  let p = String(pathname || '/');
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

function matchKeyFromUrl(pathname, room) {
  if (room) return ('room:' + room).slice(0, 200);
  const path = normalizePath(pathname);
  const m = path.match(/\/play\/(?:dvr|vod)\/([^/]+)/i);
  if (m && m[1]) return ('examino:' + decodeURIComponent(m[1])).slice(0, 200);
  return ('examino.statsperform.io' + path).slice(0, 200);
}

assert.equal(matchKeyFromUrl('/play/dvr/abc-123', ''), 'examino:abc-123');
assert.equal(matchKeyFromUrl('/play/vod/xyz', ''), 'examino:xyz');
assert.equal(matchKeyFromUrl('/other', 'myroom'), 'room:myroom');
console.log('match-key.test.mjs: ok');