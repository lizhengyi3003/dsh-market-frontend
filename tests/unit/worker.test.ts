import {afterEach, describe, expect, it, vi} from 'vitest';
import worker from '../../src/worker';

const backendOrigin = 'https://dsh-market-origin.feichuan.ltd';
const assets = {
  fetch: vi.fn<(request: Request) => Promise<Response>>(
    async () => new Response('static app'),
  ),
};
const environment = {ASSETS: assets, BACKEND_ORIGIN: backendOrigin};
const originalFetch = globalThis.fetch;

afterEach(() => {
  vi.restoreAllMocks();
  globalThis.fetch = originalFetch;
  assets.fetch.mockClear();
});

describe('static asset Worker', () => {
  it('serves SPA navigation requests from the index after an asset miss', async () => {
    assets.fetch
      .mockResolvedValueOnce(new Response(null, {status: 404}))
      .mockResolvedValueOnce(
        new Response('static app', {
          headers: {'Content-Type': 'text/html; charset=utf-8'},
        }),
      );
    const upstream = vi.fn();
    globalThis.fetch = upstream as typeof fetch;

    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/account', {
        headers: {
          Accept: 'text/html,application/xhtml+xml',
          'Sec-Fetch-Mode': 'navigate',
        },
      }),
      environment,
    );

    expect(response.status).toBe(200);
    expect(await response.text()).toBe('static app');
    expect(assets.fetch).toHaveBeenCalledTimes(2);
    expect(assets.fetch.mock.calls[1]?.[0].url).toBe(
      'https://dsh-market.feichuan.ltd/',
    );
    expect(response.headers.get('Cache-Control')).toBe('no-cache');
    expect(response.headers.get('Content-Security-Policy')).toContain(
      "default-src 'self'",
    );
    expect(upstream).not.toHaveBeenCalled();
  });

  it('returns 404 instead of the SPA document for a missing built asset', async () => {
    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/assets/missing.js'),
      environment,
    );

    expect(response.status).toBe(404);
    expect(await response.text()).toBe('');
    expect(assets.fetch).not.toHaveBeenCalled();
  });

  it('keeps non-navigation asset misses as 404 responses', async () => {
    assets.fetch.mockResolvedValueOnce(new Response(null, {status: 404}));

    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/favicon-missing.ico', {
        headers: {Accept: 'image/avif,image/webp,image/*'},
      }),
      environment,
    );

    expect(response.status).toBe(404);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(response.headers.get('Content-Security-Policy')).toContain(
      "default-src 'self'",
    );
    expect(assets.fetch).toHaveBeenCalledOnce();
  });

  it.each(['/../.env', '/%2eenv', '/.git/config', '/api/.private'])(
    'blocks hidden paths before asset or API handling: %s',
    async path => {
      const upstream = vi.fn();
      globalThis.fetch = upstream as typeof fetch;

      const response = await worker.fetch(
        new Request(`https://dsh-market.feichuan.ltd${path}`),
        environment,
      );

      expect(response.status).toBe(404);
      expect(assets.fetch).not.toHaveBeenCalled();
      expect(upstream).not.toHaveBeenCalled();
    },
  );
});

