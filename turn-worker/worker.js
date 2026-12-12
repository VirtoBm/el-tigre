// Cloudflare Worker that hands the game short-lived TURN credentials (Cloudflare Realtime TURN).
// When a company/school network blocks direct WebRTC, the players' devices talk through
// turns:turn.cloudflare.com:443 (TLS), which looks like ordinary HTTPS traffic to the firewall.
// The TURN key secret stays here; the game only ever sees credentials that expire after TTL.
// Setup: see turn-worker/README.md. Secrets: TURN_KEY_ID, TURN_KEY_API_TOKEN.
const TTL = 6 * 3600;
// Pages allowed to ask for credentials: the hosted game, the Android/offline file (origin "null") and local tests.
const ALLOWED = [/^https:\/\/virtobm\.github\.io$/, /^null$/, /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/];

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    const ok = !origin || ALLOWED.some((re) => re.test(origin));
    const cors = { 'Access-Control-Allow-Origin': origin && ok ? origin : 'https://virtobm.github.io', Vary: 'Origin', 'Access-Control-Allow-Methods': 'GET, OPTIONS' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!ok) return new Response('forbidden', { status: 403, headers: cors });
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return new Response('TURN key not configured', { status: 500, headers: cors });
    const res = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ ttl: TTL }),
    });
    if (!res.ok) return new Response('TURN credentials failed: ' + res.status, { status: 502, headers: cors });
    const body = await res.text();
    return new Response(body, { headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
  },
};
