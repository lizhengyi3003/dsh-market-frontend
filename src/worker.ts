interface WorkerEnvironment {
  ASSETS: {
    fetch(request: Request): Promise<Response>;
  };
  BACKEND_ORIGIN: string;
  CF_ACCESS_CLIENT_ID?: string;
  CF_ACCESS_CLIENT_SECRET?: string;
}

const proxiedExactPaths = new Set(['/marketplace.json', '/healthz', '/readyz']);

const securityHeaders: Record<string, string> = {
  'Strict-Transport-Security': 'max-age=31536000',
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Content-Security-Policy':
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; font-src 'self'; frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
};

function containsBlockedDotPath(pathname: string): boolean {
  return pathname.split('/').some(segment => {
    try {
      const decoded = decodeURIComponent(segment);
      return decoded.startsWith('.') && decoded !== '.well-known';
    } catch {
      return true;
    }
  });
}

function shouldProxy(pathname: string): boolean {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/npm/') ||
    proxiedExactPaths.has(pathname)
  );
}

function responseWithHeaders(
  upstream: Response,
  requestUrl: URL,
  backendOrigin: string,
): Response {
  const headers = new Headers(upstream.headers);
  for (const [name, value] of Object.entries(securityHeaders))
    headers.set(name, value);

  if (
    requestUrl.pathname.startsWith('/api/') ||
    requestUrl.pathname === '/healthz' ||
    requestUrl.pathname === '/readyz'
  )
    headers.set('Cache-Control', 'private, no-store');

  const location = headers.get('Location');
  if (location) {
    const backendUrl = new URL(backendOrigin);
    const redirectUrl = new URL(location, backendUrl);
    if (redirectUrl.origin === backendUrl.origin)
      headers.set(
        'Location',
        `${requestUrl.origin}${redirectUrl.pathname}${redirectUrl.search}${redirectUrl.hash}`,
      );
  }

  return new Response(upstream.body, {
    status: upstream.status,
    statusText: upstream.statusText,
    headers,
  });
}

async function proxyToBackend(
  request: Request,
  requestUrl: URL,
  backendOrigin: string,
  environment: WorkerEnvironment,
): Promise<Response> {
  const backendUrl = new URL(backendOrigin);
  backendUrl.pathname = requestUrl.pathname;
  backendUrl.search = requestUrl.search;
  backendUrl.hash = '';

  const upstreamRequest = new Request(backendUrl, request);
  upstreamRequest.headers.delete('host');
  upstreamRequest.headers.delete('x-forwarded-for');
  upstreamRequest.headers.delete('cf-access-client-id');
  upstreamRequest.headers.delete('cf-access-client-secret');
  upstreamRequest.headers.set('X-Forwarded-Proto', 'https');
  if (environment.CF_ACCESS_CLIENT_ID && environment.CF_ACCESS_CLIENT_SECRET) {
    upstreamRequest.headers.set(
      'CF-Access-Client-Id',
      environment.CF_ACCESS_CLIENT_ID,
    );
    upstreamRequest.headers.set(
      'CF-Access-Client-Secret',
      environment.CF_ACCESS_CLIENT_SECRET,
    );
  }
  const clientIp = request.headers.get('CF-Connecting-IP');
  if (clientIp) upstreamRequest.headers.set('X-Forwarded-For', clientIp);

  const upstream = await fetch(upstreamRequest, {redirect: 'manual'});
  return responseWithHeaders(upstream, requestUrl, backendOrigin);
}

export default {
  async fetch(request: Request, env: WorkerEnvironment): Promise<Response> {
    const requestUrl = new URL(request.url);

    if (containsBlockedDotPath(requestUrl.pathname))
      return new Response(null, {status: 404, headers: securityHeaders});

    if (requestUrl.pathname.startsWith('/assets/'))
      return new Response(null, {
        status: 404,
        headers: {...securityHeaders, 'Cache-Control': 'no-store'},
      });

    if (!shouldProxy(requestUrl.pathname)) {
      const assetResponse = await env.ASSETS.fetch(request);
      const isNavigation =
        (request.method === 'GET' || request.method === 'HEAD') &&
        (request.headers.get('Sec-Fetch-Mode') === 'navigate' ||
          request.headers.get('Accept')?.includes('text/html'));

      if (assetResponse.status !== 404) return assetResponse;
      if (!isNavigation) {
        const headers = new Headers(assetResponse.headers);
        for (const [name, value] of Object.entries(securityHeaders))
          headers.set(name, value);
        headers.set('Cache-Control', 'no-store');
        return new Response(assetResponse.body, {status: 404, headers});
      }

      const indexUrl = new URL('/', request.url);
      const indexResponse = await env.ASSETS.fetch(
        new Request(indexUrl, request),
      );
      if (!indexResponse.ok && indexResponse.status !== 304)
        return indexResponse;

      const headers = new Headers(indexResponse.headers);
      for (const [name, value] of Object.entries(securityHeaders))
        headers.set(name, value);
      headers.set('Cache-Control', 'no-cache');

      return new Response(indexResponse.body, {
        status: indexResponse.status,
        headers,
      });
    }

    try {
      return await proxyToBackend(request, requestUrl, env.BACKEND_ORIGIN, env);
    } catch {
      return Response.json(
        {statusCode: 502, message: '服务暂时不可用，请稍后重试。'},
        {
          status: 502,
          headers: {...securityHeaders, 'Cache-Control': 'no-store'},
        },
      );
    }
  },
};
