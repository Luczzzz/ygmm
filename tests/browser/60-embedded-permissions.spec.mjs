import {test,expect} from '@playwright/test';
import {login,run,password,fixtureApi,fixturePerson,future,adminPath} from './helpers.mjs';

// Must run last, one worker: temporarily narrows the isolated demo county role,
// always restores original menu grants. Never run against shared or real accounts.
test('Embedded permissions: person-only and alert-only readers cannot see nested task/alert data; authorized audit is masked',async({browser,baseURL,request})=>{
 test.setTimeout(120000);
 const api=await fixtureApi(request),person=await api('/persons',fixturePerson(`${run}嵌套权限`));
 const alert=await api('/alerts',{person_id:person.id,topic:'防性侵',occurred_at:new Date(Date.now()-60000).toISOString(),description:'不应泄漏的虚构预警正文',source_key:`${run}-nested`});await api(`/alerts/${alert.id}/verify`,{status:'valid'});
 const list=await api('/alerts/dispatch',{title:`${run}嵌套任务`,items:[{alert_id:alert.id,dispatch_path:'direct',officer_id:'officer-user',requirements:'不应泄漏的虚构任务要求',deadline:future()}]});
 const loginResponse=await request.post('/api/login',{data:{username:'sysadmin',password}}),auth=await loginResponse.json();expect(auth.code).toBe(200);const headers={Authorization:`Bearer ${auth.token}`};
 const get=async path=>{const response=await request.get(`/api${path}`,{headers});const body=await response.json();expect(body.code).toBe(200);return body};
 const role=(await get('/system/role/101')).data,menus=(await get('/system/menu/roleMenuTreeselect/101')).checkedKeys;
 async function grants(menuIds){const response=await request.put('/api/system/role',{headers,data:{...role,menuIds,deptIds:[],menuCheckStrictly:true,deptCheckStrictly:true}});expect((await response.json()).code).toBe(200)}
 try{
  await grants([2100]);let session=await login(browser,baseURL,'county','admin');try{
   await session.page.goto(adminPath(`persons?id=${person.id}`));const drawer=session.page.getByRole('dialog',{name:'人员档案详情',exact:true});await expect(drawer).toContainText(`${run}嵌套权限`);await expect(drawer).not.toContainText('不应泄漏的虚构');await expect(drawer.getByRole('button',{name:'预警详情',exact:true})).toHaveCount(0);await expect(drawer.getByRole('button',{name:/查看任务|审核反馈/})).toHaveCount(0);await expect(drawer).toContainText(/关联任务（0）/);await expect(drawer).toContainText(/关联预警（0）/);
  }finally{await session.context.close()}
  await grants([2107]);session=await login(browser,baseURL,'county','admin');try{
   await session.page.goto(adminPath(`alerts?id=${alert.id}`));const drawer=session.page.getByRole('dialog',{name:'预警详情与人工核查'});await expect(drawer).toContainText('不应泄漏的虚构预警正文');await expect(drawer).not.toContainText('不应泄漏的虚构任务要求');await expect(drawer.getByRole('button',{name:'查看任务、反馈与审核历史',exact:true})).toHaveCount(0);await session.page.goto(adminPath(`tasks/${list.task_ids[0]}`));await expect(session.page.locator('body')).not.toContainText('不应泄漏的虚构任务要求');
  }finally{await session.context.close()}
  await grants([...new Set([...menus,2110])]);session=await login(browser,baseURL,'county','admin');try{
   await session.page.goto(adminPath('overview'));await session.page.getByRole('link',{name:'访问与操作审计',exact:true}).click();await expect(session.page).toHaveURL(/\/business\/audit$/);for(const label of ['操作人','操作','目标类型','目标标识','时间'])await expect(session.page.getByRole('columnheader',{name:label,exact:true})).toBeVisible();await expect(session.page.getByRole('row').filter({hasText:'县局业务管理员'}).first()).toBeVisible();await expect(session.page.locator('body')).not.toContainText('13800009991');await expect(session.page.locator('body')).not.toContainText('不应泄漏的虚构预警正文');
  }finally{await session.context.close()}
 }finally{await grants(menus)}
});
