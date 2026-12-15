import { test, expect } from '@playwright/test';
import { workbook } from './xlsx.mjs';
import { login, run, adminPath, createPerson, select, field, openTask, h5Submit, review, metrics, metric, detailCount, fixtureApi, fixturePerson, fixtureTask, future, adminStatus } from './helpers.mjs';

async function sessionsFor(browser, baseURL, roles, body) {
  const sessions = [];
  try {
    const pages = {};
    for (const [key, role, entry] of roles) { const s = await login(browser, baseURL, role, entry); sessions.push(s); pages[key] = s.page; }
    await body(pages);
  } finally { await Promise.all(sessions.map(s => s.context.close())); }
}
async function screenBaseline(page) {
  await page.locator('#screenAll').click();
  await expect(metric(page, 'annual_valid')).toHaveText(/^\d[\d,]*$/);
  const values = {};
  for (const key of ['annual_valid', 'annual_completed', 'pending', 'visits', 'people']) values[key] = Number((await metric(page, key).innerText()).replaceAll(',', ''));
  return values;
}

test('E: multi-topic person counts once per scope; duplicate XLSX reports line and preserves original', async ({ browser, baseURL }) => {
  await sessionsFor(browser, baseURL, [['county','county','admin'], ['screen','screen','screen']], async ({ county, screen }) => {
    const before = await screenBaseline(screen);
    await screen.locator('#sideTabs [data-d="sex"]').click();
    await expect(metric(screen, 'people')).toHaveText(/^\d[\d,]*$/);
    const sexBefore = Number((await metric(screen, 'people').innerText()).replaceAll(',', ''));
    await screen.locator('#sideTabs [data-d="other"]').click();
    await expect(metric(screen, 'people')).toHaveText(/^\d[\d,]*$/);
    const otherBefore = Number((await metric(screen, 'people').innerText()).replaceAll(',', ''));
    const name = `${run}一人两专题`;
    await createPerson(county, name, { twoTopics: true });
    await screen.locator('#screenAll').click();
    await metrics(screen, { people: before.people + 1 });
    await screen.locator('#sideTabs [data-d="sex"]').click();
    await metrics(screen, { people: sexBefore + 1 });
    await screen.locator('#sideTabs [data-d="other"]').click();
    await metrics(screen, { people: otherBefore + 1 });
    await county.goto(adminPath('persons'));
    const download = county.waitForEvent('download');
    await county.getByRole('button', { name: '下载档案 XLSX 模板', exact: true }).click();
    expect((await download).suggestedFilename()).toMatch(/\.xlsx$/);
    await county.getByLabel('导入档案 XLSX', { exact: true }).setInputFiles({
      name: `${run}-duplicate.xlsx`, mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      buffer: workbook([
        ['姓名','出生年份','性别','联系电话','所在地区','责任单位','责任民警账号','业务专题','分类'],
        [name,'2012','男','13900008882','不应覆盖的虚构地区','station_a','officer','防性侵','不应覆盖分类'],
      ]),
    });
    const drawer = county.getByRole('dialog', { name: '档案导入批次', exact: true });
    await expect(drawer).toContainText('新增 0 / 跳过 1');
    await expect(drawer).toContainText('操作人：');
    await expect(drawer).toContainText(`${run}-duplicate.xlsx`);
    const row = drawer.getByRole('row').filter({ hasText: /疑似重复|重复档案/ });
    await expect(row).toContainText('2');
    await expect(row).toContainText(/原档案未覆盖|原记录未覆盖/);
    await county.goto(adminPath('persons'));
    const original = county.getByRole('row').filter({ hasText: name });
    await expect(original).toHaveCount(1);
    await expect(original).toContainText(`${run}虚构片区`);
    await expect(original).toContainText('虚构分类甲');
    await expect(original).toContainText('虚构分类乙');
    await expect(original).toContainText('虚构分类丙');
    await expect(original).not.toContainText('不应覆盖');
    await original.getByRole('button', { name: '详情', exact: true }).click();
    const detail = county.getByRole('dialog', { name: '人员档案详情', exact: true });
    await expect(detail).toContainText('女');
    await screen.locator('#screenAll').click();
    await metrics(screen, { people: before.people + 1 });
    for (const [topic, count] of [['sex',sexBefore+1], ['other',otherBefore+1]]) {
      await screen.locator(`#sideTabs [data-d="${topic}"]`).click();
      await metrics(screen, { people: count });
    }
    for (const topic of ['crime','sui']) {
      await screen.locator(`#sideTabs [data-d="${topic}"]`).click();
      await expect(screen.locator(`#sideTabs [data-d="${topic}"]`)).toHaveAttribute('aria-selected','true');
      await expect(metric(screen, 'people')).toHaveText(/^\d[\d,]*$/);
    }
  });
});

