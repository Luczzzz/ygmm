import {test,expect} from '@playwright/test';
import {login,password,field,select} from './helpers.mjs';

const system = name => `/admin/system/${name}`;
const confirm = page => page.getByRole('button',{name:'确 定',exact:true}).click();

test('System administration: ordinary sysadmin manages departments, roles, dictionary and user through real RuoYi pages',async({browser,baseURL,request})=>{
 test.setTimeout(180000);
 const session=await login(browser,baseURL,'sysadmin','admin'),page=session.page;
 const suffix=Date.now().toString(36),dict=`验收字典${suffix}`,type=`acceptance_${suffix}`,dept=`验收部门${suffix}`,role=`验收角色${suffix}`,username=`accept_${suffix}`;
 try{
  await page.goto(system('dept'));await page.getByRole('button',{name:'新增',exact:true}).first().click();
  let dialog=page.getByRole('dialog',{name:'添加部门',exact:true});await field(dialog,'部门名称',dept);
  await dialog.getByRole('combobox',{name:/上级部门/}).click();await page.getByRole('treeitem').filter({hasText:'松阳县公安局（虚构演示）'}).getByText('松阳县公安局（虚构演示）',{exact:true}).click();
  await confirm(dialog);await expect(dialog).toBeHidden();await field(page,'部门名称',dept);await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByRole('row').filter({hasText:dept})).toHaveCount(1);
  await page.goto(system('role'));await page.getByRole('button',{name:'新增',exact:true}).click();dialog=page.getByRole('dialog',{name:'添加角色',exact:true});await field(dialog,'角色名称',role);await dialog.getByPlaceholder('请输入权限字符',{exact:true}).fill(`acceptance_${suffix}`);await confirm(dialog);await expect(dialog).toBeHidden();await field(page,'角色名称',role);await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByRole('row').filter({hasText:role})).toHaveCount(1);
  await page.goto(system('dict'));await page.getByRole('button',{name:'新增',exact:true}).click();dialog=page.getByRole('dialog',{name:'添加字典类型',exact:true});await field(dialog,'字典名称',dict);await dialog.getByPlaceholder('请输入字典类型',{exact:true}).fill(type);await confirm(dialog);await expect(dialog).toBeHidden();await field(page,'字典名称',dict);await page.getByRole('button',{name:'搜索',exact:true}).click();let row=page.getByRole('row').filter({hasText:dict});await expect(row).toHaveCount(1);await row.getByRole('button',{name:'修改',exact:true}).click();dialog=page.getByRole('dialog',{name:'修改字典类型',exact:true});await field(dialog,'字典名称',`${dict}已编辑`);await confirm(dialog);await expect(dialog).toBeHidden();await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByRole('row').filter({hasText:`${dict}已编辑`})).toHaveCount(1);
  await page.goto(system('user'));await page.getByRole('button',{name:'新增',exact:true}).click();dialog=page.getByRole('dialog',{name:'添加用户',exact:true});await field(dialog,'用户昵称',`虚构用户${suffix}`);await field(dialog,'用户名称',username);await field(dialog,'用户密码',password);await select(dialog,'角色',role);await confirm(dialog);await expect(dialog).toBeHidden();await field(page,'用户名称',username);await page.getByRole('button',{name:'搜索',exact:true}).click();row=page.getByRole('row').filter({hasText:username});await expect(row).toHaveCount(1);
  await row.locator('label.el-checkbox').click();await page.getByRole('button',{name:'修改',exact:true}).click();dialog=page.getByRole('dialog',{name:'修改用户',exact:true});await field(dialog,'用户昵称',`虚构用户已编辑${suffix}`);await confirm(dialog);await expect(dialog).toBeHidden();await page.getByRole('button',{name:'搜索',exact:true}).click();await expect(page.getByRole('row').filter({hasText:username})).toContainText(`虚构用户已编辑${suffix}`);
  const restricted=await login(browser,baseURL,username,'admin');try{await restricted.page.goto('/admin/business/persons');await expect(restricted.page.getByRole('button',{name:'新增档案',exact:true})).toHaveCount(0);await expect(restricted.page.locator('body')).not.toContainText('林小禾')}finally{await restricted.context.close()}
  await page.getByRole('row').filter({hasText:username}).locator('label.el-checkbox').click();await page.getByRole('button',{name:'删除',exact:true}).click();await page.getByRole('button',{name:'确定',exact:true}).click();await expect(page.getByRole('row').filter({hasText:username})).toHaveCount(0);
  await page.goto(system('dict'));await field(page,'字典名称',dict);await page.getByRole('button',{name:'搜索',exact:true}).click();await page.getByRole('row').filter({hasText:`${dict}已编辑`}).getByRole('button',{name:'删除',exact:true}).click();await page.getByRole('button',{name:'确定',exact:true}).click();await expect(page.getByRole('row').filter({hasText:dict})).toHaveCount(0);
  await page.goto(system('role'));await field(page,'角色名称',role);await page.getByRole('button',{name:'搜索',exact:true}).click();await page.getByRole('row').filter({hasText:role}).locator('label.el-checkbox').click();await page.getByRole('button',{name:'删除',exact:true}).click();await page.getByRole('button',{name:'确定',exact:true}).click();await expect(page.getByRole('row').filter({hasText:role})).toHaveCount(0);
  await page.goto(system('dept'));await field(page,'部门名称',dept);await page.getByRole('button',{name:'搜索',exact:true}).click();await page.getByRole('row').filter({hasText:dept}).getByRole('button',{name:'删除',exact:true}).click();await page.getByRole('button',{name:'确定',exact:true}).click();await expect(page.getByRole('row').filter({hasText:dept})).toHaveCount(0);
 }finally{await session.context.close()}
});

