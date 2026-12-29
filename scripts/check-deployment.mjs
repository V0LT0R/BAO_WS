import assert from 'node:assert/strict';
import { languages, languageCode, pagePath, privatePages, publicPages } from '../client/lib/locales.js';

const origin = 'https://bao-cv.com';
async function get(path, { staticFile = true } = {}) {
  const response = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, 200, `${path} returned ${response.status}`);
  if (staticFile) assert.equal(response.headers.get('x-site-origin'), 'vercel', `${path} did not reach Vercel`);
  return response;
}

const assets = new Set(['/robots.txt', '/sitemap.xml', '/google0e7611ae15e01a69.html', '/assets/images/favicon.png']);
for (const language of languages) {
  await Promise.all(publicPages.map(async page => {
    const path = pagePath(page, language);
    const html = await (await get(path)).text();
    assert.ok(html.includes(`<html lang="${languageCode(language)}">`), path);
    assert.ok(html.includes(`<link rel="canonical" href="${origin}${path}">`), path);
    for (const match of html.matchAll(/(?:src|href)="(\/[^"]+\.(?:js|css))"/g)) assets.add(match[1]);
  }));
  console.log(languageCode(language), publicPages.length, 'public pages OK');
}
for (const page of privatePages) {
  const response = await get(pagePath(page));
  assert.match(response.headers.get('cache-control'), /no-store/);
  assert.match(response.headers.get('x-robots-tag'), /noindex/);
  await response.body.cancel();
}
for (const path of assets) {
  const response = await get(path);
  assert.ok((await response.arrayBuffer()).byteLength > 0, path);
}
console.log(privatePages.length, 'private pages and', assets.size, 'assets OK');
for (const name of ['health', 'experience', 'activities', 'projects', 'certificates']) {
  const data = await (await get('/api/' + name, { staticFile: false })).json();
  if (name === 'health') assert.equal(data.status, 'ok');
  else assert.ok(Array.isArray(data), name);
  console.log(name, data.length ?? data.status);
}
const path = '/uk/projects.html?check=1';
const redirect = await fetch('https://www.bao-cv.com' + path, { redirect: 'manual', signal: AbortSignal.timeout(15000) });
assert.equal(redirect.status, 308);
assert.equal(redirect.headers.get('location'), origin + path);
console.log('www redirect OK');
