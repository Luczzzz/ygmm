import { test, expect } from '@playwright/test';
import { login, run, adminPath, createPerson, registerValidAlert, dispatch, assign, openTask, h5Submit, review, completion, metrics, detailCount, adminStatus } from './helpers.mjs';

// One uninterrupted A→D transaction: later stages cannot be green if an earlier stage fails.
// Never retry this mutating scenario against the same database.
test('A–D: station warning list and direct visit update the same screen after review', async ({ browser, baseURL }) => {
  test.setTimeout(300_000);
  const sessions = [];
  const session = async (role, entry) => { const s = await login(browser, baseURL, role, entry); sessions.push(s); return s.page; };
  try {
    const county = await session('county', 'admin');
    const station = await session('station', 'admin');
    const officer = await session('officer', 'h5');
    const peer = await session('officer3', 'h5');
    const outside = await session('officer2', 'h5');
    const screen = await session('screen', 'screen');
    await screen.locator('#screenAll').click();
    let firstId, secondId, visitId;
    const first = `${run}甲`, second = `${run}乙`, list = `${run}预警清单`, visit = `${run}直派走访`;
    const initial = '首次反馈：已完成虚构联系核查。';
    const rejected = '首次反馈：虚构核查待补全。';
    const reason = '请补充虚构监护人联系结果，保留原反馈。';
    const supplemented = '补充反馈：已补全虚构监护人联系结果。';

    await test.step('Fresh demo baseline: no warnings, pending backlog, visits or officer tasks', async () => {
      await metrics(screen, { annual_valid: 0, annual_completed: 0, pending: 0, visits: 0 });
      await detailCount(screen, 'annual_valid', 0);
      await county.goto(adminPath('lists'));
      await expect(county.getByText('暂无符合条件的任务，收到下发后将显示在这里', { exact: true })).toBeVisible();
      for (const page of [officer, peer, outside]) {
        await page.goto('/h5/tasks');
        await expect(page.getByText('暂无符合条件的任务', { exact: true })).toBeVisible();
      }
    });
    await test.step('A: county verifies two current-year warnings and dispatches one station list plus one direct visit', async () => {
      await createPerson(county, first);
      await createPerson(county, second);
      await registerValidAlert(county, first, `${run}-A1`);
      await registerValidAlert(county, second, `${run}-A2`);
      await dispatch(county, [first, second], list, { alerts: true, station: true });
      firstId = await assign(station, first, list, 'officer');
      secondId = await assign(station, second, list, 'officer3');
      await dispatch(county, [first], visit);
      visitId = await openTask(county, first, visit);
      await expect(adminStatus(county, '待签收')).toBeVisible();
      for (const [page, own, other] of [[officer, first, second], [peer, second, first]]) {
        await page.goto('/h5/tasks');
        await expect(page.getByRole('link').filter({ hasText: own }).first()).toBeVisible();
        await expect(page.getByRole('link').filter({ hasText: other })).toHaveCount(0);
        await page.getByRole('combobox', { name: '办理状态', exact: true }).selectOption({ label: '待签收' });
        await expect(page.getByRole('link').filter({ hasText: own }).first()).toBeVisible();
        await page.getByRole('combobox', { name: '办理状态', exact: true }).selectOption({ label: '已办结' });
        await expect(page.getByText('暂无符合条件的任务', { exact: true })).toBeVisible();
      }
      await outside.reload();
      await expect(outside.getByText('暂无符合条件的任务', { exact: true })).toBeVisible();
    });
    await test.step('B: five required fields; feedback without geolocation is pending, one approval and one return produce 50%', async () => {
      await h5Submit(officer, firstId, initial, { validate: true });
      await h5Submit(peer, secondId, rejected);
      await h5Submit(officer, visitId, '直派走访：虚构日常联系已完成。');
      await metrics(screen, { annual_valid: 2, annual_completed: 0, pending: 2, visits: 0 });
      await review(station, firstId);
      await review(station, secondId, reason);
      await completion(county, list, 50);
      await metrics(screen, { annual_valid: 2, annual_completed: 1, pending: 1, visits: 0 });
      await detailCount(screen, 'annual_completed', 1);
      await detailCount(screen, 'pending', 1);
    });
    await test.step('C: returned feedback gets a second version; completed sibling and totals remain stable under repeated review attempt', async () => {
      await peer.goto(`/h5/tasks/${secondId}`);
      await expect(peer.getByText(reason, { exact: true }).first()).toBeVisible();
      await h5Submit(peer, secondId, supplemented, { sign: false });
      const staleReviewer = await station.context().newPage();
      await staleReviewer.goto(adminPath(`tasks/${secondId}`));
      await expect(staleReviewer.getByRole('button', { name: '通过并办结', exact: true })).toBeVisible();
      await review(station, secondId);
      await staleReviewer.getByRole('button', { name: '通过并办结', exact: true }).click();
      await expect(staleReviewer.getByRole('alert').filter({ hasText: /不可审核|已办结|已变化|重复/ }).first()).toBeVisible();
      await staleReviewer.close();
      await expect(station.getByRole('heading', { name: '第 1 次反馈', exact: true })).toBeVisible();
      await expect(station.getByRole('heading', { name: '第 2 次反馈', exact: true })).toBeVisible();
      await expect(station.getByText(rejected, { exact: true })).toBeVisible();
      await expect(station.getByText(supplemented, { exact: true })).toBeVisible();
      await expect(station.getByText(`退回原因：${reason}`, { exact: true })).toBeVisible();
      await completion(county, list, 100);
      await station.goto(adminPath(`tasks/${firstId}`));
      await expect(station.getByText(initial, { exact: true })).toBeVisible();
      await expect(station.getByRole('heading', { name: /第 \d+ 次反馈/ })).toHaveCount(1);
      await expect(station.getByRole('button', { name: '通过并办结', exact: true })).toHaveCount(0);
      await station.reload();
      await expect(station.getByRole('button', { name: '通过并办结', exact: true })).toHaveCount(0);
      await metrics(screen, { annual_valid: 2, annual_completed: 2, pending: 0, visits: 0 });
      await detailCount(screen, 'annual_valid', 2);
      await detailCount(screen, 'annual_completed', 2);
      await detailCount(screen, 'pending', 0);
    });
    await test.step('D: county approves direct visit, screen adds one visit and warnings stay at two', async () => {
      await station.goto(adminPath(`tasks/${visitId}`));
      await expect(station.getByRole('button', { name: '通过并办结', exact: true })).toHaveCount(0);
      await review(county, visitId);
      await metrics(screen, { annual_valid: 2, annual_completed: 2, pending: 0, visits: 1 });
      await detailCount(screen, 'visits', 1);
      await detailCount(screen, 'annual_valid', 2);
      await county.reload();
      await expect(adminStatus(county, '已办结')).toBeVisible();
      await expect(county.getByRole('button', { name: /提交审核|通过并办结|退回补充|删除/ })).toHaveCount(0);
      await officer.goto('/h5/profile');
      await officer.getByRole('button', { name: '退出登录', exact: true }).click();
      await expect(officer).toHaveURL(/\/h5\/login/);
      await officer.goto(`/h5/tasks/${visitId}`);
      await expect(officer).toHaveURL(/\/h5\/login/);
    });
  } finally { await Promise.all(sessions.map(({ context }) => context.close())); }
});
