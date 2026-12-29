function decode(value) {
  const encoded = value.replace(/-/g, '+').replace(/_/g, '/');
  return Uint8Array.from(atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, '=')), char => char.charCodeAt(0));
}
async function authorized(request, env) {
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  const token = request.headers.get('Cf-Access-Jwt-Assertion');
  if (!token) return false;
  try {
    const [head, body, signature] = token.split('.');
    const header = JSON.parse(new TextDecoder().decode(decode(head)));
    const payload = JSON.parse(new TextDecoder().decode(decode(body)));
    const team = `https://${env.ACCESS_TEAM_DOMAIN}`;
    if (header.alg !== 'RS256' || payload.iss !== team || !Array.isArray(payload.aud) || !payload.aud.includes(env.ACCESS_AUD) || payload.exp <= Date.now()/1000 || (payload.nbf && payload.nbf > Date.now()/1000)) return false;
    const response = await fetch(`${team}/cdn-cgi/access/certs`);
    if (!response.ok) return false;
    const keys = await response.json();
    const jwk = keys.keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return false;
    const key = await crypto.subtle.importKey('jwk', jwk, {name:'RSASSA-PKCS1-v1_5', hash:'SHA-256'}, false, ['verify']);
    return await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, decode(signature), new TextEncoder().encode(`${head}.${body}`));
  } catch { return false; }
}
export async function onRequestGet({request, env}) {
  if (!await authorized(request, env)) return new Response('Unauthorized', {status:401});
  if (!env.DB) return new Response('Database unavailable', {status:503});
  const result = await env.DB.prepare('SELECT category, subject, message, created_at FROM feedback ORDER BY id DESC LIMIT 500').all();
  return Response.json({feedback:result.results}, {headers:{'Cache-Control':'no-store'}});
}
