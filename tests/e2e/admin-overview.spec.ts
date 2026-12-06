import {expect, test, type Page} from '@playwright/test';
import type {AdminOverview} from '../../src/api/admin-overview';

const permissions = [
  'sources.read',
  'sources.manage',
  'sync.read',
  'sync.run',
  'cache.read',
  'cache.manage',
  'users.manage',
  'audit.read',
];
const sample: AdminOverview = {
  generatedAt: '2026-12-06T02:00:00.000Z',
  windowStartedAt: '2026-12-05T02:00:00.000Z',
  catalog: {
    plugins: 148,
    versions: 907,
    sources: 2,
    lastSuccessfulAt: '2026-12-06T01:00:00.000Z',
    dshVersion: '0.2.2-rc.5',
  },
  sources: {
    total: 2,
    enabled: 2,
    pending: 1,
    items: [
      {
        id: 'source-1',
        name: '公开插件索引',
        kind: 'index',
        enabled: true,
        plugins: 148,
        lastSuccessfulAt: '2026-12-06T01:00:00.000Z',
        latestStatus: 'failed',
      },
    ],
  },
  sync: {
    running: 2,
    queued: 3,
    succeeded24h: 8,
    failed24h: 1,
    interrupted24h: 1,
    successRate24h: 80,
    items: [
      {
        id: 'task-1',
        sourceName: '公开插件索引',
        status: 'failed',
        processed: 8,
        total: 10,
        createdAt: '2026-12-06T01:50:00.000Z',
        finishedAt: '2026-12-06T01:51:00.000Z',
      },
    ],
  },
  cache: {
    ready: 105,
    failed: 1,
    queued: 1,
    downloading: 2,
    usedBytes: '900',
    maxBytes: 1000,
    hits: 240,
  },
  users: {total: 12, administrators: 2, registered24h: 1},
  audit: {
    items: [
      {
        id: 'audit-1',
        action: 'admin.login',
        outcome: 'success',
        createdAt: '2026-12-06T01:58:00.000Z',
        actor: {email: 'admin@example.com'},
      },
    ],
  },
};

async function setup(
  page: Page,
  response: AdminOverview = sample,
  granted = permissions,
) {
  const state = {status: 200, signedIn: true, response};
  const writes: string[] = [];
  await page.route('**/api/v1/**', async route => {
    const request = route.request();
    if (request.method() !== 'GET') writes.push(request.url());
    const path = new URL(request.url()).pathname;
    if (path === '/api/v1/auth/session')
      return route.fulfill({
        status: state.signedIn ? 200 : 401,
        json: state.signedIn
          ? {
              authenticated: true,
              user: {id: 'overview-admin', email: 'admin@example.com'},
              permissions: granted,
            }
          : {message: '会话已过期'},
      });
    if (path === '/api/v1/identity/session')
      return route.fulfill({json: {user: null}});
    if (path === '/api/v1/auth/options')
      return route.fulfill({
        json: {emailAvailable: true, captchaAvailable: true},
      });
    if (path === '/api/v1/admin/overview')
      return route.fulfill({
        status: state.status,
        json: state.status === 200 ? state.response : {message: '概览暂不可用'},
      });
    return route.fulfill({status: 404, json: {message: 'Unexpected endpoint'}});
  });
  return {state, writes};
}

test('shows aggregate metrics, actionable notices and recent operational records without writes', async ({
  page,
}) => {
  const {writes} = await setup(page);
  await page.goto('/admin');
  await expect(
    page.getByRole('heading', {name: '管理概览', exact: true}),
  ).toBeVisible();
  await expect(page.locator('.overview-metric')).toHaveCount(4);
  await expect(
    page.locator('.overview-metric').filter({hasText: '目录插件'}),
  ).toContainText('148');
  await expect(
    page.locator('.overview-metric').filter({hasText: '已验证缓存'}),
  ).toContainText('105');
  await expect(page.locator('.overview-notice')).toHaveCount(4);
  await expect(
    page.getByRole('heading', {name: '最近同步', exact: true}),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {name: '最近管理操作', exact: true}),
  ).toBeVisible();
  await expect(page.getByText('80%', {exact: true})).toBeVisible();
  await page.screenshot({
    path: 'test-results/admin-overview-desktop.png',
    fullPage: true,
    animations: 'disabled',
  });
  for (const width of [891, 390]) {
    await page.setViewportSize({width, height: 844});
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/admin-overview-${width}.png`,
      fullPage: true,
      animations: 'disabled',
    });
  }
  expect(writes).toEqual([]);
});

test('renders only the data and shortcuts available to an operator', async ({
  page,
}) => {
  await setup(page, {...sample, users: null, audit: null}, [
    'sources.read',
    'sync.read',
    'sync.run',
    'cache.read',
    'cache.manage',
  ]);
  await page.goto('/admin');
  await expect(page.locator('.overview-metric')).toHaveCount(3);
  await expect(page.getByText('注册用户', {exact: true})).toHaveCount(0);
  await expect(
    page.getByRole('heading', {name: '最近管理操作', exact: true}),
  ).toHaveCount(0);
  await expect(page.locator('.overview-shortcuts a')).toHaveCount(2);
});

test('preserves and labels stale data on a failed refresh, then hides it on access denial', async ({
  page,
}) => {
  const {state} = await setup(page);
  await page.goto('/admin');
  await expect(page.locator('.overview-metric')).toHaveCount(4);
  state.status = 503;
  await page.getByRole('button', {name: '刷新概览'}).click();
  await expect(page.getByRole('alert')).toContainText('刷新失败');
  await expect(page.locator('.overview-metric').first()).toContainText('148');
  state.status = 403;
  await page.getByRole('button', {name: '刷新概览'}).click();
  await expect(
    page.getByRole('heading', {name: '暂时无法获取数据'}),
  ).toBeVisible();
  await expect(page.locator('.overview-metric')).toHaveCount(0);
});

test('returns an expired management session to login without displaying cached operational data', async ({
  page,
}) => {
  const {state} = await setup(page);
  await page.goto('/admin');
  await expect(page.locator('.overview-metric')).toHaveCount(4);
  state.signedIn = false;
  state.status = 401;
  await page.getByRole('button', {name: '刷新概览'}).click();
  await expect(page).toHaveURL(/\/admin\/login/);
  expect(new URL(page.url()).searchParams.get('redirect')).toBe('/admin');
  await expect(page.getByRole('heading', {name: '进入管理后台'})).toBeVisible();
  await expect(page.locator('.overview-metric')).toHaveCount(0);
});

test('distinguishes empty operational data from a successful synchronization history', async ({
  page,
}) => {
  await setup(page, {
    ...sample,
    sources: {total: 0, enabled: 0, pending: 0, items: []},
    sync: {
      running: 0,
      queued: 0,
      succeeded24h: 0,
      failed24h: 0,
      interrupted24h: 0,
      successRate24h: null,
      items: [],
    },
    cache: {
      ready: 0,
      failed: 0,
      queued: 0,
      downloading: 0,
      usedBytes: '0',
      maxBytes: 1000,
      hits: 0,
    },
    audit: {items: []},
  });
  await page.goto('/admin');
  await expect(page.getByText('暂无完成任务', {exact: true})).toBeVisible();
  await expect(
    page.getByRole('heading', {name: '尚未添加数据来源'}),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', {name: '还没有同步任务'}),
  ).toBeVisible();
  await expect(page.getByText('100%', {exact: true})).toHaveCount(0);
});
