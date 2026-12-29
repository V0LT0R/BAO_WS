import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../cloudflare/api-origin.mjs';
import vercel from '../vercel.json' with { type: 'json' };

test('Vercel forwards API paths to an independent origin, preserving requests and cookies', async () => {
  const rule = vercel.rewrites.find(r => r.source === '/api/:path*');
  assert.equal(rule.destination, 'https://api.bao-cv.com/api/:path*');
  const request = new Request(rule.destination.replace(':path*', 'user/login'), {
    method: 'POST', headers: { Origin: 'https://bao-cv.com', Cookie: 'sid=old' }, body: '{}',
  });
  const result = await worker.fetch(request, { BACKEND: { fetch(input) {
    assert.equal(input, request);
    return new Response('{}', { headers: { 'Set-Cookie': 'sid=new' } });
  } } });
  assert.equal(result.headers.get('Set-Cookie'), 'sid=new');
});

test('API hostname does not serve web pages', async () => {
  for (const path of ['/', '/admin.html', '/api/../login.html', '/api-other']) {
    const result = await worker.fetch(new Request('https://api.bao-cv.com' + path), {});
    assert.equal(result.status, 404);
    assert.equal(result.headers.get('X-Robots-Tag'), 'noindex');
  }
});
