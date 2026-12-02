const DEFAULT_LIMIT = 120;

export async function checkRateLimit(db, clientKey, limitPerMinute) {
  const limit = Math.max(10, Math.min(600, Number(limitPerMinute) || DEFAULT_LIMIT));
  const now = Math.floor(Date.now() / 60000);
  const bucket = String(clientKey || 'anon').slice(0, 120);
  const bucketKey = `${bucket}:${now}`;

  const existing = await db
    .prepare('SELECT hit_count FROM rate_limit WHERE bucket_key = ? AND window_start = ?')
    .bind(bucketKey, now)
    .first();

  if (existing && existing.hit_count >= limit) {
    return { ok: false, retryAfter: 60 };
  }

  if (existing) {
    await db
      .prepare('UPDATE rate_limit SET hit_count = hit_count + 1 WHERE bucket_key = ?')
      .bind(bucketKey)
      .run();
  } else {
    await db.prepare('INSERT INTO rate_limit (bucket_key, window_start, hit_count) VALUES (?, ?, 1)').bind(bucketKey, now).run();
  }
  return { ok: true };
}

export function clientKeyFromRequest(request) {
  return request.headers.get('CF-Connecting-IP') || request.headers.get('X-Forwarded-For') || 'unknown';
}