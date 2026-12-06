import {expect, test} from '@playwright/test';

for (const viewport of [
  {width: 891, height: 828},
  {width: 390, height: 844},
  {width: 844, height: 390},
]) {
  test(`navigation traps focus, closes with Escape and fits ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.route('**/api/v1/**', route =>
      route.fulfill({status: 401, json: {message: 'Unauthenticated'}}),
    );
    await page.goto('/guide');
    const opener = page.getByRole('button', {name: '打开导航'});
    await opener.click();
    const close = page.getByRole('button', {name: '关闭导航'});
    await expect(close).toBeFocused();
    expect(
      await page
        .locator('.main-shell')
        .evaluate(element => element.hasAttribute('inert')),
    ).toBe(true);
    await page.keyboard.press('Shift+Tab');
    await expect(
      page.getByRole('link', {name: 'DSH MARKET / 飞船'}),
    ).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.getByRole('link', {name: '登录 / 注册'})).toBeFocused();
    const bounds = await page.locator('.sidebar-bottom').boundingBox();
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(viewport.height);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: `test-results/navigation-${viewport.width}x${viewport.height}.png`,
      animations: 'disabled',
    });
    await page.keyboard.press('Escape');
    await expect(opener).toBeFocused();
    expect(
      await page
        .locator('.main-shell')
        .evaluate(element => element.hasAttribute('inert')),
    ).toBe(false);
  });
}