test('Account lifecycle: disposable officer changes password, old login fails, new login works and logout protects details',async({browser,baseURL,request})=>{
 const adminLogin=await request.post('/api/login',{data:{username:'sysadmin',password}});const auth=await adminLogin.json();expect(auth.code).toBe(200);const headers={Authorization:`Bearer ${auth.token}`};
 const username=`pwd_${Date.now().toString(36)}`,next='Fictional456!';
 const created=await request.post('/api/system/user',{headers,data:{userName:username,nickName:'虚构密码验收民警',password,deptId:101,roleIds:[103],postIds:[],status:'0',sex:'0'}});expect((await created.json()).code).toBe(200);
 const session=await login(browser,baseURL,username,'h5');try{
  const page=session.page;await page.goto('/h5/profile');await page.getByLabel('当前密码',{exact:true}).fill(password);await page.getByLabel('新密码',{exact:true}).fill(next);await page.getByLabel('确认新密码',{exact:true}).fill(next);await page.getByRole('button',{name:'更新密码并重新登录',exact:true}).click();await expect(page).toHaveURL(/\/h5\/login/);
  await page.getByLabel('账号',{exact:true}).fill(username);await page.getByLabel('密码',{exact:true}).fill(password);await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page.getByRole('alert')).toContainText(/密码|错误/);await expect(page).toHaveURL(/\/h5\/login/);
  await page.getByLabel('密码',{exact:true}).fill(next);await page.getByRole('button',{name:'登录',exact:true}).click();await expect(page).not.toHaveURL(/\/h5\/login/);await page.goto('/h5/profile');await expect(page.getByText('虚构密码验收民警',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'退出登录',exact:true}).click();await expect(page).toHaveURL(/\/h5\/login/);await page.goto('/h5/tasks');await expect(page).toHaveURL(/\/h5\/login/);
 }finally{await session.context.close();const users=await request.get('/api/system/user/list',{headers,params:{userName:username}});const user=(await users.json()).rows?.find(u=>u.userName===username);if(user)await request.delete(`/api/system/user/${user.userId}`,{headers})}
});
