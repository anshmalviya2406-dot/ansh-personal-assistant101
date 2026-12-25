import { dispatch } from '../../lib/assistant.mjs';
import legacyHandler from '../../lib/handler.mjs';

const json = (data, status = 200) => Response.json(data, {
  status,
  headers: { 'Cache-Control': 'no-store' }
});

export default async function api(request) {
  if (process.env.JARVIS_PRIVATE_DEPLOYMENT !== 'true') {
    return json({ error: 'Private deployment is required.' }, 503);
  }
  const url = new URL(request.url);
  try {
    if (url.pathname === '/api/assistant') {
      if (request.method !== 'POST') return json({ error: 'Method not allowed' }, 405);
      const body = await request.json();
      return json(await dispatch(body?.op, body || {}));
    }
    // Preserve the existing API routes for clients using the earlier interface.
    const body = ['GET', 'HEAD'].includes(request.method) ? {} : await request.json();
    const req = {
      url: url.pathname + url.search,
      method: request.method,
      headers: Object.fromEntries(request.headers),
      body
    };
    let status = 200, headers = {}, result = '';
    const res = {
      writeHead(code, values) { status = code; headers = values; },
      end(value) { result = value; }
    };
    await legacyHandler(req, res);
    return new Response(result, { status, headers });
  } catch (error) {
    return json({ error: error.message || 'Request failed' }, 400);
  }
}

export const config = { path: '/api/*' };
