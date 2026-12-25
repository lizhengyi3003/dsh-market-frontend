import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {URL, fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import process from 'node:process';
import {TextEncoder} from 'node:util';
import {
  checkAnonymous,
  checkVersion,
} from '../../scripts/check-cloudflare-release.mjs';
import config from '../../cloudflare.config.ts';

const {Response} = globalThis;
const sha = 'a'.repeat(40);
const site = 'https://dsh-market.feichuan.ltd';
const origin = 'https://dsh-market-origin.feichuan.ltd';

test('only production can deploy and no origin credentials are supplied', async () => {
  const workflow = await readFile(
    new URL('../../.github/workflows/ci.yml', import.meta.url),
    'utf8',
  );
  assert.doesNotMatch(
    workflow,
    /--secrets-file|ORIGIN_ACCESS|CF_ACCESS_CLIENT|workflow_dispatch/,
  );
  assert.match(
    workflow,
    /github.event_name == 'push' && github.ref == 'refs\/heads\/main'/,
  );
  assert.match(
    workflow,
    /release\.mjs before[\s\S]*cf deploy --mode production .*--tag "\$GITHUB_SHA"[\s\S]*release\.mjs after[\s\S]*release\.mjs smoke/,
  );
  assert.throws(() => config({mode: 'preview'}), /disabled/);
});

function metadata() {
  const versions = [{version_id: 'active', percentage: 100}];
  const latest = {
    id: 'active',
    env: {
      BACKEND_ORIGIN: {type: 'plain_text', text: origin},
      CF_ACCESS_CLIENT_ID: {type: 'secret_text'},
      CF_ACCESS_CLIENT_SECRET: {type: 'secret_text'},
    },
  };
  const request = async (url, options) => {
    assert.equal(options.redirect, 'manual');
    assert.equal(options.headers.Authorization, 'Bearer fixture');
    const base =
      'https://api.cloudflare.com/client/v4/accounts/' +
      config({mode: 'production'}).accountId +
      '/workers/';
    if (url === base + 'scripts/dsh-market-frontend/deployments?per_page=1') {
      return Response.json({
        success: true,
        result: {deployments: [{versions}]},
      });
    }
    assert.equal(url, base + 'workers/dsh-market-frontend/versions/latest');
    return Response.json({success: true, result: latest});
  };
  return {versions, latest, request};
}

test('an untagged maintenance version is a valid baseline, but the new release must match its SHA', async () => {
  const {request, latest} = metadata();
  assert.equal(await checkVersion(request, 'fixture'), 'active');
  await assert.rejects(checkVersion(request, 'fixture', sha), /tag/);
  latest.annotations = {'workers/tag': sha};
  assert.equal(await checkVersion(request, 'fixture', sha), 'active');
});

test('first deploy, split traffic, upload drift and missing or retyped bindings fail closed', async () => {
  await assert.rejects(
    checkVersion(async () => new Response(null, {status: 404}), 'fixture'),
    /No bootstrap/,
  );
  const {versions, latest, request} = metadata();
  const verify = () => checkVersion(request, 'fixture');
  versions.push({version_id: 'other', percentage: 1});
  await assert.rejects(verify(), /100%/);
  versions.pop();
  latest.id = 'pending';
  await assert.rejects(verify(), /not the active/);
  latest.id = 'active';
  latest.env.BACKEND_ORIGIN.text = site;
  await assert.rejects(verify(), /origin/);
  latest.env.BACKEND_ORIGIN.text = origin;
  delete latest.env.CF_ACCESS_CLIENT_SECRET;
  await assert.rejects(verify(), /CLIENT_SECRET/);
  latest.env.CF_ACCESS_CLIENT_ID.type = 'plain_text';
  await assert.rejects(verify(), /CLIENT_ID/);
});

function json(body, status = 200) {
  return Response.json(body, {
    status,
    headers: {'Cache-Control': 'private, no-store'},
  });
}
function html(status, body = 'Cloudflare Access') {
  return new Response(body, {
    status,
    headers: {'Content-Type': 'text/html; charset=UTF-8'},
  });
}
const list = site + '/api/v1/plugins?page=1&page_size=1';
const stats = site + '/api/v1/stats';
const admin = site + '/api/v1/admin/overview';
const direct = origin + '/readyz';
const keys = ['plugins', 'stats', 'health', 'ready', 'admin', 'origin'];
function capture() {
  const records = [];
  return {records, report: record => records.push(record)};
}
function responses() {
  return new Map([
    [list, json({items: [], total: 0})],
    [stats, json({plugins: 0, versions: 0, sources: 0})],
    [site + '/healthz', json({status: 'ok', service: 'dsh-market'})],
    [site + '/readyz', json({status: 'ready'})],
    [admin, json({message: 'Login required'}, 401)],
    [direct, html(401)],
  ]);
}

test('smoke checks all six anonymous GETs without credentials or redirects', async () => {
  const fixtures = responses();
  const output = capture();
  await checkAnonymous(async (url, options) => {
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, 'manual');
    assert.ok(options.signal);
    const response = fixtures.get(url);
    assert.ok(fixtures.delete(url));
    return response;
  }, output);
  assert.equal(fixtures.size, 0);
  assert.deepEqual(
    output.records.map(r => r.endpoint),
    keys,
  );
  assert.ok(output.records.every(r => r.passed && r.failure === null));
});

