import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {test} from 'node:test';
import {URL} from 'node:url';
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
  await checkAnonymous(async (url, options) => {
    assert.equal(options.headers, undefined);
    assert.equal(options.redirect, 'manual');
    assert.ok(options.signal);
    const response = fixtures.get(url);
    assert.ok(fixtures.delete(url));
    return response;
  });
  assert.equal(fixtures.size, 0);
});

test('reject broken public APIs, challenges and incorrect denial boundaries', async () => {
  const challenge = html(401);
  challenge.headers.set('cf-mitigated', 'challenge');
  for (const [url, response] of [
    [list, html(401)],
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
    await assert.rejects(
      checkAnonymous(async key => fixtures.get(key)),
      /expected|Expected/,
      url,
    );
  }
});
