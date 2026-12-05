import {expect, test} from '@playwright/test';

test('search, pagination, detail and no-match states use real catalog data', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await expect(page.locator('.plugin-card')).toHaveCount(12);
  await page.getByRole('button', {name: '下一页', exact: true}).click();
  await expect(page).toHaveURL(/page=2/);
  await expect(page.locator('.plugin-card')).toHaveCount(12);
  await page.getByRole('searchbox', {name: '搜索插件'}).fill('calculator');
  await page.getByRole('button', {name: '搜索', exact: true}).click();
  await expect(page.locator('.plugin-card')).toHaveCount(2);
  await page.locator('.card-title').first().click();
  await expect(
    page.getByRole('heading', {name: '版本与安装来源'}),
  ).toBeVisible();
  await expect(page.locator('.version-row')).not.toHaveCount(0);
  await page.goto('/?keyword=no-such-plugin-zzzz');
  await expect(
    page.getByRole('heading', {name: '没有找到匹配的插件'}),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('tag and source filters persist in the URL and comparison shows real sources', async ({
  page,
}) => {
  await page.goto('/?keyword=calculator');
  await expect(page.locator('.plugin-card')).toHaveCount(2);
  await page.locator('.compare-button').nth(0).click();
  await page.locator('.compare-button').nth(1).click();
  await page.getByRole('link', {name: '比较插件', exact: true}).click();
  await expect(page.locator('.comparison-card')).toHaveCount(2);
  await expect(
    page.locator('.comparison-card').filter({hasText: 'npm · DSH Calculator'}),
  ).toHaveCount(1);
  await page.goto('/?tag=calculator&keyword=calculator');
  await expect(page.locator('.plugin-card').first()).toBeVisible();
  await expect(page.getByText('当前筛选')).toBeVisible();
});

test('mobile navigation and core pages do not overflow', async ({page}) => {
  await page.setViewportSize({width: 390, height: 844});
  await page.goto('/');
  await expect(page.locator('.plugin-card').first()).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.getByRole('button', {name: '打开导航'}).click();
  await page
    .getByRole('navigation')
    .getByRole('link', {name: '目录状态'})
    .click();
  await expect(
    page.getByRole('heading', {name: '目录状态', exact: true}),
  ).toBeVisible();
  await page.goto('/cache');
  await expect(page.getByRole('heading', {name: /让好用的插件/})).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.goto('/guide');
  await expect(
    page.getByRole('heading', {name: '把发现，带进 DSH。'}),
  ).toBeVisible();
  await page.goto('/does-not-exist');
  await expect(
    page.getByRole('heading', {name: '这里还没有新的发现。'}),
  ).toBeVisible();
});

test('administrator bootstrap uses an API session and keeps its password out of browser storage', async ({
  page,
}) => {
  let sessionIssued = false;
  let loginBody: Record<string, unknown> = {};
  await page.route('**/api/v1/auth/options', route =>
    route.fulfill({
      json: {
        emailAvailable: true,
        captchaAvailable: true,
        adminEmailRequired: false,
      },
    }),
  );
  await page.route('**/api/v1/auth/session', route =>
    route.fulfill({
      status: sessionIssued ? 200 : 401,
      json: sessionIssued
        ? {
            authenticated: true,
            bootstrap: true,
            user: null,
            permissions: ['users.manage'],
          }
        : {message: 'unauthenticated'},
    }),
  );
  await page.route('**/api/v1/auth/login', async route => {
    loginBody = route.request().postDataJSON();
    sessionIssued = true;
    await route.fulfill({json: {authenticated: true}});
  });
  await page.route('**/api/v1/admin/users**', route =>
    route.fulfill({json: {items: [], total: 0, page: 1, pages: 0}}),
  );
  await page.goto('/admin');
  await page
    .getByLabel('首次设置引导密码')
    .fill('test-only-bootstrap-password');
  await page.getByRole('button', {name: '登录控制台', exact: true}).click();
  await expect(page.getByRole('heading', {name: '管理概览'})).toBeVisible();
  expect(loginBody).toEqual({password: 'test-only-bootstrap-password'});
  expect(await page.evaluate(() => Object.keys(localStorage).length)).toBe(0);
});

test('market visitors cannot navigate to or query private operations data', async ({
  page,
}) => {
  await page.goto('/');
  const navigation = page.getByRole('navigation', {name: '市场导航'});
  await expect(navigation.getByRole('link', {name: '同步任务'})).toHaveCount(0);
  await expect(navigation.getByRole('link', {name: '文件缓存'})).toHaveCount(0);
  const sync = await page.request.get('/api/v1/admin/sync/status');
  const cache = await page.request.get('/api/v1/admin/cache');
  expect(sync.status()).toBe(401);
  expect(cache.status()).toBe(401);
});