test('reject broken public APIs, challenges and incorrect denial boundaries', async () => {
  const challenge = html(401);
  challenge.headers.set('cf-mitigated', 'challenge');
  const challengedJson = json({items: [], total: 0});
  challengedJson.headers.set('cf-mitigated', 'challenge');
  for (const [url, response] of [
    [list, html(401)],
    [list, challengedJson],
    [stats, html(401)],
    [stats, html(200)],
    [stats, json({})],
    [site + '/healthz', html(302)],
    [site + '/readyz', json({status: 'down'})],
    [admin, json({message: 'ok'})],
    [admin, html(401)],
    [admin, Response.json({message: 'login'}, {status: 401})],
    [direct, html(200)],
    [direct, html(403)],
    [direct, challenge],
    [direct, html(401, 'unrelated error')],
  ]) {
    const fixtures = responses().set(url, response);
    const output = capture();
    await assert.rejects(
      checkAnonymous(async key => fixtures.get(key), output),
      /Anonymous release checks failed: 1\/6/,
      url,
    );
    assert.equal(output.records.length, 6);
    assert.equal(output.records.filter(r => !r.passed).length, 1);
  }
});

test('first 403 retains all six results and only fixed diagnostic values', async () => {
  const fixtures = responses().set(
    list,
    html(
      403,
      '<h1>error code: 1010</h1>Attention Required! | Cloudflare /cdn-cgi/challenge-platform/ PRIVATE_BODY',
    ),
  );
  fixtures.get(list).headers.set('cf-mitigated', 'challenge');
  fixtures.get(list).headers.set('set-cookie', 'SECRET_COOKIE');
  fixtures.get(list).headers.set('cf-ray', 'PRIVATE_RAY');
  const output = capture();
  await assert.rejects(
    checkAnonymous(async key => fixtures.get(key), output),
    /1\/6/,
  );
  assert.deepEqual(
    output.records.map(r => r.endpoint),
    keys,
  );
  assert.deepEqual(output.records[0], {
    endpoint: 'plugins',
    http: 403,
    media: 'html',
    challenge: true,
    accessPage: false,
    securityPage: true,
    cloudflareCode: 1010,
    passed: false,
    failure: 'contract',
  });
  assert.ok(output.records.slice(1).every(r => r.passed));
  assert.doesNotMatch(
    JSON.stringify(output.records),
    /PRIVATE_|SECRET_|set-cookie|cf-ray/,
  );
});

