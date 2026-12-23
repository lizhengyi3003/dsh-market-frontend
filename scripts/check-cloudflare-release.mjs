import process from 'node:process';
import {log} from 'node:console';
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

export async function checkAnonymous(request) {
  async function check(path, status, valid) {
    const response = await request(site + path, options());
    const cache = response.headers
      .get('cache-control')
      ?.toLowerCase()
      .split(/\s*,\s*/);
    const type = response.headers.get('content-type') ?? '';
    if (
      response.status !== status ||
      !/^application\/json(?:;|$)/i.test(type) ||
      !cache?.includes('private') ||
      !cache.includes('no-store') ||
      !valid(await response.json().catch(() => null))
    ) {
      throw new Error(
        `${path}: expected private, no-store JSON ${status} (HTTP ${response.status})`,
      );
    }
  }
  await check(
    '/api/v1/plugins?page=1&page_size=1',
    200,
    body => Array.isArray(body?.items) && count(body.total),
  );
  await check(
    '/api/v1/stats',
    200,
    body => count(body?.plugins) && count(body.versions) && count(body.sources),
  );
  await check(
    '/healthz',
    200,
    body => body?.status === 'ok' && body.service === 'dsh-market',
  );
  await check('/readyz', 200, body => body?.status === 'ready');
  await check(
    '/api/v1/admin/overview',
    401,
    body => typeof body?.message === 'string',
  );

  const denied = await request(origin + '/readyz', options());
  if (
    denied.status !== 401 ||
    denied.headers.get('cf-mitigated') === 'challenge' ||
    !/^text\/html(?:;|$)/i.test(denied.headers.get('content-type')) ||
    !(await denied.text()).includes('Cloudflare Access')
  ) {
    throw new Error(
      `Expected Cloudflare Access to deny anonymous origin requests (HTTP ${denied.status})`,
    );
  }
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
