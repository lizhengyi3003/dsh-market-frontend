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

test('changing a catalog filter keeps the current scroll position', async ({
  page,
}) => {
  await page.route('**/api/v1/plugins*', route =>
    route.fulfill({
      json: {
        items: [],
        total: 0,
        page: 1,
        pageSize: 12,
        pages: 1,
        dshVersion: '0.2.2',
      },
    }),
  );
  await page.route('**/api/v1/stats', route =>
    route.fulfill({
      json: {
        plugins: 0,
        versions: 0,
        sources: 0,
        lastSuccessfulAt: null,
        dshVersion: '0.2.2',
      },
    }),
  );
  await page.route('**/api/v1/tags', route =>
    route.fulfill({
      json: [
        {tag: 'install-verified', count: 300},
        {tag: 'risk-low', count: 300},
      ],
    }),
  );
  await page.route('**/api/v1/sources', route => route.fulfill({json: []}));
  await page.route('**/api/v1/auth/session', route =>
    route.fulfill({status: 401, json: {message: 'unauthenticated'}}),
  );
  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({status: 401, json: {message: 'unauthenticated'}}),
  );

  await page.goto('/?tag=install-verified');
  const filter = page.getByRole('button', {name: /risk-low/});
  await expect(filter).toBeVisible();
  await filter.scrollIntoViewIfNeeded();
  const scrollBefore = await page.evaluate(() => window.scrollY);
  expect(scrollBefore).toBeGreaterThan(0);

  await filter.click();
  await expect(page).toHaveURL(/tag=risk-low/);
  await expect
    .poll(() => page.evaluate(() => window.scrollY))
    .toBe(scrollBefore);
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

test('administrator login has no public bootstrap or role-promotion path', async ({
  page,
}) => {
  await page.route('**/api/v1/auth/options', route =>
    route.fulfill({
      json: {
        emailAvailable: true,
        captchaAvailable: true,
      },
    }),
  );
  await page.route('**/api/v1/auth/session', route =>
    route.fulfill({status: 401, json: {message: 'unauthenticated'}}),
  );
  await page.route('**/api/v1/identity/captcha', route =>
    route.fulfill({
      json: {
        captchaKey: 'opaque-captcha-key-123456',
        image: 'data:image/png;base64,aGVsbG8=',
        thumb: 'data:image/png;base64,aGVsbG8=',
        width: 300,
        height: 220,
        thumbWidth: 60,
        thumbHeight: 60,
      },
    }),
  );
  await page.goto('/admin/login');
  const email = page.getByLabel('邮箱地址');
  const password = page.getByLabel('管理员账号密码');
  await expect(email).toBeVisible();
  await expect(password).toBeVisible();
  expect((await email.boundingBox())!.y).toBeLessThan(
    (await password.boundingBox())!.y,
  );
  await page.getByRole('button', {name: '显示密码'}).click();
  await expect(password).toHaveAttribute('type', 'text');
  await page.getByRole('button', {name: '隐藏密码'}).click();
  await expect(password).toHaveAttribute('type', 'password');
  const captchaButton = page.getByRole('button', {name: '开始安全验证'});
  await expect(captchaButton).toBeDisabled();
  await email.fill('admin@example.test');
  await password.fill('temporary-browser-test-password');
  await expect(captchaButton).toBeEnabled();
  await expect(page.getByText(/首次设置|引导密码|提升为管理员/)).toHaveCount(0);
  await expect(
    page.getByRole('button', {name: '验证并进入管理后台'}),
  ).toHaveCount(0);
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
