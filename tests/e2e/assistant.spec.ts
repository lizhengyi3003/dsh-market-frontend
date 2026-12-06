import {expect, test} from '@playwright/test';

async function signInAsUser(page: import('@playwright/test').Page) {
  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({
      json: {
        user: {id: 'user-1', email: 'verified@example.com', role: 'user'},
      },
    }),
  );
}

test('accepted questions clear the composer and retain selected controls, sources and attribution', async ({
  page,
}) => {
  await signInAsUser(page);
  let body: Record<string, unknown> = {};
  let complete = false;
  await page.route('**/api/v1/agent/runs', async route => {
    body = route.request().postDataJSON();
    await route.fulfill({json: {id: 'controls-test', status: 'queued'}});
  });
  await page.route('**/api/v1/agent/runs/controls-test', route =>
    route.fulfill({
      json: {
        id: 'controls-test',
        ...body,
        status: complete ? 'succeeded' : 'running',
        answer: complete ? '这是来自公开网页的回答。' : null,
        error: null,
        model: 'test-model',
        serviceTier: 'default',
        createdAt: '2026-12-04T14:00:00Z',
        sources: complete
          ? [{title: 'Vue 官方文档', url: 'https://vuejs.org/'}]
          : [],
        calls: [],
      },
    }),
  );
  await page.goto('/assistant');
  await page.getByRole('button', {name: '联网搜索', exact: true}).click();
  await page.getByRole('button', {name: 'Fast', exact: true}).click();
  await page.getByRole('button', {name: '思考深度：轻度'}).click();
  await page
    .getByRole('option', {name: '深度 多一些推敲，适合复杂问题', exact: true})
    .click();
  const input = page.getByLabel('你的问题', {exact: true});
  await input.fill('请查找 Vue 官方发布记录。');
  await page.getByRole('button', {name: '发送问题', exact: true}).click();
  await expect(input).toHaveValue('');
  await expect(page.locator('.user-prompt')).toContainText(
    '请查找 Vue 官方发布记录。',
  );
  await expect(input).toBeDisabled();
  expect(body).toEqual({
    prompt: '请查找 Vue 官方发布记录。',
    webSearch: true,
    fast: true,
    reasoningEffort: 'high',
  });
  complete = true;
  await expect(page.locator('.agent-answer')).toBeVisible();
  await expect(input).toBeEnabled();
  await expect(page.locator('.agent-disclaimer')).toHaveText(
    '内容由AI 生成,请仔细甄别',
  );
  await expect(page.locator('.agent-disclaimer')).toHaveCSS(
    'color',
    'rgb(255, 255, 255)',
  );
  await expect(page.getByRole('link', {name: 'Vue 官方文档'})).toHaveAttribute(
    'href',
    'https://vuejs.org/',
  );
  await expect(page.locator('.assistant-response')).toContainText(
    'Fast 请求已回落标准档',
  );
});

test('a rejected submission preserves the draft', async ({page}) => {
  await signInAsUser(page);
  await page.route('**/api/v1/agent/runs', route =>
    route.fulfill({status: 503, json: {message: '临时无法提交'}}),
  );
  await page.goto('/assistant');
  const input = page.getByLabel('你的问题', {exact: true});
  await input.fill('保留这条草稿');
  await page.getByRole('button', {name: '发送问题', exact: true}).click();
  await expect(page.getByRole('alert')).toHaveText('临时无法提交');
  await expect(input).toHaveValue('保留这条草稿');
});

test('guests see a login gate before they can use the assistant', async ({
  page,
}) => {
  let submissions = 0;
  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({json: {user: null}}),
  );
  await page.route('**/api/v1/agent/runs', route => {
    submissions++;
    return route.fulfill({
      status: 401,
      json: {message: '请先登录账户后使用 AI 助手。'},
    });
  });
  await page.goto('/assistant');
  const gate = page.getByRole('dialog', {name: '请先登录，再使用 AI 助手'});
  await expect(gate).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator('dialog.assistant-login-gate')
        .evaluate(element => element.matches(':modal')),
    )
    .toBe(true);
  await expect(gate.getByRole('link', {name: '登录 / 注册'})).toHaveAttribute(
    'href',
    '/account?redirect=/assistant',
  );
  await expect(page.getByLabel('你的问题', {exact: true})).toHaveCount(0);
  expect(submissions).toBe(0);
  await page.setViewportSize({width: 390, height: 844});
  const box = await page.locator('dialog.assistant-login-gate').boundingBox();
  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

test('the login gate cancel button returns guests to the public market', async ({
  page,
}) => {
  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({json: {user: null}}),
  );
  await page.goto('/assistant');
  await expect(
    page.getByRole('dialog', {name: '请先登录，再使用 AI 助手'}),
  ).toBeVisible();
  await page.getByRole('link', {name: '取消并返回首页'}).click();
  await expect(page).toHaveURL('/');
  await expect(page.getByRole('heading', {name: /让好用的插件/})).toBeVisible();
});

test('Enter sends and Ctrl+Enter inserts a newline without submitting', async ({
  page,
}) => {
  await signInAsUser(page);
  let payload: Record<string, unknown> | undefined;
  await page.route('**/api/v1/agent/runs', async route => {
    payload = route.request().postDataJSON();
    await route.fulfill({json: {id: 'keyboard-test', status: 'queued'}});
  });
  await page.route('**/api/v1/agent/runs/keyboard-test', route =>
    route.fulfill({
      json: {
        id: 'keyboard-test',
        status: 'running',
        answer: null,
        error: null,
        model: 'test-model',
        sources: [],
        calls: [],
      },
    }),
  );
  await page.goto('/assistant');
  const input = page.getByLabel('你的问题', {exact: true});
  await input.fill('第一行');
  await input.press('Control+Enter');
  await expect(input).toHaveValue('第一行\n');
  expect(payload).toBeUndefined();
  await input.type('第二行');
  await input.press('Enter');
  await expect(input).toHaveValue('');
  expect(payload?.prompt).toBe('第一行\n第二行');
});
