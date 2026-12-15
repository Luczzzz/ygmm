import { test, expect } from '@playwright/test';

export const password = process.env.ACCEPTANCE_PASSWORD || 'Demo123!';
export const run = `验收${Date.now().toString(36)}`;
export const adminPath = path => `/admin/business/${path}`;
export const future = (ms = 86_400_000) => new Date(Date.now() + ms).toISOString();
export function localDate(value) {
  const date = new Date(value);
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,'0')}-${String(date.getDate()).padStart(2,'0')} ${String(date.getHours()).padStart(2,'0')}:${String(date.getMinutes()).padStart(2,'0')}:${String(date.getSeconds()).padStart(2,'0')}`;
}

export async function login(browser, baseURL, role, entry = 'admin') {
  const context = await browser.newContext({ baseURL, ignoreHTTPSErrors: true, permissions: [], viewport: entry === 'h5' ? { width: 390, height: 844 } : { width: 1920, height: 1080 } });
  const originalClose = context.close.bind(context);
  context.close = async () => {
    const info = test.info();
    for (const [index, openPage] of context.pages().entries()) {
      const screenshot = info.outputPath(`${role}-${entry}-${index}.png`);
      await openPage.screenshot({ path: screenshot, fullPage: true }).then(() => info.attach(`${role}-${entry}-${index}`, { path: screenshot, contentType: 'image/png' })).catch(() => {});
    }
    await originalClose();
  };
  const page = await context.newPage();
  try {
  await page.goto(`/${entry}/${entry === 'screen' ? '' : 'login'}`);
  await page.getByLabel('账号', { exact: true }).fill(role);
  await page.getByLabel('密码', { exact: true }).fill(password);
  await page.getByRole('button', { name: entry === 'admin' ? '登 录' : entry === 'screen' ? '登录大屏' : '登录', exact: true }).click();
  if (entry === 'screen') await expect(page.locator('#screenLogin')).toBeHidden();
  else await expect(page).not.toHaveURL(/\/login(?:[?#]|$)/);
  return { context, page };
  } catch (error) { await context.close(); throw error; }
}

// Element Plus exposes user-facing labels but some groups have no native control label.
const ownerPage = scope => typeof scope.page === 'function' ? scope.page() : scope;
export const formItem = (scope, label) => scope.locator('.el-form-item').filter({ has: ownerPage(scope).locator('.el-form-item__label', { hasText: new RegExp(`^${label}$`) }) });
export async function select(scope, label, option) {
  await formItem(scope, label).locator('.el-select__wrapper').click();
  await ownerPage(scope).getByRole('option', { name: option, exact: typeof option === 'string' }).last().click();
  await formItem(scope, label).getByRole('combobox').press('Escape');
}
export async function field(scope, label, value) {
  await formItem(scope, label).locator('input,textarea').first().fill(String(value));
}
export async function dateField(scope, label, value) {
  const input = formItem(scope, label).getByRole('combobox');
  await input.fill(localDate(value));
  await input.press('Enter');
  await input.press('Tab');
}

export async function createPerson(page, name, { twoTopics = false } = {}) {
  await page.goto(adminPath('persons'));
  await page.getByRole('button', { name: '新增档案', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '新增档案', exact: true });
  await field(dialog, '姓名', name);
  await select(dialog, '性别', '女');
  await field(dialog, '联系电话', '13800009991');
  await field(dialog, '所在地区', `${run}虚构片区`);
  await select(dialog, '责任单位', /城关/);
  await select(dialog, '责任民警', /\(officer\)$/);
  await dialog.locator('label.el-checkbox').filter({ hasText: /^防性侵$/ }).click();
  if (twoTopics) await dialog.locator('label.el-checkbox').filter({ hasText: /^其他$/ }).click();
  for (const [topic, categories] of [['防性侵', twoTopics ? ['虚构分类甲', '虚构分类乙'] : ['虚构分类甲']], ...(twoTopics ? [['其他', ['虚构分类丙']]] : [])]) {
    const input = formItem(dialog, `${topic}分类`).getByRole('combobox');
    for (const category of categories) {
      await input.fill(category);
      await page.getByRole('option', { name: category, exact: true }).click();
      await expect(formItem(dialog, `${topic}分类`).locator('.el-tag').filter({ hasText: category })).toBeVisible();
    }
    await input.press('Escape');
  }
  await dialog.getByRole('button', { name: '保存档案', exact: true }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByRole('row').filter({ hasText: name })).toHaveCount(1);
}

export async function registerValidAlert(page, name, key, occurred = new Date(Date.now()-60_000).toISOString()) {
  await page.goto(adminPath('alerts'));
  await page.getByRole('button', { name: '登记预警', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: '登记预警', exact: true });
  await select(dialog, '关联档案', new RegExp(name));
  await select(dialog, '业务专题', '防性侵');
  await dateField(dialog, '发生时间', occurred);
  await field(dialog, '来源编号', key);
  await field(dialog, '情况说明', `${key}，仅用于虚构浏览器验收`);
  await dialog.getByRole('button', { name: '保存为待核查', exact: true }).click();
  await expect(dialog).toBeHidden();
  const drawer = page.getByRole('dialog', { name: '预警详情与人工核查' });
  await select(drawer, '核查结论', '有效，需处置');
  await drawer.getByRole('button', { name: '保存核查结论', exact: true }).click();
  await expect(drawer.getByRole('button', { name: '下发主处置任务', exact: true })).toBeVisible();
  await page.goto(adminPath('alerts'));
  await expect(page.getByRole('row').filter({ hasText: name })).toContainText('有效');
}

export async function dispatch(page, names, title, { alerts = false, station = false, deadline = future() } = {}) {
  await page.goto(adminPath(alerts ? 'alerts' : 'persons'));
  for (const name of names) await page.getByRole('row').filter({ hasText: name }).locator('label.el-checkbox').click();
  await page.getByRole('button', { name: alerts ? '下发所选有效预警' : '下发所选档案任务', exact: true }).click();
  const dialog = page.getByRole('dialog', { name: alerts ? '下发预警主处置任务' : '从档案下发任务', exact: true });
  await field(dialog, '清单名称', title);
  if (station) await dialog.locator('label.el-radio').filter({ hasText: '按所属派出所下发（所负责人分配并审核）' }).click();
  else for (const name of names) await select(dialog, name, /\(officer\)$/);
  await field(dialog, '办理要求', `${title}，请记录虚构核查结果`);
  await dateField(dialog, '截止时间', deadline);
  await dialog.getByRole('button', { name: `确认下发 ${names.length} 条`, exact: true }).click();
  await expect(dialog).toBeHidden();
}

export async function openTask(page, name, title) {
  await page.goto(adminPath('lists'));
  const row = page.getByRole('row').filter({ hasText: name }).filter({ hasText: title });
  await expect(row).toHaveCount(1);
  await row.getByRole('button', { name: new RegExp(name) }).click();
  await expect(page).toHaveURL(/\/business\/tasks\//);
  await expect(page.getByRole('heading', { name: new RegExp(name) })).toBeVisible();
  return decodeURIComponent(new URL(page.url()).pathname.split('/').at(-1));
}
export const adminStatus = (page, value) => page.locator('.business-page .el-space .el-tag__content').filter({ hasText: new RegExp(`^${value}$`) });
export async function assign(page, name, title, officer) {
  const id = await openTask(page, name, title);
  await expect(adminStatus(page, '待分配')).toBeVisible();
  await select(page, '责任民警', new RegExp(`\\(${officer}\\)$`));
  await page.getByRole('button', { name: '确认分配', exact: true }).click();
  await expect(adminStatus(page, '待签收')).toBeVisible();
  return id;
}
export async function h5Submit(page, id, content, { sign = true, validate = false } = {}) {
  await page.goto(`/h5/tasks/${id}`);
  if (sign) {
    await page.getByRole('button', { name: '签收任务', exact: true }).click();
    await expect(page.getByText('待反馈', { exact: true })).toBeVisible();
  }
  await page.getByRole('button', { name: /填写处置反馈|补充并重新提交/ }).click();
  if (validate) {
    await page.getByLabel('处置时间', { exact: true }).fill('');
    await page.getByRole('button', { name: '提交审核', exact: true }).click();
    for (const message of ['请填写处置时间', '请选择处置方式', '请选择处置结果', '请填写具体反馈', '请选择是否需要后续跟进']) await expect(page.getByRole('alert').filter({ hasText: message })).toBeVisible();
  }
  await page.getByLabel('处置时间', { exact: true }).fill(localDate(new Date(Date.now()-60_000)).replace(' ', 'T'));
  await page.getByLabel('处置方式', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('处置结果', { exact: true }).selectOption({ index: 1 });
  await page.getByLabel('具体反馈', { exact: true }).fill(content);
  await page.getByRole('radio', { name: '否', exact: true }).check();
  await page.getByRole('button', { name: '提交审核', exact: true }).click();
  await expect(page.getByText('待审核', { exact: true })).toBeVisible();
  await expect(page.getByText(content, { exact: true })).toBeVisible();
}
export async function review(page, id, reason = null) {
  await page.goto(adminPath(`tasks/${id}`));
  await expect(adminStatus(page, '待审核')).toBeVisible();
  if (reason) await field(page, '审核意见', reason);
  await page.getByRole('button', { name: reason ? '退回补充' : '通过并办结', exact: true }).click();
  await expect(adminStatus(page, reason ? '已退回' : '已办结')).toBeVisible();
}
export async function completion(page, title, percentage) {
  await page.goto(adminPath('lists'));
  await page.getByText('查看清单及派出所进度', { exact: true }).click();
  await expect(page.getByRole('row').filter({ hasText: title }).filter({ has: page.getByRole('button', { name: title, exact: true }) }).getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(percentage));
}
export const metric = (page, key) => page.locator(`[data-metric="${key}"]:visible`).first();
export async function metrics(page, values, { refresh = false } = {}) {
  await page.bringToFront(); // Observe the display as a user would; avoid background-tab timer throttling.
  if (refresh) await page.reload();
  for (const [key, value] of Object.entries(values)) await expect(metric(page, key)).toHaveText(String(value), { timeout: 40_000 });
}
export async function detailCount(page, key, total) {
  await metric(page, key).click();
  await expect(page.locator('#dmCnt')).toHaveText(`${total} 条`);
  if (total) {
    await expect(page.locator('#dmBody tr')).toHaveCount(total);
    await expect(page.locator('#dmBody')).not.toContainText('13800009991');
    await expect(page.locator('#dmBody')).toContainText(/[＊*]/);
  } else await expect(page.locator('#dmBody')).toContainText('暂无记录');
  await page.getByRole('button', { name: '关闭明细', exact: true }).click();
}

// Fixture setup only. Product results are always asserted through browser pages.
export async function fixtureApi(request) {
  const response = await request.post('/api/login', { data: { username: 'county', password } });
  const session = await response.json();
  expect(response.ok(), 'Fixture login must reach the real backend').toBeTruthy();
  expect(session.code).toBe(200);
  const headers = { Authorization: `Bearer ${session.token}` };
  return async (path, data, method = 'POST') => {
    const result = await request.fetch(`/api${path}`, { method, headers, ...(data === undefined ? {} : { data }) });
    const body = await result.json();
    expect(result.ok(), `${method} ${path}: ${JSON.stringify(body)}`).toBeTruthy();
    if (body.code !== undefined) expect(body.code).toBe(200);
    return body.data ?? body;
  };
}
export const fixturePerson = name => ({ name, birth_year: 2012, gender: '女', phone: '13800009991', home_area: `${run}虚构片区`, department_id: 'station_a', officer_id: 'officer-user', topic_categories: { 防性侵: ['虚构分类甲'] }, local_household: true });
export async function fixtureTask(api, name, title, { station = false, deadline = future() } = {}) {
  const person = await api('/persons', fixturePerson(name));
  const list = await api('/task-lists', { title, items: [{ person_id: person.id, task_type: 'visit', dispatch_path: station ? 'station' : 'direct', department_id: 'station_a', officer_id: station ? null : 'officer-user', requirements: title, deadline }] });
  return list.task_ids[0];
}
