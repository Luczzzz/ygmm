import {test,expect} from '@playwright/test';
import {login,run,adminPath,fixtureApi,fixturePerson,future,field,select} from './helpers.mjs';

test('Profile protection: masked notes survive unrelated edits, explicit clear removes them, manual duplicates never overwrite',async({browser,baseURL,request})=>{
 const api=await fixtureApi(request); const name=`${run}备注保护`;
 await api('/persons',{...fixturePerson(name),notes:'仅用于虚构验收的脱敏备注正文'});
 const other=`${run}另一档案`;await api('/persons',fixturePerson(other));
 const session=await login(browser,baseURL,'county','admin'),page=session.page;
 const row=()=>page.getByRole('row').filter({hasText:name});
 async function detail(){await page.goto(adminPath('persons'));await row().getByRole('button',{name:'详情',exact:true}).click();return page.getByRole('dialog',{name:'人员档案详情',exact:true})}
 async function edit(){await page.goto(adminPath('persons'));await row().getByRole('button',{name:'编辑',exact:true}).click();return page.getByRole('dialog',{name:'编辑档案',exact:true})}
 try{
  let drawer=await detail();await expect(drawer).toContainText('已脱敏');await expect(drawer).not.toContainText('仅用于虚构验收的脱敏备注正文');
  let dialog=await edit();await field(dialog,'所在地区',`${run}更新虚构片区`);await dialog.getByRole('button',{name:'保存档案',exact:true}).click();await expect(dialog).toBeHidden();
  drawer=await detail();await expect(drawer).toContainText('已脱敏');await expect(drawer).toContainText(`${run}更新虚构片区`);
  dialog=await edit();await select(dialog,'备注操作','清空备注');await dialog.getByRole('button',{name:'保存档案',exact:true}).click();await expect(dialog).toBeHidden();
  drawer=await detail();await expect(drawer).not.toContainText('已脱敏');await expect(drawer.locator('.el-descriptions__cell').filter({hasText:/^—$/}).last()).toBeVisible();
  dialog=await edit();await field(dialog,'姓名',other);await dialog.getByRole('button',{name:'保存档案',exact:true}).click();await expect(dialog.getByRole('alert')).toContainText(/疑似重复档案.*原档案未覆盖/);await dialog.getByRole('button',{name:'取消',exact:true}).click();
  await page.goto(adminPath('persons'));await expect(row()).toHaveCount(1);await expect(row()).toContainText(`${run}更新虚构片区`);
  await page.getByRole('button',{name:'新增档案',exact:true}).click();dialog=page.getByRole('dialog',{name:'新增档案',exact:true});
  await field(dialog,'姓名',`  ${name}  `);await select(dialog,'性别','女');await field(dialog,'联系电话','13800009991');await field(dialog,'所在地区','不应覆盖虚构地区');await select(dialog,'责任单位',/城关/);await dialog.locator('label.el-checkbox').filter({hasText:/^防性侵$/}).click();
  await dialog.getByRole('combobox',{name:/防性侵分类/}).fill('重复测试分类');await page.getByRole('option',{name:'重复测试分类',exact:true}).click();await dialog.getByRole('button',{name:'保存档案',exact:true}).click();await expect(dialog.getByRole('alert')).toContainText(/疑似重复档案.*原档案未覆盖/);
 }finally{await session.context.close()}
});

test('H5: list selector includes the older assigned list beyond the first 200 tasks',async({browser,baseURL,request})=>{
 test.setTimeout(180000); const api=await fixtureApi(request); const earlier=`${run}第201任务所属清单`,bulk=`${run}前200任务所属清单`;
 const item={person_id:'p-1002',task_type:'visit',dispatch_path:'direct',department_id:'station_b',officer_id:'officer-b-user',requirements:'仅用于虚构分页验收',deadline:future()};
 await api('/task-lists',{title:earlier,items:[item]});await api('/task-lists',{title:bulk,items:Array.from({length:200},()=>({...item}))});
 const session=await login(browser,baseURL,'officer2','h5');try{
  await session.page.goto('/h5/tasks');const selector=session.page.getByRole('combobox',{name:'所属清单',exact:true});await expect(selector.getByRole('option',{name:earlier,exact:true})).toHaveCount(1);await selector.selectOption({label:earlier});await expect(session.page.getByRole('link').filter({hasText:earlier})).toHaveCount(1);await expect(session.page.getByRole('link').filter({hasText:bulk})).toHaveCount(0);
 }finally{await session.context.close()}
});