test('F: non-assignee, screen and self-review attempts cannot expose or change another task', async ({ browser, baseURL, request }) => {
  const api = await fixtureApi(request);
  const name = `${run}权限隔离`, title = `${run}权限清单`;
  const id = await fixtureTask(api, name, title);
  await sessionsFor(browser, baseURL, [['county','county','admin'], ['other','officer3','h5'], ['officer','officer','h5'], ['screen','screen','screen'], ['screenAdmin','screen','admin'], ['screenH5','screen','h5'], ['sysadmin','sysadmin','admin']], async ({ county, other, officer, screen, screenAdmin, screenH5, sysadmin }) => {
    const before = await screenBaseline(screen);
    await other.goto(`/h5/tasks/${id}`);
    await expect(other.getByRole('heading', { name: '任务暂不可查看', exact: true })).toBeVisible();
    await expect(other.locator('body')).not.toContainText(name);
    await expect(other.getByRole('button', { name: '签收任务', exact: true })).toHaveCount(0);
    await other.goto(`/h5/tasks/${id}/feedback`);
    await expect(other.getByRole('alert')).toContainText(/无权|不存在/);
    await expect(other.getByRole('button', { name: '提交审核', exact: true })).toHaveCount(0);
    await screenAdmin.goto(adminPath(`tasks/${id}`));
    await expect(screenAdmin).not.toHaveURL(new RegExp(`/business/tasks/${id}$`));
    await expect(screenAdmin.locator('body')).not.toContainText(name);
    await expect(screenAdmin.getByRole('button', { name: /签收任务|提交审核|通过并办结/ })).toHaveCount(0);
    await screenH5.goto(`/h5/tasks/${id}/feedback`);
    await expect(screenH5).toHaveURL(/\/h5\/profile$/);
    await expect(screenH5.getByRole('alert')).toContainText('仅供责任民警使用');
    await expect(screenH5.getByRole('button', { name: /签收任务|提交审核|通过并办结/ })).toHaveCount(0);
    await sysadmin.goto(adminPath(`tasks/${id}`));
    await expect(sysadmin).not.toHaveURL(new RegExp(`/business/tasks/${id}$`));
    await expect(sysadmin.locator('body')).not.toContainText(name);
    await h5Submit(officer, id, `${run}本人提交不得自审`);
    // A second UI login in the same officer context exercises the admin detail permission too.
    await officer.goto('/admin/login');
    await officer.getByLabel('账号', { exact: true }).fill('officer');
    await officer.getByLabel('密码', { exact: true }).fill(process.env.ACCEPTANCE_PASSWORD || 'Demo123!');
    await officer.getByRole('button', { name: '登 录', exact: true }).click();
    await expect(officer).not.toHaveURL(/\/login/);
    await officer.goto(adminPath(`tasks/${id}`));
    await expect(adminStatus(officer, '待审核')).toBeVisible();
    await expect(officer.getByRole('button', { name: '通过并办结', exact: true })).toHaveCount(0);
    await expect(officer.getByRole('button', { name: '退回补充', exact: true })).toHaveCount(0);
    await county.goto(adminPath(`tasks/${id}`));
    await expect(adminStatus(county, '待审核')).toBeVisible();
    await expect(county.getByRole('heading', { name: /第 \d+ 次反馈/ })).toHaveCount(1);
    await screen.goto('/screen/');
    await screen.locator('#screenAll').click();
    await metrics(screen, before);
  });
});