test('body limits cancel declared, streamed and multibyte overflow without trusting headers', async () => {
  for (const [body, contentLength] of [
    ['short', '65537'],
    ['x'.repeat(65537), '1'],
    ['界'.repeat(22000), null],
  ]) {
    let cancelled = false;
    const headers = {
      'Content-Type': 'application/json',
      'Cache-Control': 'private, no-store',
    };
    if (contentLength) headers['Content-Length'] = contentLength;
    const data = new TextEncoder().encode(body);
    let offset = 0;
    const stream = new globalThis.ReadableStream({
      pull(controller) {
        const next = Math.min(offset + 4096, data.length);
        controller.enqueue(data.slice(offset, next));
        offset = next;
      },
      cancel() {
        cancelled = true;
      },
    });
    const fixtures = responses().set(list, new Response(stream, {headers}));
    const output = capture();
    await assert.rejects(
      checkAnonymous(async key => fixtures.get(key), output),
      /1\/6/,
    );
    assert.equal(output.records[0].failure, 'body_limit');
    assert.equal(output.records.length, 6);
    assert.equal(cancelled, true);
    assert.ok(output.records.slice(1).every(r => r.passed));
  }
});

test('exactly 64 KiB of valid JSON is accepted', async () => {
  const body = JSON.stringify({items: [], total: 0});
  const fixtures = responses().set(
    list,
    new Response(body.padEnd(65536), {
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'private, no-store',
      },
    }),
  );
  const output = capture();
  await checkAnonymous(async key => fixtures.get(key), output);
  assert.ok(output.records.every(r => r.passed));
});

test('deadline covers fetch and a stalled body, and raw request failures stay private', async () => {
  for (const mode of ['fetch', 'body', 'reject']) {
    let aborted = false;
    let cancelled = false;
    const fixtures = responses();
    const output = {...capture(), timeoutMs: 50};
    await assert.rejects(
      checkAnonymous(async (url, options) => {
        if (url !== list) return fixtures.get(url);
        options.signal.addEventListener('abort', () => {
          aborted = true;
        });
        if (mode === 'reject')
          throw new Error('SECRET_TOKEN 192.0.2.1 PRIVATE_RAY');
        if (mode === 'fetch') return new Promise(() => {});
        return new Response(
          new globalThis.ReadableStream({
            cancel() {
              cancelled = true;
            },
          }),
          {headers: {'Content-Type': 'application/json'}},
        );
      }, output),
      /1\/6/,
    );
    assert.equal(aborted, true);
    assert.equal(output.records.length, 6);
    assert.equal(
      output.records[0].failure,
      mode === 'reject' ? 'request' : 'timeout',
    );
    assert.ok(output.records.slice(1).every(r => r.passed));
    if (mode === 'body') assert.equal(cancelled, true);
    assert.doesNotMatch(
      JSON.stringify(output.records),
      /SECRET_TOKEN|192\.0\.2\.1|PRIVATE_RAY/,
    );
  }
});

test('malformed JSON is reported once, remaining probes run, and media is normalized', async () => {
  const fixtures = responses()
    .set(
      list,
      new Response('PRIVATE_INVALID_JSON', {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': 'private, no-store',
        },
      }),
    )
    .set(
      stats,
      new Response('PRIVATE_BODY', {
        headers: {
          'Content-Type': 'application/private-token',
          'Cache-Control': 'private, no-store',
        },
      }),
    );
  const output = capture();
  await assert.rejects(
    checkAnonymous(async key => fixtures.get(key), output),
    /2\/6/,
  );
  assert.equal(output.records[0].failure, 'invalid_json');
  assert.equal(output.records[1].media, 'other');
  assert.equal(output.records.length, 6);
  assert.doesNotMatch(JSON.stringify(output.records), /PRIVATE_|private-token/);
});

test('CLI exits nonzero on a synthetic failure and prints six diagnostic records', () => {
  const bootstrap = `globalThis.fetch = async () => new Response('fixture', {
    status:403, headers:{'Content-Type':'text/html'}
  });`;
  const run = spawnSync(
    process.execPath,
    [
      '--import',
      'data:text/javascript,' + encodeURIComponent(bootstrap),
      fileURLToPath(
        new URL('../../scripts/check-cloudflare-release.mjs', import.meta.url),
      ),
      'smoke',
    ],
    {encoding: 'utf8', timeout: 5000},
  );
  assert.equal(run.error, undefined);
  assert.equal(run.status, 1);
  assert.match(run.stderr, /Anonymous release checks failed: 6\/6/);
  const records = run.stdout
    .trim()
    .split('\n')
    .map(line => JSON.parse(line));
  assert.deepEqual(
    records.map(r => r.endpoint),
    keys,
  );
  assert.ok(records.every(r => !r.passed));
});
