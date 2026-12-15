import { test, expect } from "@playwright/test";

// Public browser seam agreed in #91: visible navigation and role boundaries.
// Run against the actual isolated Java demo, never stub business responses.
const county = {
  username: process.env.COUNTY_USER || "county",
  password: process.env.DEMO_PASSWORD || "Demo123!",
};
async function login(page, account = county) {
  await page.goto("login");
  await page.getByPlaceholder("账号", { exact: true }).fill(account.username);
  await page.getByPlaceholder("密码", { exact: true }).fill(account.password);
  await page.getByRole("button", { name: "登 录", exact: true }).click();
  await expect(page).not.toHaveURL(/\/login(?:\?|$)/);
  await expect(
    page.getByText("演示环境 · 全部为虚构数据", { exact: true }),
  ).toBeVisible();
}
test("县局可进入真实人员档案并关联多个专题分类", async ({ page }) => {
  await login(page);
  await page.goto("business/persons");
  await page.getByRole("button", { name: "新增档案", exact: true }).click();
  await expect(page.getByLabel("姓名", { exact: true })).toBeVisible();
  await expect(
    page.getByText("各专题分别维护分类", { exact: false }),
  ).toBeVisible();
});

test('若依真实登录页面在 admin 子路径显示演示标识', async ({ page }) => {
  await page.goto('login')
  await expect(page.getByRole('heading', { name: '阳光沐苗管理端' })).toBeVisible()
  await expect(page.getByPlaceholder('账号', { exact: true })).toBeVisible()
  await expect(page.getByPlaceholder('密码', { exact: true })).toBeVisible()
  await expect(page.getByText('演示环境 · 全部为虚构数据', { exact: true })).toBeVisible()
})
