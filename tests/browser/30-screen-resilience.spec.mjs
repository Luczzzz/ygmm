import { test, expect } from '@playwright/test';
import { login, run, metrics, metric, fixtureApi, fixturePerson } from './helpers.mjs';

test('Screen: 24h map/feed and rolling 60m differ; missing integration and offline refresh do not become zero', async ({ browser, baseURL, request }) => {
  const api = await fixtureApi(request);
  const person = await api('/persons', fixturePerson(`${run}时间窗口`));
  const screen = await login(browser, baseURL, 'screen', 'screen');
  try {
    await screen.page.locator('#screenAll').click();
    await expect(screen.page.locator('#mapWarnN')).toHaveText(/^\d+$/);
    const recent = Number(await screen.page.locator('#mapWarnN').innerText());
    const feedRows = await screen.page.locator('#mapFeed .fd-row').count();
    const pending = Number((await metric(screen.page, 'pending').innerText()).replaceAll(',', ''));
    for (const [label, age] of [['two-hours', 2*3600_000], ['twenty-five-hours',25*3600_000]]) {
      const alert = await api('/alerts', { person_id: person.id, topic:'防性侵', occurred_at:new Date(Date.now()-age).toISOString(), description:`虚构${label}时间窗口验收`, source_key:`${run}-${label}` });
      await api(`/alerts/${alert.id}/verify`, { status:'valid' });
    }
    await metrics(screen.page, { pending:pending+2 });
    await expect(screen.page.locator('#mapWarnN')).toHaveText(String(recent));
    await expect(screen.page.locator('#mapFeed .fd-row')).toHaveCount(feedRows+1);
    await expect(screen.page.locator('.leaflet-marker-icon.screen-map-marker').first()).toBeVisible();
    await expect(screen.page.getByText('暂未接入', { exact:false }).first()).toBeVisible();
    const previousAnnual = await metric(screen.page, 'annual_valid').innerText();
    // Browser offline mode produces a real failed request; no business response is fulfilled or replaced.
    await screen.context.setOffline(true);
    await screen.page.getByRole('button', { name:'立即刷新', exact:true }).click();
    await expect(screen.page.locator('#screenStatus')).toContainText('更新失败');
    await expect(metric(screen.page, 'annual_valid')).toHaveText(previousAnnual);
    await screen.context.setOffline(false);
    await screen.page.getByRole('button', { name:'立即刷新', exact:true }).click();
    await expect(screen.page.locator('#screenStatus')).toContainText('数据已更新');
    await screen.page.getByRole('button', { name:'退出', exact:true }).click();
    await expect(screen.page.getByRole('button', { name:'登录大屏', exact:true })).toBeVisible();
    await screen.page.reload();
    await expect(screen.page.getByRole('button', { name:'登录大屏', exact:true })).toBeVisible();
  } finally { await screen.context.setOffline(false); await screen.context.close(); }
});
