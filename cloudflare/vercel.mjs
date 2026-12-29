// This route sits in front of the existing Custom Domain. fetch(request)
// continues to the original Worker for the API and for emergency fallback.
export async function serve(request, send = fetch) {
  const { pathname } = new URL(request.url);
  if (pathname === '/api' || pathname.startsWith('/api/') ||
      !['GET', 'HEAD'].includes(request.method)) return send(request);

  // Only static files live on Vercel. Never forward sessions, authorization
  // headers, query parameters or a user-controlled hostname to the origin.
  const url = new URL('https://bao-ws.vercel.app');
  url.pathname = pathname;
  const headers = new Headers();
  for (const name of ['if-none-match', 'if-modified-since', 'range', 'if-range']) {
    if (request.headers.has(name)) headers.set(name, request.headers.get(name));
  }
  let response;
  try {
    response = await send(new Request(url, {
      method: request.method, headers, redirect: 'manual', signal: AbortSignal.timeout(8000),
    }));
  } catch {
    return send(request);
  }
  if (!response.ok && ![304, 416].includes(response.status)) return send(request);
  const result = new Response(response.body, response);
  result.headers.delete('Set-Cookie');
  result.headers.set('X-Site-Origin', 'vercel');
  result.headers.set('Strict-Transport-Security', 'max-age=31536000');
  return result;
}

export default { fetch(request) { return serve(request); } };
