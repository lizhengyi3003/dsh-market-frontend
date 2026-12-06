import assert from 'node:assert/strict';
import {readdir} from 'node:fs/promises';
import process from 'node:process';
import {createTestServer} from '@cloudflare/test-server';
import {bindings} from 'cf/config';

const assetDirectory = '.cloudflare/output/v1/workers/default/assets';
const files = await readdir(`${assetDirectory}/assets`);
const javascriptAsset = files.find(name => /^index-.+\.js$/.test(name));

assert.ok(
  javascriptAsset,
  'the production build should include its app bundle',
);

const server = createTestServer({
  workers: [
    {
      projectDir: process.cwd(),
      envOverrides: {
        CF_ACCESS_CLIENT_ID: bindings.text('local-test-client-id'),
        CF_ACCESS_CLIENT_SECRET: bindings.text('local-test-client-secret'),
      },
    },
  ],
});

await server.listen();

try {
  const bundlePath = `/assets/${javascriptAsset}`;
  const bundleResponse = await server.fetch(bundlePath);
  assert.equal(bundleResponse.status, 200);
  assert.equal(
    bundleResponse.headers.get('Cache-Control'),
    'public, max-age=31536000, immutable',
  );
  assert.ok(bundleResponse.headers.get('ETag'));

  const bundleHead = await server.fetch(bundlePath, {method: 'HEAD'});
  assert.equal(bundleHead.status, 200);
  assert.equal(await bundleHead.text(), '');

  const notModified = await server.fetch(bundlePath, {
    headers: {'If-None-Match': bundleResponse.headers.get('ETag')},
  });
  assert.equal(notModified.status, 304);

  const missingBundle = await server.fetch('/assets/missing.js');
  assert.equal(missingBundle.status, 404);
  assert.equal(missingBundle.headers.get('Cache-Control'), 'no-store');
  assert.equal(await missingBundle.text(), '');

  const missingPage = await server.fetch('/account', {
    headers: {
      Accept: 'text/html,application/xhtml+xml',
      'Sec-Fetch-Mode': 'navigate',
    },
  });
  assert.equal(missingPage.status, 200);
  assert.match(await missingPage.text(), /<div id="app"><\/div>/);
  assert.equal(missingPage.headers.get('Cache-Control'), 'no-cache');

  const missingNonNavigation = await server.fetch('/account', {
    headers: {Accept: 'application/json'},
  });
  assert.equal(missingNonNavigation.status, 404);
  assert.equal(missingNonNavigation.headers.get('Cache-Control'), 'no-store');

  const hiddenPath = await server.fetch('/.env');
  assert.equal(hiddenPath.status, 404);
  assert.equal(hiddenPath.headers.get('Cache-Control'), null);

  process.stdout.write(
    'Cloudflare Static Assets routing passed: direct bundles, HEAD/304, missing assets, SPA navigation, and hidden paths.\n',
  );
} finally {
  await server.close();
}
