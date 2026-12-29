// Keep the production API independent of the frontend domain. Only forward
// API paths, without exposing a duplicate copy of the site on the API host.
export default {
  fetch(request, env) {
    if (!new URL(request.url).pathname.startsWith('/api/')) {
      return new Response('Not found', { status: 404, headers: { 'X-Robots-Tag': 'noindex' } });
    }
    return env.BACKEND.fetch(request);
  },
};
