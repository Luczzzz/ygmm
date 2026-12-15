// Alert UI extends the existing shell without changing the shared task UI.
let alertUser, alertPage=1, alertFilter={status:'',topic:'',disposal_status:''};
const alertLabels={pending:'待核查',valid:'有效',duplicate:'重复',invalid:'无效'};
const alertActions={register:'登记预警',verify:'保存核查结论',dispatch:'下发主任务'};
const alertPath=id=>'/api/alerts/'+encodeURIComponent(id);
function alertView(){taskView();notice('')}
function alertBind(root=$('#tasksView')){
 root.querySelectorAll('[data-alert]').forEach(b=>b.onclick=()=>openAlert(b.dataset.alert).catch(taskError));
 root.querySelectorAll('[data-alert-task]').forEach(b=>b.onclick=()=>openTask(b.dataset.alertTask));
}
function alertRows(rows,select=false){return rows.map(a=>`<li class="task-row"><div>${select&&a.status==='valid'&&!a.main_task_id?`<label><input type="checkbox" class="dispatch-alert" value="${esc(a.id)}">选择下发</label>`:''}<span class="badge">${esc(a.status_name)}</span> <span>${esc(a.disposal_name)}</span><h2><button class="text-button" data-alert="${esc(a.id)}">${esc(a.person_name)} · ${esc(a.topic)}</button></h2><p>发生于 ${fmt(a.occurred_at)} · ${esc(a.department_name)}</p><p>${esc(a.task_status_name)} · 来源编号 ${esc(a.source_key||'手工登记')}</p><small>${esc(a.id)}</small></div><button class="secondary" data-alert="${esc(a.id)}">查看预警</button></li>`).join('')||'<li class="empty">暂无符合条件的预警。</li>'}
async function showAlerts(){
 alertView();history.replaceState(null,'',location.pathname+'#alerts');
 $('#tasksView').innerHTML='<p role="status">正在读取预警…</p>';
 const query=new URLSearchParams({...alertFilter,pageNum:alertPage,pageSize:20});
 const r=await api('/api/alerts?'+query),s=r.summary,manage=alertUser.role==='county_admin';
 $('#tasksView').innerHTML=`<div class="heading"><div><h1>预警管理</h1><p>仅含虚构记录。有效预警的主任务审核通过后才计为已处置。</p></div>${manage?'<button id="newAlert">登记虚构预警</button>':''}</div><div class="work-counts"><span>${s.year} 年有效 <strong>${s.annual_valid}</strong></span><span>年度已处置 <strong>${s.annual_completed}</strong></span><span>年度处置率 <strong>${s.annual_rate}%</strong></span><span>待处置（含往年） <strong>${s.pending}</strong></span></div><p>上述数字与当前权限及筛选条件一致；年度按发生时间（北京时间）计算。待核查、重复和无效记录均不计入。</p><div class="toolbar"><label>核查状态<select id="alertStatus"><option value="">全部</option>${Object.entries(alertLabels).map(([k,v])=>`<option value="${k}" ${alertFilter.status===k?'selected':''}>${v}</option>`).join('')}</select></label><label>业务专题<select id="alertTopic"><option value="">全部专题</option>${topics.map(t=>`<option ${alertFilter.topic===t?'selected':''}>${esc(t)}</option>`).join('')}</select></label><label>处置状态<select id="alertDisposal"><option value="">全部</option><option value="pending" ${alertFilter.disposal_status==='pending'?'selected':''}>待处置</option><option value="completed" ${alertFilter.disposal_status==='completed'?'selected':''}>已处置</option></select></label><button id="refreshAlerts" class="secondary">刷新</button>${manage?'<button id="dispatchAlerts">直派所选有效预警</button><button id="alertTemplate" class="secondary">下载 Excel 模板</button><label class="upload">导入 XLSX / CSV<input id="alertImport" type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,.csv,text/csv" hidden></label><button id="alertBatches" class="secondary">导入批次</button>':''}</div>${manage?'<p>支持固定 Excel（.xlsx）模板及 UTF-8 CSV，最多 1 MB / 2000 行。Excel 请保留唯一的“预警导入”工作表及五列标题，填写文本值，不使用公式或合并单元格。模板只有列标题；发生时间填写带时区 ISO 文本，例如 2026-01-10T09:00:00+08:00。</p>':''}<ul class="task-rows">${alertRows(r.rows,manage)}</ul><div class="toolbar"><button id="alertPrev" class="secondary" ${alertPage===1?'disabled':''}>上一页</button><span>第 ${alertPage} 页，共 ${r.total} 条</span><button id="alertNext" class="secondary" ${alertPage*20>=r.total?'disabled':''}>下一页</button></div>`;
 alertBind();
 for(const [id,key] of [['alertStatus','status'],['alertTopic','topic'],['alertDisposal','disposal_status']])$('#'+id).onchange=e=>{alertFilter[key]=e.target.value;alertPage=1;showAlerts().catch(taskError)};
 $('#refreshAlerts').onclick=()=>showAlerts().catch(taskError);
 $('#alertPrev').onclick=()=>{alertPage--;showAlerts().catch(taskError)};
 $('#alertNext').onclick=()=>{alertPage++;showAlerts().catch(taskError)};
 if(!manage)return;
 $('#newAlert').onclick=()=>newAlert().catch(taskError);
 $('#dispatchAlerts').onclick=()=>dispatchAlerts([...document.querySelectorAll('.dispatch-alert:checked')].map(x=>x.value)).catch(taskError);
 $('#alertTemplate').onclick=async()=>{try{const t=unwrap(await api('/api/alerts/template')),bytes=Uint8Array.from(atob(t.xlsx),char=>char.charCodeAt(0)),url=URL.createObjectURL(new Blob([bytes],{type:t.content_type})),a=document.createElement('a');a.href=url;a.download=t.filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){taskError(e)}};
 $('#alertBatches').onclick=()=>showAlertBatches().catch(taskError);
 $('#alertImport').onchange=async e=>{
  const input=e.target,file=input.files[0];if(!file)return;
  input.disabled=true;
  try{
   const name=file.name.toLowerCase();
   if(!name.endsWith('.xlsx')&&!name.endsWith('.csv'))throw Error('请使用固定 Excel（.xlsx）模板或 UTF-8 CSV 文件');
   if(!file.size||file.size>1_000_000)throw Error('文件须非空且不超过 1 MB');
   const payload={source:file.name};
   if(name.endsWith('.xlsx')){
    const bytes=new Uint8Array(await file.arrayBuffer());let binary='';
    for(let start=0;start<bytes.length;start+=8192)binary+=String.fromCharCode(...bytes.subarray(start,start+8192));
    payload.xlsx=btoa(binary);
   }else payload.csv=await file.text();
   const batch=unwrap(await api('/api/alert-imports',{method:'POST',body:JSON.stringify(payload)}));
   await showAlertBatches(batch.id);
  }catch(err){taskError(err)}finally{input.disabled=false;input.value=''}
 };
}
async function newAlert(){
 const people=await api('/api/persons');alertView();
 $('#tasksView').innerHTML=`<button id="backAlerts" class="secondary">返回预警</button><h1>登记虚构预警</h1><p>保存后为待核查。人工确认有效后才能下发；紧急情况请按既有应急机制及时处理。</p><form id="alertForm" class="panel"><label>关联档案<select name="person_id" required><option value="">请选择档案</option>${people.map(p=>`<option value="${esc(p.id)}">${esc(p.name)} · ${esc(p.id)} · ${esc(p.department_id)}</option>`).join('')}</select></label><label>业务专题<select name="topic" required>${topics.map(t=>`<option>${esc(t)}</option>`).join('')}</select></label><label>发生时间<input name="occurred_at" type="datetime-local" value="${localDate()}" required></label><label>来源编号（选填，填写后须唯一）<input name="source_key" maxlength="120"></label><label>情况说明<textarea name="description" rows="4" required maxlength="2000"></textarea></label><p id="alertFormError" class="error" role="alert"></p><div class="actions"><button>保存为待核查</button></div></form>`;
 $('#backAlerts').onclick=()=>showAlerts().catch(taskError);
 $('#alertForm').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f)),b=f.querySelector('button');b.disabled=true;try{d.occurred_at=iso(d.occurred_at);const a=unwrap(await api('/api/alerts',{method:'POST',body:JSON.stringify(d)}));await openAlert(a.id)}catch(err){$('#alertFormError').textContent=err.message;b.disabled=false}};
}
async function openAlert(id){
 const a=unwrap(await api(alertPath(id)));alertView();location.hash='alert/'+encodeURIComponent(id);
 const t=a.main_task,manage=alertUser.role==='county_admin';
 $('#tasksView').innerHTML=`<button id="backAlerts" class="secondary">返回预警列表</button><article class="task-detail"><h1>${esc(a.person_name)} · ${esc(a.topic)}</h1><p><span class="badge">${esc(a.status_name)}</span> ${esc(a.disposal_name)}</p><dl><dt>预警ID</dt><dd>${esc(a.id)}</dd><dt>关联档案</dt><dd><button id="alertPerson" class="text-button">${esc(a.person_name)}</button></dd><dt>发生时间</dt><dd>${fmt(a.occurred_at)}</dd><dt>责任单位</dt><dd>${esc(a.department_name)}</dd><dt>登记</dt><dd>${esc(a.created_by_name)} · ${fmt(a.created_at)}</dd><dt>来源编号</dt><dd>${esc(a.source_key||'手工登记')}</dd><dt>核查</dt><dd>${esc(a.verified_by_name||'尚未核查')} · ${fmt(a.verified_at)}</dd>${a.duplicate_of?`<dt>原预警</dt><dd><button class="text-button" data-alert="${esc(a.duplicate_of)}">${esc(a.duplicate_of)}</button></dd>`:''}${a.invalid_reason?`<dt>无效原因</dt><dd class="preserve">${esc(a.invalid_reason)}</dd>`:''}</dl><h2>情况说明</h2><p class="preserve">${esc(a.description)}</p>${a.batch?`<h2>导入来源</h2><p>${esc(a.batch.source)} · ${esc(a.batch.actor_name)} · ${fmt(a.batch.created_at)}</p><button id="alertBatchDetail" class="secondary">查看批次 ${esc(a.batch.id)}</button>`:''}${manage&&a.status==='pending'?'<section id="alertVerification"></section>':''}<h2>唯一主处置任务</h2>${t?`<p><span class="badge">${esc(t.status_name)}</span> ${esc(t.officer_name||'未分配')} · ${esc(t.list_title)}</p><p>审核通过前始终待处置；反馈退回和重提不会增加处置数。</p><p>办结时间：${fmt(t.completed_at)}</p><button data-alert-task="${esc(t.id)}">进入任务办理 / 审核</button><h2>反馈与审核历史</h2>${t.feedback.map(f=>`<section class="feedback-version"><h3>第 ${f.version} 次反馈</h3><p>${esc(f.submitted_by_name)} · ${fmt(f.submitted_at)}</p><p>处置时间：${fmt(f.handled_at)}<br>${esc(f.method_label)} · ${esc(f.result_label)} · 后续跟进：${f.follow_up?'是':'否'}</p><p class="preserve">${esc(f.content)}</p>${f.review?`<p class="review-note">${f.review.decision==='approve'?'审核通过':'退回原因'}：${esc(f.review.reason||'已通过')}<br>${esc(f.review.reviewed_by_name)} · ${fmt(f.review.reviewed_at)}</p>`:'<p>等待审核</p>'}</section>`).join('')||'<p>尚未提交反馈</p>'}<h2>主任务办理历史</h2><ol class="history">${t.history.filter(h=>h.action!=='read').map(h=>`<li>${esc(actionNames[h.action]||h.action)} · ${esc(h.actor_name)} · ${fmt(h.created_at)}</li>`).join('')}</ol>`:`<p>${a.status==='valid'?'尚未下发，计为待处置。':'待核查、重复或无效预警不允许下发。'}</p>${manage&&a.status==='valid'?'<button id="dispatchOneAlert">直派主处置任务</button>':''}`}<h2>预警历史</h2><ol class="history">${a.history.filter(h=>h.action!=='read').map(h=>`<li>${esc(alertActions[h.action]||h.action)} · ${esc(h.actor_name)} · ${fmt(h.created_at)}${h.details.status?' · '+esc(alertLabels[h.details.status]):''}</li>`).join('')}</ol></article>`;
 $('#backAlerts').onclick=()=>showAlerts().catch(taskError);
 $('#alertPerson').onclick=()=>viewPersonTasks(a.person_id);
 if($('#alertBatchDetail'))$('#alertBatchDetail').onclick=()=>showAlertBatches(a.batch_id).catch(taskError);
 if($('#dispatchOneAlert'))$('#dispatchOneAlert').onclick=()=>dispatchAlerts([a.id]).catch(taskError);
 alertBind();
 if(manage&&a.status==='pending'){
  const originals=await alertOptions(a.person_id);
  $('#alertVerification').innerHTML=`<h2>人工核查</h2><form id="verifyAlert" class="panel"><label>核查结论<select name="status" required><option value="">请选择</option><option value="valid">有效，需处置</option><option value="duplicate">重复，关联原预警</option><option value="invalid">无效，填写原因</option></select></label><label id="duplicateField" hidden>同一档案的有效原预警<select name="duplicate_of"><option value="">请选择原预警</option>${originals.map(o=>`<option value="${esc(o.id)}">${esc(o.topic)} · ${fmt(o.occurred_at)} · ${esc(o.id)}</option>`).join('')}</select></label><label id="invalidField" hidden>无效原因<textarea name="invalid_reason" maxlength="2000"></textarea></label><p>保存后结论锁定，请核对后提交。</p><p id="verifyError" role="alert" class="error"></p><button>保存核查结论</button></form>`;
  const form=$('#verifyAlert');form.elements.status.onchange=()=>{const s=form.elements.status.value;$('#duplicateField').hidden=s!=='duplicate';form.elements.duplicate_of.required=s==='duplicate';$('#invalidField').hidden=s!=='invalid';form.elements.invalid_reason.required=s==='invalid'};
  form.onsubmit=async e=>{e.preventDefault();const b=form.querySelector('button');b.disabled=true;try{await api(alertPath(id)+'/verify',{method:'POST',body:JSON.stringify(Object.fromEntries(new FormData(form)))});await openAlert(id)}catch(err){$('#verifyError').textContent=err.message;b.disabled=false}};
 }
}
async function alertOptions(personId){let rows=[],page=1,r;do{r=await api('/api/alerts?'+new URLSearchParams({person_id:personId,status:'valid',pageNum:page++,pageSize:200}));rows.push(...r.rows)}while(rows.length<r.total);return rows}
async function dispatchAlerts(ids){
 if(!ids.length)throw Error('请先选择至少一条有效且未下发的预警');
 const [alerts,officers]=await Promise.all([Promise.all(ids.map(id=>api(alertPath(id)).then(unwrap))),api('/api/task-officers').then(unwrap)]);alertView();
 $('#tasksView').innerHTML=`<button id="backAlerts" class="secondary">返回预警</button><h1>直派预警主处置任务</h1><p>每条预警只关联一条主任务，重复操作沿用已有任务。直派反馈由县局审核。</p><form id="alertDispatch" class="panel"><label>清单名称<input name="title" value="虚构预警处置清单" maxlength="120" required></label><label>办理要求<textarea name="requirements" rows="4" required maxlength="4000"></textarea></label><label>截止时间<input name="deadline" type="datetime-local" required></label>${alerts.map(a=>`<label>${esc(a.person_name)} · ${esc(a.topic)} · ${esc(a.department_name)}<select name="officer_${esc(a.id)}" required><option value="">请选择责任民警</option>${officers.filter(o=>o.department_id===a.department_id).map(o=>`<option value="${esc(o.id)}" ${o.id===a.person_officer_id?'selected':''}>${esc(o.name)} (${esc(o.username)})</option>`).join('')}</select></label>`).join('')}<p id="alertDispatchError" class="error" role="alert"></p><button>确认直派 ${alerts.length} 条预警</button></form>`;
 $('#backAlerts').onclick=()=>showAlerts().catch(taskError);
 $('#alertDispatch').onsubmit=async e=>{e.preventDefault();const f=e.currentTarget,d=Object.fromEntries(new FormData(f)),b=f.querySelector('button');b.disabled=true;try{const r=unwrap(await api('/api/alerts/dispatch',{method:'POST',body:JSON.stringify({title:d.title,items:alerts.map(a=>({alert_id:a.id,officer_id:d['officer_'+a.id],requirements:d.requirements,deadline:iso(d.deadline)}))})}));await showAlerts();notice(`已新建 ${r.created} 条主任务，沿用 ${r.existing.length} 条已有主任务。`)}catch(err){$('#alertDispatchError').textContent=err.message;b.disabled=false}};
}
async function showAlertBatches(selected){
 const batches=unwrap(await api('/api/alert-imports'));alertView();
 $('#tasksView').innerHTML=`<button id="backAlerts" class="secondary">返回预警</button><h1>预警导入批次</h1><p>成功行均进入待核查。重复或存疑行跳过，原记录保持不变。</p>${batches.map(b=>`<details ${selected===b.id?'open':''}><summary>${esc(b.source)} · ${fmt(b.created_at)} · 新增 ${b.created_count} / 跳过 ${b.skipped_count}</summary><p>批次 ${esc(b.id)} · 操作人 ${esc(b.actor_name)} · 共 ${b.total} 行</p><ul class="history">${b.rows.map(r=>`<li>第 ${r.line} 行 · ${r.status==='created'?'已导入':'已跳过'} · ${esc(r.reason)}${r.alert_id?` <button class="secondary" data-alert="${esc(r.alert_id)}">查看预警</button>`:''}</li>`).join('')}</ul></details>`).join('')||'<p>暂无导入批次</p>'}`;
 $('#backAlerts').onclick=()=>showAlerts().catch(taskError);alertBind();
}
// The shell stores every business view in tasksView, so its existing navigation
// continues to hide/show the alert surface without a second routing system.
const alertOriginalBoot=taskBoot;
taskBoot=async function(user,h5){
 await alertOriginalBoot(user,h5);alertUser=user;
 if(!['county_admin','station_lead','officer'].includes(user.role))return;
 if(!h5){const b=document.createElement('button');b.className='secondary';b.textContent='预警管理';b.onclick=()=>{alertPage=1;alertFilter={status:'',topic:'',disposal_status:''};showAlerts().catch(taskError)};$('#workNav').append(b)}
 if(location.hash.startsWith('#alert/'))await openAlert(decodeURIComponent(location.hash.slice(7)));
 else if(!h5&&location.hash==='#alerts')await showAlerts();
};
const alertOriginalPerson=window.viewPersonTasks;
window.viewPersonTasks=async function(id){
 await alertOriginalPerson(id);
 try{
  const r=await api('/api/alerts?'+new URLSearchParams({person_id:id,pageSize:20}));
  const section=document.createElement('section');section.innerHTML=`<h2>授权范围内关联预警（共 ${r.total} 条）</h2><ul class="task-rows">${alertRows(r.rows)}</ul>${r.total>20?'<button id="personAllAlerts" class="secondary">查看此档案全部预警</button>':''}`;
  $('#tasksView').append(section);alertBind(section);
  if($('#personAllAlerts'))$('#personAllAlerts').onclick=()=>{alertFilter={status:'',topic:'',disposal_status:'',person_id:id};alertPage=1;showAlerts().catch(taskError)};
 }catch(e){taskError(e)}
};
