const CANONICAL_HOST = 'sapphiclist.com';

function requestHostname(request) {
  const forwarded = request.headers['x-forwarded-host'];
  const rawHost = Array.isArray(forwarded) ? forwarded[0] : forwarded || request.headers.host || '';
  return String(rawHost).split(',')[0].trim().split(':')[0].toLowerCase();
}

export default function handler(request, response) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    response.setHeader('Allow', 'GET, HEAD');
    return response.status(405).send('Method not allowed');
  }

  const hostname = requestHostname(request);
  const isProduction = hostname === CANONICAL_HOST || hostname === `www.${CANONICAL_HOST}`;
  const lines = isProduction
    ? [
        'User-agent: *',
        'Allow: /',
        'Disallow: /api/',
        '',
        `Sitemap: https://${CANONICAL_HOST}/sitemap.xml`,
      ]
    : ['User-agent: *', 'Disallow: /'];

  response.setHeader('Content-Type', 'text/plain; charset=utf-8');
  response.setHeader('Cache-Control', isProduction ? 'public, max-age=300, s-maxage=3600' : 'no-store');
  return response.status(200).send(request.method === 'HEAD' ? '' : `${lines.join('\n')}\n`);
}
