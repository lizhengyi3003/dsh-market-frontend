import {createServer, type Server} from 'node:http';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {api} from '../../src/api/client';

interface ReceivedRequest {
  method: string;
  contentType: string | null;
  marker: string | null;
  body: string;
}
const transport = globalThis.fetch;
let server: Server;
let origin: string;

beforeAll(async () => {
  server = createServer((request, response) => {
    let body = '';
    request.setEncoding('utf8');
    request.on('data', chunk => {
      body += chunk;
    });
    request.on('end', () => {
      response.writeHead(200, {'Content-Type': 'application/json'});
      response.end(
        JSON.stringify({
          method: request.method,
          contentType: request.headers['content-type'] ?? null,
          marker: request.headers['x-request-marker'] ?? null,
          body,
        }),
      );
    });
  });
  await new Promise<void>((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address();
  if (!address || typeof address === 'string')
    throw new Error('HTTP test server did not start.');
  origin = `http://127.0.0.1:${address.port}`;
});

beforeEach(() => {
  // Resolve the browser-relative URL while retaining the real HTTP transport.
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) =>
    transport(new URL(input, origin), init),
  );
});
afterEach(() => vi.unstubAllGlobals());
afterAll(async () => {
  server.closeAllConnections();
  await new Promise<void>((resolve, reject) =>
    server.close(error => (error ? reject(error) : resolve())),
  );
});

describe('shared client requests over HTTP', () => {
  it.each([
    ['POST', '/auth/logout'],
    ['POST', '/identity/logout'],
    ['POST', '/admin/sync/task-id/resume'],
    ['DELETE', '/admin/cache/artifact-id'],
    ['GET', '/plugins'],
  ])('does not declare an empty JSON body for %s %s', async (method, path) => {
    const received = await api<ReceivedRequest>(path, {method});
    expect(received.method).toBe(method);
    expect(received.contentType).toBeNull();
    expect(received.body).toBe('');
  });

  it('sends actual JSON content with its JSON media type', async () => {
    const payload = JSON.stringify({
      source_id: 'source-id',
      mode: 'incremental',
    });
    const received = await api<ReceivedRequest>('/admin/sync', {
      method: 'POST',
      body: payload,
    });
    expect(received.contentType).toBe('application/json');
    expect(received.body).toBe(payload);
  });

  it.each([
    new Headers({
      'Content-Type': 'application/problem+json',
      'X-Request-Marker': 'headers-object',
    }),
    [
      ['Content-Type', 'application/problem+json'],
      ['X-Request-Marker', 'header-tuples'],
    ] as [string, string][],
    {
      'Content-Type': 'application/problem+json',
      'X-Request-Marker': 'plain-object',
    },
  ])('preserves explicit headers and their media type', async headers => {
    const received = await api<ReceivedRequest>('/example', {
      method: 'POST',
      body: '{}',
      headers,
    });
    expect(received.contentType).toBe('application/problem+json');
    expect(received.marker).toBe(new Headers(headers).get('X-Request-Marker'));
  });

  it('allows the transport to set multipart boundaries for form data', async () => {
    const body = new FormData();
    body.set('note', 'example');
    const received = await api<ReceivedRequest>('/example', {
      method: 'POST',
      body,
    });
    expect(received.contentType).toMatch(/^multipart\/form-data; boundary=/);
    expect(received.body).toContain('name="note"');
    expect(received.body).toContain('example');
  });
});
