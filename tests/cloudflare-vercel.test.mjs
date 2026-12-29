import test from 'node:test';
import assert from 'node:assert/strict';
import { serve } from '../cloudflare/vercel.mjs';

test('API requests use the original Cloudflare service without losing cookies, origin or body', async () => {
  for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
    const request = new Request('https://bao-cv.com/api/projects?id=42', {
      method, headers: { Cookie: 'sid=test', Origin: 'https://bao-cv.com' },
      body: method === 'GET' ? undefined : 'example',
    });
    const response = await serve(request, async upstream => {
      assert.equal(upstream, request);
      return new Response('ok', { headers: { 'Set-Cookie': 'sid=new' } });
    });
    assert.equal(response.headers.get('Set-Cookie'), 'sid=new');
  }
});

test('pages and assets use the fixed Vercel origin without forwarding session data', async () => {
  for (const pathname of ['/', '/uk/FAQs.html', '/ru/projects.html', '/assets/images/a%20b.png', '//other.test/']) {
    const request = new Request('https://bao-cv.com' + pathname + '?token=private', {
      headers: { Cookie: 'sid=test', Authorization: 'Bearer test', Range: 'bytes=0-42' },
    });
    const response = await serve(request, async upstream => {
      if (upstream === request) throw new Error('Unexpected fallback');
      assert.equal(upstream.url, 'https://bao-ws.vercel.app' + pathname);
      assert.equal(upstream.headers.get('Cookie'), null);
      assert.equal(upstream.headers.get('Authorization'), null);
      assert.equal(upstream.headers.get('Range'), 'bytes=0-42');
      assert.equal(upstream.redirect, 'manual');
      return new Response('page', { headers: { 'Set-Cookie': 'do-not-forward=1' } });
    });
    assert.equal(response.headers.get('X-Site-Origin'), 'vercel');
    assert.equal(response.headers.get('Set-Cookie'), null);
    assert.equal(await response.text(), 'page');
  }
});

test('failed or redirected Vercel requests fall back to the existing domain', async () => {
  const request = new Request('https://bao-cv.com/');
  for (const status of [0, 302, 404, 503]) {
    const response = await serve(request, async upstream => {
      if (upstream === request) return new Response('fallback');
      if (!status) throw new Error('Network error');
      return new Response(null, { status });
    });
    assert.equal(await response.text(), 'fallback');
  }
});
