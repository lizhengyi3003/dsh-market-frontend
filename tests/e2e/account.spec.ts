import {expect, test} from '@playwright/test';

const captchaImage = 'data:image/png;base64,aGVsbG8=';

test('registers with a password after the Go slider and one-time email code', async ({
  page,
}) => {
  let sentCode: Record<string, unknown> | undefined;
  let checkedPoint: Record<string, unknown> | undefined;
  let registration: Record<string, unknown> | undefined;

  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({json: {user: null}}),
  );
  await page.route('**/api/v1/auth/options', route =>
    route.fulfill({
      json: {
        emailAvailable: true,
        captchaAvailable: true,
      },
    }),
  );
  await page.route('**/api/v1/identity/captcha', route =>
    route.fulfill({
      json: {
        captchaKey: 'opaque-captcha-key-123456',
        image: captchaImage,
        thumb: captchaImage,
        width: 300,
        height: 220,
        thumbWidth: 60,
        thumbHeight: 60,
      },
    }),
  );
  await page.route('**/api/v1/identity/captcha/check', async route => {
    checkedPoint = route.request().postDataJSON();
    await route.fulfill({json: {passed: true}});
  });
  await page.route('**/api/v1/identity/codes', async route => {
    sentCode = route.request().postDataJSON();
    await route.fulfill({
      json: {
        challengeId: '11111111-1111-4111-8111-111111111111',
        expiresIn: 600,
        retryAfter: 60,
      },
    });
  });
  await page.route('**/api/v1/identity/register', async route => {
    registration = route.request().postDataJSON();
    await route.fulfill({
      json: {
        user: {id: 'new-user', email: 'new@example.com', role: 'user'},
      },
    });
  });

  await page.goto('/account');
  await page.getByRole('button', {name: '创建账户', exact: true}).click();
  const email = page.getByLabel('邮箱地址');
  const registrationPassword = page.getByLabel('设置密码');
  expect((await email.boundingBox())!.y).toBeLessThan(
    (await registrationPassword.boundingBox())!.y,
  );
  await page.getByRole('button', {name: '显示密码'}).first().click();
  await expect(registrationPassword).toHaveAttribute('type', 'text');
  await page.getByRole('button', {name: '隐藏密码'}).first().click();
  await expect(registrationPassword).toHaveAttribute('type', 'password');
  await page.getByLabel('设置密码').fill('correct-horse-battery-staple');
  await page.getByLabel('确认密码').fill('correct-horse-battery-staple');
  await page.getByLabel('邮箱地址').fill('new@example.com');
  await page.getByRole('button', {name: '开始安全验证'}).click();

  const piece = page.getByRole('slider', {name: '拼图块位置'});
  const box = await piece.boundingBox();
  expect(box).not.toBeNull();
  await page.mouse.move(box!.x + 10, box!.y + 10);
  await page.mouse.down();
  await page.mouse.move(box!.x + 106, box!.y + 58, {steps: 5});
  await page.mouse.up();
  await page.getByRole('button', {name: '确认拼图位置'}).click();

  await expect(page.getByLabel('邮箱验证码')).toBeVisible();
  expect(checkedPoint).toMatchObject({
    captchaKey: 'opaque-captcha-key-123456',
  });
  expect(checkedPoint?.x).toBeGreaterThanOrEqual(75);
  expect(checkedPoint?.x).toBeLessThanOrEqual(85);
  expect(checkedPoint?.y).toBeGreaterThanOrEqual(35);
  expect(checkedPoint?.y).toBeLessThanOrEqual(45);
  expect(sentCode).toEqual({
    email: 'new@example.com',
    purpose: 'register',
    captchaKey: 'opaque-captcha-key-123456',
  });
  await page.getByLabel('邮箱验证码').fill('123456');
  await page.getByRole('button', {name: '验证邮箱并继续'}).click();
  await expect(
    page.getByRole('heading', {name: 'new@example.com'}),
  ).toBeVisible();
  expect(registration).toEqual({
    email: 'new@example.com',
    challengeId: '11111111-1111-4111-8111-111111111111',
    code: '123456',
    password: 'correct-horse-battery-staple',
  });
});

test('logs in with the existing email-password session contract', async ({
  page,
}) => {
  let body: Record<string, unknown> | undefined;
  await page.route('**/api/v1/identity/session', route =>
    route.fulfill({json: {user: null}}),
  );
  await page.route('**/api/v1/auth/options', route =>
    route.fulfill({
      json: {
        emailAvailable: true,
        captchaAvailable: true,
      },
    }),
  );
  await page.route('**/api/v1/identity/login', async route => {
    body = route.request().postDataJSON();
    await route.fulfill({
      json: {
        user: {id: 'user-1', email: 'verified@example.com', role: 'user'},
      },
    });
  });

  await page.goto('/account');
  await page.getByLabel('邮箱地址').fill('Verified@example.com');
  const loginPassword = page.getByLabel('密码', {exact: true});
  await loginPassword.fill('existing-account-password');
  const emailPosition = (await page.getByLabel('邮箱地址').boundingBox())!.y;
  const passwordPosition = (await loginPassword.boundingBox())!.y;
  await page.getByRole('button', {name: '显示密码'}).click();
  await expect(loginPassword).toHaveAttribute('type', 'text');
  await page.getByRole('button', {name: '隐藏密码'}).click();
  await expect(loginPassword).toHaveAttribute('type', 'password');
  await page.getByRole('button', {name: '登录', exact: true}).click();
  await expect(
    page.getByRole('heading', {name: 'verified@example.com'}),
  ).toBeVisible();
  expect(emailPosition).toBeLessThan(passwordPosition);
  expect(body).toEqual({
    email: 'verified@example.com',
    password: 'existing-account-password',
  });
});