test('G: transferred task remains in department, old assignee loses access; only late first submission is overdue', async ({ browser, baseURL, request }) => {
  test.setTimeout(180_000);
  const api = await fixtureApi(request);
  await sessionsFor(browser, baseURL, [['station','station','admin'], ['county','county','admin'], ['old','officer','h5'], ['next','officer3','h5']], async ({ station, county, old, next }) => {
    // Real server clock and real short future deadlines. No clock interception or database backdating.
    const deadline = future(45_000);
    const lateName = `${run}逾期转派`, timelyName = `${run}按时反馈`;
    const lateTitle = `${run}转派清单`, timelyTitle = `${run}按时清单`;
    const late = await fixtureTask(api, lateName, lateTitle, { station: true, deadline });
    const timely = await fixtureTask(api, timelyName, timelyTitle, { deadline });
    await openTask(station, lateName, lateTitle);
    await select(station, '责任民警', /\(officer\)$/);
    await station.getByRole('button', { name: '确认分配', exact: true }).click();
    await expect(adminStatus(station, '待签收')).toBeVisible();
    await old.goto(`/h5/tasks/${late}`);
    await expect(old.getByRole('button', { name: '签收任务', exact: true })).toBeVisible();
    await h5Submit(old, timely, `${run}截止前首次反馈`);
    await station.reload();
    await select(station, '责任民警', /\(officer3\)$/);
    await field(station, '转派原因', `${run}虚构排班调整`);
    await station.getByRole('button', { name: '确认转派', exact: true }).click();
    await expect(adminStatus(station, '待签收')).toBeVisible();
    await expect(station.getByText(`原因：${run}虚构排班调整`, { exact: false })).toBeVisible();
    await old.goto(`/h5/tasks/${late}`);
    await expect(old.getByRole('heading', { name: '任务暂不可查看', exact: true })).toBeVisible();
    await expect(old.getByRole('button', { name: '签收任务', exact: true })).toHaveCount(0);
    await expect.poll(() => Date.now(), { timeout: 50_000, intervals: [1000] }).toBeGreaterThan(new Date(deadline).getTime() + 1000);
    await h5Submit(next, late, `${run}截止后仍正常提交`);
    await expect(next.getByText('首次反馈逾期（保留记录）', { exact: true })).toBeVisible();
    await expect(next.getByText(`${run}虚构排班调整`, { exact: false })).toBeVisible();
    await expect(next.getByText(/城关派出所/).first()).toBeVisible();
    await review(county, timely);
    await expect(county.getByText('首次反馈逾期（保留记录，仍可办理）', { exact: true })).toHaveCount(0);
    await next.goto('/h5/tasks');
    await next.getByRole('combobox', { name: '任务标记', exact: true }).selectOption('overdue');
    await expect(next.getByRole('link').filter({ hasText: lateName })).toBeVisible();
    await old.goto('/h5/tasks');
    await old.getByRole('combobox', { name: '任务标记', exact: true }).selectOption('overdue');
    await expect(old.getByRole('link').filter({ hasText: timelyName })).toHaveCount(0);
  });
});

test('H: last-year backlog adds pending only; duplicate and invalid warnings do not affect annual metrics', async ({ browser, baseURL, request }) => {
  const api = await fixtureApi(request);
  const person = await api('/persons', fixturePerson(`${run}跨年档案`));
  const current = await api('/alerts', { person_id: person.id, topic: '防性侵', occurred_at: new Date(Date.now()-60_000).toISOString(), description: '虚构本年有效预警', source_key: `${run}-H-current` });
  await api(`/alerts/${current.id}/verify`, { status: 'valid' });
  await sessionsFor(browser, baseURL, [['county','county','admin'], ['screen','screen','screen']], async ({ county, screen }) => {
    const before = await screenBaseline(screen);
    const rateBefore = await screen.locator('[data-rate]:visible').first().innerText();
    const year = Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Shanghai', year: 'numeric' }).format(new Date()));
    const previous = await api('/alerts', { person_id: person.id, topic: '防性侵', occurred_at: `${year-1}-06-15T04:00:00Z`, description: '虚构往年未处置有效预警', source_key: `${run}-H-backlog` });
    await api(`/alerts/${previous.id}/verify`, { status: 'valid' });
    const duplicate = await api('/alerts', { person_id: person.id, topic: '防性侵', occurred_at: new Date(Date.now()-120_000).toISOString(), description: '虚构重复预警', source_key: `${run}-H-duplicate` });
    await api(`/alerts/${duplicate.id}/verify`, { status: 'duplicate', duplicate_of: current.id });
    const invalid = await api('/alerts', { person_id: person.id, topic: '防性侵', occurred_at: new Date(Date.now()-180_000).toISOString(), description: '虚构无效预警', source_key: `${run}-H-invalid` });
    await api(`/alerts/${invalid.id}/verify`, { status: 'invalid', invalid_reason: '虚构信息核查错误' });
    await metrics(screen, { ...before, pending: before.pending+1 });
    await expect(screen.locator('[data-rate]:visible').first()).toHaveText(rateBefore);
    await detailCount(screen, 'pending', before.pending+1);
    await county.goto(adminPath('alerts'));
    await select(county, '核查状态', '重复');
    await county.getByRole('button', { name: '查询', exact: true }).click();
    await expect(county.getByRole('row').filter({ hasText: `${run}跨年档案` })).toHaveCount(1);
    await expect(county.getByRole('row').filter({ hasText: `${run}跨年档案` })).toContainText('不计入有效预警');
    await select(county, '核查状态', '无效');
    await county.getByRole('button', { name: '查询', exact: true }).click();
    await expect(county.getByRole('row').filter({ hasText: `${run}跨年档案` })).toHaveCount(1);
    await expect(county.getByRole('row').filter({ hasText: `${run}跨年档案` })).toContainText('不计入有效预警');
    await county.getByRole('row').filter({ hasText: `${run}跨年档案` }).getByRole('button', { name: '查看详情', exact: true }).click();
    await expect(county.getByRole('dialog', { name: '预警详情与人工核查' })).toContainText('虚构信息核查错误');
  });
});
