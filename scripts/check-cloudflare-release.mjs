import process from 'node:process';
import {log} from 'node:console';
import {setTimeout, clearTimeout} from 'node:timers';
import {TextDecoder} from 'node:util';
import config from '../cloudflare.config.ts';

const site = 'https://dsh-market.feichuan.ltd';
const origin = 'https://dsh-market-origin.feichuan.ltd';
const {accountId, worker} = config({mode: 'production'});
const required = ['CF_ACCESS_CLIENT_ID', 'CF_ACCESS_CLIENT_SECRET'];

function options() {
  return {redirect: 'manual', signal: globalThis.AbortSignal.timeout(10000)};
}

// Cloudflare returns binding types but omits secret values. Never log response bodies.
export async function checkVersion(request, token, expectedTag) {
  if (!token) throw new Error('Missing Worker deployment identity');
  if (
    worker.name !== 'dsh-market-frontend' ||
    worker.env.BACKEND_ORIGIN.value !== origin ||
    required.some(name => worker.env[name]?.type !== 'secret')
  ) {
    throw new Error('Unexpected production Worker configuration');
  }

  async function metadata(path) {
    const response = await request(
      `https://api.cloudflare.com/client/v4/accounts/${accountId}/workers/${path}`,
      {...options(), headers: {Authorization: `Bearer ${token}`}},
    );
    const data = response.ok && (await response.json().catch(() => null));
    if (data?.success !== true || !data.result) {
      throw new Error(
        `Cannot verify existing Worker (${path}, HTTP ${response.status}). No bootstrap or fallback.`,
      );
    }
    return data.result;
  }

  // Inheritance uses the latest upload, which may not be the version serving traffic.
  const {deployments} = await metadata(
    `scripts/${worker.name}/deployments?per_page=1`,
  );
  const traffic = deployments?.[0]?.versions;
  if (traffic?.length !== 1 || traffic[0].percentage !== 100) {
    throw new Error('Expected one deployed version with 100% traffic');
  }
  const latest = await metadata(`workers/${worker.name}/versions/latest`);
  if (!latest.id || latest.id !== traffic[0].version_id) {
    throw new Error('Latest Worker version is not the active version');
  }
  const env = latest.env;
  if (
    env?.BACKEND_ORIGIN?.type !== 'plain_text' ||
    env.BACKEND_ORIGIN.text !== origin
  ) {
    throw new Error('Unexpected deployed origin');
  }
  for (const name of required) {
    if (env[name]?.type !== 'secret_text') {
      throw new Error(`Missing required Worker secret binding: ${name}`);
    }
  }
  if (
    expectedTag !== undefined &&
    latest.annotations?.['workers/tag'] !== expectedTag
  ) {
    throw new Error('Active Worker tag does not match the release commit');
  }
  return latest.id;
}

function count(value) {
  return Number.isSafeInteger(value) && value >= 0;
}

const probes = [
  [
    'plugins',
    site + '/api/v1/plugins?page=1&page_size=1',
    200,
    body => Array.isArray(body?.items) && count(body.total),
  ],
  [
    'stats',
    site + '/api/v1/stats',
    200,
    body => count(body?.plugins) && count(body.versions) && count(body.sources),
  ],
  [
    'health',
    site + '/healthz',
    200,
    body => body?.status === 'ok' && body.service === 'dsh-market',
  ],
  ['ready', site + '/readyz', 200, body => body?.status === 'ready'],
  [
    'admin',
    site + '/api/v1/admin/overview',
    401,
    body => typeof body?.message === 'string',
  ],
  ['origin', origin + '/readyz', 401],
];
const bodyLimit = 64 * 1024;

class SmokeFailure extends Error {}

