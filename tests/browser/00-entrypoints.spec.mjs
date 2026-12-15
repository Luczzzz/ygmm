import { test, expect } from '@playwright/test';

for (const entry of ['admin', 'h5', 'screen']) {
  test(`${entry}: deployed HTTPS entry shows demonstration identity and supports refresh`, async ({ page }) => {
    await page.goto(`/${entry}/`);
    await expect(page.getByText(/演示环境|演示系统|演示数据|虚构数据/).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText(/演示环境|演示系统|演示数据|虚构数据/).first()).toBeVisible();
  });
}