describe('same-origin backend proxy', () => {
  it('forwards authentication, query strings, client IP, and streaming bodies', async () => {
    let forwardedRequest: Request | undefined;
    globalThis.fetch = vi.fn(async input => {
      forwardedRequest = input as Request;
      return new Response('accepted', {status: 201});
    }) as typeof fetch;

    const request = new Request(
      'https://dsh-market.feichuan.ltd/api/v1/auth/session?next=%2Fadmin',
      {
        method: 'POST',
        headers: {
          Cookie: 'dsh_user=session-value',
          Origin: 'https://dsh-market.feichuan.ltd',
          'CF-Connecting-IP': '203.0.113.5',
          'X-Forwarded-For': '198.51.100.44',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({action: 'check'}),
      },
    );

    const response = await worker.fetch(request, {
      ...environment,
      CF_ACCESS_CLIENT_ID: 'test-access-client-id',
      CF_ACCESS_CLIENT_SECRET: 'test-access-client-secret',
    });

    expect(response.status).toBe(201);
    expect(await response.text()).toBe('accepted');
    expect(forwardedRequest?.url).toBe(
      `${backendOrigin}/api/v1/auth/session?next=%2Fadmin`,
    );
    expect(forwardedRequest?.headers.get('Cookie')).toBe(
      'dsh_user=session-value',
    );
    expect(forwardedRequest?.headers.get('Origin')).toBe(
      'https://dsh-market.feichuan.ltd',
    );
    expect(forwardedRequest?.headers.get('host')).not.toBe(
      'dsh-market.feichuan.ltd',
    );
    expect(forwardedRequest?.headers.get('X-Forwarded-For')).toBe(
      '203.0.113.5',
    );
    expect(forwardedRequest?.headers.get('X-Forwarded-Proto')).toBe('https');
    expect(forwardedRequest?.headers.get('CF-Access-Client-Id')).toBe(
      'test-access-client-id',
    );
    expect(forwardedRequest?.headers.get('CF-Access-Client-Secret')).toBe(
      'test-access-client-secret',
    );
    expect(await forwardedRequest?.text()).toBe('{"action":"check"}');
    expect(response.headers.get('Cache-Control')).toBe('private, no-store');
  });

  it('drops a caller-supplied forwarded IP when Cloudflare provides none', async () => {
    let forwardedRequest: Request | undefined;
    globalThis.fetch = vi.fn(async input => {
      forwardedRequest = input as Request;
      return new Response('ok');
    }) as typeof fetch;

    await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/api/v1/config', {
        headers: {'X-Forwarded-For': '198.51.100.44'},
      }),
      environment,
    );

    expect(forwardedRequest?.headers.get('X-Forwarded-For')).toBeNull();
  });

  it('preserves range responses, ETags, and separate session cookies', async () => {
    let forwardedRequest: Request | undefined;
    globalThis.fetch = vi.fn(async input => {
      forwardedRequest = input as Request;
      return new Response('bytes', {
        status: 206,
        headers: [
          ['Accept-Ranges', 'bytes'],
          ['Cache-Control', 'public, max-age=31536000, immutable'],
          ['Content-Range', 'bytes 0-4/20'],
          ['ETag', '"artifact"'],
          ['Set-Cookie', 'dsh_user=one; Path=/; Secure; HttpOnly'],
          ['Set-Cookie', 'dsh_admin=two; Path=/; Secure; HttpOnly'],
        ],
      });
    }) as typeof fetch;

    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/npm/tarballs/id.tgz', {
        headers: {Range: 'bytes=0-4'},
      }),
      environment,
    );

    expect(response.status).toBe(206);
    expect(forwardedRequest?.headers.get('Range')).toBe('bytes=0-4');
    expect(response.headers.get('Content-Range')).toBe('bytes 0-4/20');
    expect(response.headers.get('ETag')).toBe('"artifact"');
    expect(response.headers.get('Cache-Control')).toBe(
      'public, max-age=31536000, immutable',
    );
    expect(response.headers.getSetCookie()).toEqual([
      'dsh_user=one; Path=/; Secure; HttpOnly',
      'dsh_admin=two; Path=/; Secure; HttpOnly',
    ]);
  });

  it('keeps marketplace cache validators and rewrites same-origin redirects', async () => {
    globalThis.fetch = vi.fn(
      async () =>
        new Response(null, {
          status: 304,
          headers: {
            'Cache-Control': 'public, max-age=60',
            ETag: '"market"',
            Location: '/api/v1/auth/login',
          },
        }),
    ) as typeof fetch;

    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/marketplace.json?mirror=1'),
      environment,
    );

    expect(response.status).toBe(304);
    expect(response.headers.get('Cache-Control')).toBe('public, max-age=60');
    expect(response.headers.get('ETag')).toBe('"market"');
    expect(response.headers.get('Location')).toBe(
      'https://dsh-market.feichuan.ltd/api/v1/auth/login',
    );
  });

  it('returns a non-cacheable gateway response when the origin is unavailable', async () => {
    globalThis.fetch = vi.fn(async () => {
      throw new Error('origin unavailable');
    }) as typeof fetch;

    const response = await worker.fetch(
      new Request('https://dsh-market.feichuan.ltd/api/v1/config'),
      environment,
    );

    expect(response.status).toBe(502);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({
      statusCode: 502,
      message: '服务暂时不可用，请稍后重试。',
    });
  });
});