async function inspect(request, probe, timeoutMs) {
  const [endpoint, url, status, valid] = probe;
  const result = {
    endpoint,
    http: null,
    media: 'other',
    challenge: false,
    accessPage: false,
    securityPage: false,
    cloudflareCode: null,
    passed: false,
    failure: null,
  };
  const controller = new globalThis.AbortController();
  let reader;
  let phase = 'request';
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => {
      const error = new SmokeFailure('timeout');
      controller.abort(error);
      reject(error);
    }, timeoutMs);
  });

  async function receive() {
    const response = await request(url, {
      redirect: 'manual',
      signal: controller.signal,
    });
    if (controller.signal.aborted) {
      void response.body?.cancel().catch(() => {});
      throw new SmokeFailure('timeout');
    }
    result.http = response.status;
    const media = response.headers
      .get('content-type')
      ?.split(';')[0]
      .trim()
      .toLowerCase();
    result.media =
      media === 'application/json'
        ? 'json'
        : media === 'text/html'
          ? 'html'
          : 'other';
    result.challenge = response.headers.get('cf-mitigated') === 'challenge';
    phase = 'body';
    reader = response.body?.getReader();
    if (Number(response.headers.get('content-length')) > bodyLimit) {
      throw new SmokeFailure('body_limit');
    }
    const buffer = new Uint8Array(bodyLimit);
    let size = 0;
    while (reader) {
      const {done, value} = await reader.read();
      controller.signal.throwIfAborted();
      if (done) break;
      if (value.byteLength > bodyLimit - size)
        throw new SmokeFailure('body_limit');
      buffer.set(value, size);
      size += value.byteLength;
    }
    const text = new TextDecoder('utf-8', {fatal: true}).decode(
      buffer.subarray(0, size),
    );
    if (result.media === 'html') {
      // Indicators describe the response only. They do not attribute a cause.
      result.accessPage = text.includes('Cloudflare Access');
      result.securityPage =
        /\/cdn-cgi\/challenge-platform\/|Attention Required!\s*\|\s*Cloudflare|Sorry, you have been blocked/i.test(
          text,
        );
      if (/\berror\s*(?:code\s*)?[:#]?\s*1010\b/i.test(text))
        result.cloudflareCode = 1010;
    }
    if (result.http !== status || result.challenge)
      throw new SmokeFailure('contract');
    if (endpoint === 'origin') {
      if (
        result.media !== 'html' ||
        !result.accessPage ||
        result.securityPage ||
        result.cloudflareCode !== null
      ) {
        throw new SmokeFailure('contract');
      }
    } else {
      const cache = response.headers
        .get('cache-control')
        ?.toLowerCase()
        .split(/\s*,\s*/);
      if (
        result.media !== 'json' ||
        !cache?.includes('private') ||
        !cache.includes('no-store')
      ) {
        throw new SmokeFailure('contract');
      }
      let body;
      try {
        body = JSON.parse(text);
      } catch {
        throw new SmokeFailure('invalid_json');
      }
      if (!valid(body)) throw new SmokeFailure('contract');
    }
  }

  try {
    await Promise.race([receive(), deadline]);
    result.passed = true;
  } catch (error) {
    // Never expose fetch errors, headers, JSON fields or HTML from the response.
    result.failure = error instanceof SmokeFailure ? error.message : phase;
  } finally {
    clearTimeout(timer);
    controller.abort();
    if (reader) void reader.cancel().catch(() => {});
  }
  return result;
}

export async function checkAnonymous(
  request,
  {report = value => log(JSON.stringify(value)), timeoutMs = 10000} = {},
) {
  let failures = 0;
  for (const probe of probes) {
    const result = await inspect(request, probe, timeoutMs);
    report(result);
    if (!result.passed) failures++;
  }
  if (failures)
    throw new Error(
      `Anonymous release checks failed: ${failures}/${probes.length}`,
    );
}

if (import.meta.main) {
  const phase = process.argv[2];
  if (phase === 'smoke') {
    await checkAnonymous(globalThis.fetch);
    log('Anonymous catalogue, stats, health and access boundaries verified');
  } else if (phase === 'before' || phase === 'after') {
    const sha = process.env.GITHUB_SHA;
    if (!/^[0-9a-f]{40}$/.test(sha ?? ''))
      throw new Error('Missing release commit');
    const id = await checkVersion(
      globalThis.fetch,
      process.env.CLOUDFLARE_API_TOKEN,
      phase === 'after' ? sha : undefined,
    );
    log(`Verified ${phase} deploy: ${id} at 100%`);
  } else {
    throw new Error('Expected before, after or smoke');
  }
}
