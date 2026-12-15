import {test,expect} from '@playwright/test';
import {login,password,adminPath,field} from './helpers.mjs';

test('Optional department: a legitimate unassigned account does not break login or county business',async({browser,baseURL,request})=>{
 const response=await request.post('/api/login',{data:{username:'sysadmin',password}}),auth=await response.json();expect(auth.code).toBe(200);const headers={Authorization:`Bearer ${auth.token}`};
 const username=`nodept_${Date.now().toString(36)}`;
 const created=await request.post('/api/system/user',{headers,data:{userName:username,nickName:'虚构未分配部门账号',password,roleIds:[],postIds:[],status:'0',sex:'0'}});expect((await created.json()).code).toBe(200);
 const sessions=[];
 try{
  // Browser login is the regression seam: optional organization must not cause HTTP500.
  const unassigned=await login(browser,baseURL,username,'h5');sessions.push(unassigned);await unassigned.page.goto('/h5/profile');await expect(unassigned.page.getByText('虚构未分配部门账号',{exact:true})).toBeVisible();await unassigned.page.goto('/h5/tasks');await expect(unassigned.page).toHaveURL(/\/h5\/profile$/);
  const county=await login(browser,baseURL,'county','admin');sessions.push(county);await county.page.goto(adminPath('persons'));await field(county.page,'姓名 / 地区','林小禾');await county.page.getByRole('button',{name:'查询',exact:true}).click();await expect(county.page.getByRole('row').filter({hasText:'林小禾'})).toBeVisible();await county.page.goto(adminPath('alerts'));await expect(county.page.getByRole('heading',{name:'预警管理',exact:true})).toBeVisible();await expect(county.page.getByRole('alert')).toHaveCount(0);
 }finally{
  await Promise.all(sessions.map(s=>s.context.close()));const users=await request.get('/api/system/user/list',{headers,params:{userName:username}});const user=(await users.json()).rows?.find(u=>u.userName===username);if(user){const removed=await request.delete(`/api/system/user/${user.userId}`,{headers});expect((await removed.json()).code).toBe(200)}
 }
});
