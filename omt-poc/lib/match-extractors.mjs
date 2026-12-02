/**
 * Pure match-key + metadata extractors (POC). Tested from Node; mirrored in extension/src/sync/extractors.js
 */

const XEATRE_3H_MS = 3 * 60 * 60 * 1000;

/** Params we must never persist or return (access signature). */
const XEATRE_FORBIDDEN_QS = new Set([
  'wuzz3tsnehash',
  'wuzz3tsnestarttime',
  'wuzz3tsneendtime',
  'wuzz3tsnecustomparameter',
]);

function normalizePath(pathname) {
  let p = String(pathname || '/');
  if (!p.startsWith('/')) p = '/' + p;
  if (p.length > 1 && p.endsWith('/')) p = p.slice(0, -1);
  return p;
}

function parseTitleTeams(title) {
  const t = String(title || '').trim();
  if (!t) return { home: null, away: null };
  const parts = t.split(/\s+v(?:s\.?)?\s+/i);
  if (parts.length >= 2) {
    return { home: parts[0].trim() || null, away: parts.slice(1).join(' v ').trim() || null };
  }
  return { home: null, away: null };
}

/**
 * @param {{ pathname?: string, search?: string, title?: string, href?: string }} loc
 */
export function extractExamino(loc) {
  const path = normalizePath(loc.pathname);
  const m = path.match(/\/play\/(?:dvr|vod)\/([^/?#]+)/i);
  if (!m || !m[1]) return null;
  const id = decodeURIComponent(m[1]);
  const matchKey = ('examino:' + id).slice(0, 200);

  let kickoffMs = null;
  try {
    const q = new URL(loc.href || 'https://x' + path + (loc.search || '')).searchParams;
    const st = q.get('st');
    if (st && /^\d+$/.test(st)) {
      const n = Number(st);
      if (Number.isFinite(n) && n > 1e11) kickoffMs = n;
    }
  } catch (_) {}

  const teams = parseTitleTeams(loc.title);
  let dateUtc = null;
  if (kickoffMs != null) {
    dateUtc = new Date(kickoffMs).toISOString().slice(0, 10);
  }

  return {
    matchKey,
    metadata: {
      source: 'examino',
      examinoId: id,
      home: teams.home,
      away: teams.away,
      kickoffMs,
      dateUtc,
    },
  };
}

/**
 * Parse inner m3u8 URL from dvrplayer ?url= param. Drops forbidden query keys from any returned debug shape.
 */
export function parseXeatreInnerPlaylistUrl(encodedOrDecoded) {
  let raw = String(encodedOrDecoded || '');
  if (!raw) return null;
  try {
    if (raw.includes('%')) raw = decodeURIComponent(raw);
  } catch (_) {}
  try {
    if (raw.includes('%2F') || raw.includes('%3F')) {
      try {
        raw = decodeURIComponent(raw);
      } catch (_) {}
    }
  } catch (_) {}

  let playlistUrl;
  try {
    playlistUrl = new URL(raw);
  } catch (_) {
    return null;
  }

  const srcMatch = playlistUrl.pathname.match(/\/(src-\d{4})\//i);
  const src = srcMatch ? srcMatch[1].toLowerCase() : null;

  let wowzaDvrPlaylistStart = null;
  playlistUrl.searchParams.forEach((val, key) => {
    const k = key.toLowerCase();
    if (XEATRE_FORBIDDEN_QS.has(k)) return;
    if (k === 'wowzadvrplayliststart') wowzaDvrPlaylistStart = val;
  });

  return { src, wowzaDvrPlaylistStart };
}

function xeatreFallbackWindowKey(src, nowMs = Date.now()) {
  const d = new Date(nowMs);
  const dateUtc = d.toISOString().slice(0, 10);
  const startOfDay = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());
  const window = Math.floor((nowMs - startOfDay) / XEATRE_3H_MS);
  return (`xeatre:${src}:${dateUtc}:w${window}`).slice(0, 200);
}

/**
 * @param {{ href?: string, search?: string }} loc
 * @param {{ nowMs?: number }} opts
 */
export function extractXeatre(loc, opts = {}) {
  let innerUrl = null;
  try {
    const page = new URL(loc.href || 'https://statsperform.media.xeatre.cloud/dvrplayer.html' + (loc.search || ''));
    innerUrl = page.searchParams.get('url');
  } catch (_) {}
  if (!innerUrl) return null;

  const parsed = parseXeatreInnerPlaylistUrl(innerUrl);
  if (!parsed || !parsed.src) return null;

  const nowMs = opts.nowMs != null ? opts.nowMs : Date.now();

  let matchKey;
  if (parsed.wowzaDvrPlaylistStart && /^\d{14}$/.test(parsed.wowzaDvrPlaylistStart)) {
    matchKey = (`xeatre:${parsed.src}:${parsed.wowzaDvrPlaylistStart}`).slice(0, 200);
  } else {
    matchKey = xeatreFallbackWindowKey(parsed.src, nowMs);
  }

  return {
    matchKey,
    metadata: {
      source: 'xeatre',
      src: parsed.src,
      wowzaDvrPlaylistStart: parsed.wowzaDvrPlaylistStart || null,
      keyMode: parsed.wowzaDvrPlaylistStart ? 'wowza_start' : 'fallback_window',
    },
  };
}

/** InPlay: no automatic key (schedule page has no match id in URL). */
export function extractInplay() {
  return null;
}

export function matchKeyWithManualOverride(manualRoom, automaticKey) {
  const room = String(manualRoom || '').trim();
  if (room) return ('room:' + room).slice(0, 200);
  return automaticKey;
}

export function hostSiteId(hostname) {
  const host = String(hostname || '').toLowerCase();
  if (host.includes('inplayip')) return 'inplayip';
  if (host.includes('xeatre')) return 'xeatre';
  if (host.includes('examino') || host.includes('statsperform')) return 'examino';
  return 'unknown';
}

/**
 * @param {{ hostname?: string, pathname?: string, search?: string, href?: string, title?: string }} loc
 * @param {{ manualRoom?: string, nowMs?: number }} opts
 */
export function resolveMatchContext(loc, opts = {}) {
  if (opts.manualRoom) {
    return {
      matchKey: matchKeyWithManualOverride(opts.manualRoom, null),
      metadata: { source: 'manual', room: opts.manualRoom },
    };
  }

  const site = hostSiteId(loc.hostname);
  if (site === 'examino') {
    const ex = extractExamino(loc);
    if (ex) return ex;
  }
  if (site === 'xeatre') {
    const ex = extractXeatre(loc, { nowMs: opts.nowMs });
    if (ex) return ex;
  }
  if (site === 'inplayip') {
    return extractInplay();
  }
  return null;
}