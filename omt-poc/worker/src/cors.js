const ALLOWED_METHODS = 'GET, PUT, OPTIONS';
const ALLOWED_HEADERS = 'Content-Type, Accept';

export function corsPreflight(request) {
  if (request.method !== 'OPTIONS') return null;
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}

export function corsHeaders(request) {
  const origin = request.headers.get('Origin');
  const h = new Headers();
  if (origin && (origin.startsWith('chrome-extension://') || origin.startsWith('moz-extension://'))) {
    h.set('Access-Control-Allow-Origin', origin);
    h.set('Vary', 'Origin');
  } else {
    h.set('Access-Control-Allow-Origin', '*');
  }
  h.set('Access-Control-Allow-Methods', ALLOWED_METHODS);
  h.set('Access-Control-Allow-Headers', ALLOWED_HEADERS);
  h.set('Access-Control-Max-Age', '86400');
  return h;
}

export function jsonResponse(request, body, status = 200, extra = {}) {
  const headers = corsHeaders(request);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  for (const [k, v] of Object.entries(extra)) headers.set(k, String(v));
  return new Response(JSON.stringify(body), { status, headers });
}