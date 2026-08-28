const REQUEST_TIMEOUT_MS = 10_000;

export default async function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).send('Method not allowed');
  }

  const apiBaseUrl = String(process.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '');
  if (!apiBaseUrl) return response.status(503).send('Sitemap is not configured');

  try {
    const upstream = await fetch(`${apiBaseUrl}/api/seo/sitemap.xml`, {
      headers: { Accept: 'application/xml' },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const body = await upstream.text();
    response.setHeader('Content-Type', 'application/xml; charset=utf-8');
    response.setHeader('Cache-Control', 'public, max-age=300, s-maxage=3600, stale-while-revalidate=86400');
    return response.status(upstream.status).send(request.method === 'HEAD' ? '' : body);
  } catch {
    return response.status(502).send('Sitemap is temporarily unavailable');
  }
}
