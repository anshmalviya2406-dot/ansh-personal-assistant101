import test from 'node:test';
import assert from 'node:assert/strict';
process.env.JARVIS_PRIVATE_DEPLOYMENT = 'true';
process.env.COMPOSIO_API_KEY = '';
process.env.UPSTASH_REDIS_REST_URL = '';
process.env.UPSTASH_REDIS_REST_TOKEN = '';
process.env.OPENAI_API_KEY = '';
process.env.AI_GATEWAY_API_KEY = '';
const { default: api, config: apiConfig } = await import('../netlify/functions/api.mjs');
const { config: workerConfig } = await import('../netlify/functions/report-worker.mjs');
const tick = await import('../netlify/functions/scheduled-tick.mjs');

// Exercise the Netlify Request/Response adapter without provider credentials.
test('Netlify API serves the workspace and rejects unknown operations', async () => {
  const request = op => new Request('https://example.test/api/assistant', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ op })
  });
  const response = await api(request('workspace'));
  assert.equal(response.status, 200);
  assert.ok(Array.isArray((await response.json()).items));
  assert.equal((await api(request('unknown'))).status, 400);
  assert.equal((await api(new Request('https://example.test/api/assistant'))).status, 405);
});

test('Netlify function configuration is exported', () => {
  assert.equal(apiConfig.path, '/api/*');
  assert.equal(workerConfig.background, true);
  assert.equal(typeof tick.default, 'function'); // Schedule is in netlify.toml.
});

test('scheduled tick starts the background worker', async () => {
  const originalFetch = globalThis.fetch;
  process.env.URL = 'https://example.test';
  process.env.CRON_SECRET = 'test-value';
  let called = false;
  globalThis.fetch = async (url, options) => {
    called = true;
    assert.equal(String(url), 'https://example.test/.netlify/functions/report-worker');
    assert.equal(options.method, 'POST');
    return new Response(null, { status: 202 });
  };
  try { await tick.default(); assert.equal(called, true); }
  finally { globalThis.fetch = originalFetch; }
});
