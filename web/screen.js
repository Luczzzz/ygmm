(()=>{
'use strict';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const topics={sex:'防性侵',crime:'防犯罪',sui:'防自杀',other:'其他'};
const tokenKey='ygmm-token', chartKeys=['annual_valid','annual_completed','pending'];
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=x=>Number(x??0).toLocaleString('zh-CN');
const date=x=>x?new Date(x).toLocaleString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'}):'—';
const time=x=>new Date(x).toLocaleTimeString('zh-CN',{hour12:false,timeZone:'Asia/Shanghai'});
let topic='防性侵', snapshot=null, requestVersion=0, detailVersion=0, sessionVersion=0, page=1, metric='people', timer=null, authorized=false;
let detailMode=null, selectedAlert=null, selectedRegion=null, returnFocus=null, map=null, markers=null;
const charts=new Map(), pointMarkers=new Map();
const connected=item=>item?.state==='connected';
function status(text,kind='ok'){$('#screenStatus').textContent=text;$('#screenStatus').dataset.state=kind;$('#dashboard').dataset.state=kind}
function metrics(){return snapshot?.metrics||{}}
function closeDialogs(restore=true){detailVersion++;$$('.dm-mask').forEach(el=>el.style.display='none');detailMode=null;if(restore&&returnFocus?.isConnected)returnFocus.focus()}
function showDialog(id){closeDialogs(false);returnFocus=document.activeElement;$(id).style.display='block';$(id+' .dm-x').focus()}
function clearData(message='正在加载所选专题…'){
 snapshot=null;selectedRegion=null;selectedAlert=null;closeDialogs(false);pointMarkers.clear();markers?.clearLayers();charts.forEach(chart=>chart.clear());
 $$('[data-metric]').forEach(el=>{el.textContent='—';el.disabled=true;el.setAttribute('aria-disabled','true');delete el.dataset.metricState});$$('[data-rate]').forEach(el=>el.textContent='—');
 ['mapWarnN','mapTodoN','mapUpd','feedCnt'].forEach(id=>$('#'+id).textContent='—');$('#feedDim').textContent=topic==='all'?'全部专题':topic;$('#feedReset').hidden=true;$('#mapFeed').textContent=message;$('#mapEmpty').textContent=message;$('#mapEmpty').hidden=false;
 $('#dmBody').replaceChildren();$('#dmTitle').textContent='详情';$('#dmCnt').textContent='';
}
function endSession(message=''){
 authorized=false;sessionVersion++;requestVersion++;detailVersion++;clearInterval(timer);timer=null;localStorage.removeItem(tokenKey);clearData('请登录后查看');
 $('#dashboard').hidden=true;$('#screenLogin').hidden=false;$('#loginError').textContent=message;$('#screenLoginForm [name=password]').value='';
}
async function api(path,options={}){
 const controller=new AbortController(), timeout=setTimeout(()=>controller.abort(),15000);const session=sessionVersion, token=localStorage.getItem(tokenKey);
 try{
  const response=await fetch(path,{cache:'no-store',...options,signal:controller.signal,headers:{...(options.headers||{}),...(token?{Authorization:'Bearer '+token}:{})}});
  let body;try{body=await response.json()}catch{throw Error('服务器响应无效，请重试')}
  const code=body?.code===undefined?response.status:Number(body.code);
  if(!response.ok||code!==200){const error=Error(body?.message||body?.msg||`请求失败（${response.status}）`);if((code===401||code===403||response.status===401||response.status===403)&&authorized&&session===sessionVersion)endSession('登录已失效或无大屏权限，请重新登录');throw error}
  return body;
 }catch(error){if(error.name==='AbortError')throw Error('请求超时，请检查连接后重试');throw error}finally{clearTimeout(timeout)}
}
function startSession(){authorized=true;$('#screenLogin').hidden=true;$('#dashboard').hidden=false;clearData();resize();clearInterval(timer);timer=setInterval(refresh,30000);refresh()}
function initMap(){
 if(map)return;map=L.map('leafMap',{crs:L.CRS.Simple,minZoom:-3,maxZoom:2,zoomSnap:.25,zoomControl:false,attributionControl:false,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,markerZoomAnimation:false});
 L.imageOverlay('/assets/screen-map.svg',[[0,0],[760,1000]],{alt:'原创虚构辖区，城关与西屏演示片区，无真实人员位置'}).addTo(map);markers=L.layerGroup().addTo(map);resetMap();
}
function resetMap(){map?.fitBounds([[0,0],[760,1000]],{padding:[12,12],animate:false})}
function renderMap(data){
 initMap();markers.clearLayers();pointMarkers.clear();
 for(const point of data.points){
  if(!Number.isFinite(point.x)||!Number.isFinite(point.y))continue;
  const marker=L.marker([760-point.y*7.6,point.x*10],{icon:L.divIcon({className:'screen-map-marker',html:`<span>${esc(point.count)}</span>`,iconSize:[36,36],iconAnchor:[18,18]}),title:`${point.name} · ${fmt(point.count)} 条有效预警`,alt:`选择${point.name}并查看对应流水`,keyboard:true}).addTo(markers);
  marker.on('click',()=>{selectedRegion=String(point.id);paintFeed();highlightRegion();});pointMarkers.set(String(point.id),marker);
 }
 if(selectedRegion&&!pointMarkers.has(selectedRegion))selectedRegion=null;highlightRegion();
 $('#mapEmpty').textContent=data.unmapped_alert_ids.length?'部分记录未配置示意片区，请在流水核对':data.points.length?'':'近24小时暂无有效预警';$('#mapEmpty').hidden=!$('#mapEmpty').textContent;
}
function highlightRegion(){pointMarkers.forEach((marker,id)=>{const el=marker.getElement();el?.classList.toggle('selected',id===selectedRegion);el?.setAttribute('aria-pressed',String(id===selectedRegion))})}
function paintFeed(){
 if(!snapshot)return;const point=snapshot.map.points.find(p=>String(p.id)===selectedRegion);const ids=new Set((point?.alert_ids||[]).map(String));const rows=point?snapshot.feed.rows.filter(r=>ids.has(String(r.id))):snapshot.feed.rows;
 $('#feedCnt').textContent=point?`${rows.length} / ${snapshot.feed.total} 条`:`${snapshot.feed.total} 条`;$('#feedReset').hidden=!point;$('#feedReset').title=point?`${point.name}，点击恢复全部流水`:'';
 $('#mapFeed').innerHTML=rows.length?rows.map(r=>`<button class="fd-row${String(r.id)===selectedAlert?' on':''}" data-alert="${esc(r.id)}"><span class="fd-time">${esc(date(r.occurred_at))}</span><span class="fd-name">${esc(r.name)}</span><span class="fd-place">${esc(r.region)}</span><span class="fd-dim">${esc(r.topic)}</span><span class="fd-state">${esc(r.status)}</span></button>`).join(''):'<p class="screen-empty">近24小时暂无有效预警记录</p>';
}
function paintCharts(){
 const container=$('.business-column.on .disposition-chart');if(!container)return;
 const m=metrics();if(!chartKeys.every(key=>connected(m[key]))){container.textContent='预警处置概览暂未接入';return}
 let chart=charts.get(container);if(!chart){container.replaceChildren();chart=echarts.init(container,null,{renderer:'svg'});charts.set(container,chart);chart.on('click',params=>{if(authorized&&snapshot&&chartKeys[params.dataIndex])openDetails(chartKeys[params.dataIndex])})}
 chart.resize();chart.setOption({animation:!matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.documentElement.classList.contains('noanim'),animationDuration:450,aria:{enabled:true},grid:{left:120,right:46,top:8,bottom:15},xAxis:{type:'value',minInterval:1,splitLine:{lineStyle:{color:'#21445f'}},axisLabel:{color:'#b7d5eb',fontSize:12}},yAxis:{type:'category',inverse:true,data:['年度有效预警','年度已处置','待处置（含往年）'],axisLabel:{color:'#cfe8fb',fontSize:12},axisTick:{show:false},axisLine:{show:false}},series:[{name:'有效预警数',type:'bar',barMaxWidth:14,data:chartKeys.map((key,i)=>({value:m[key].value,itemStyle:{color:['#4fc3ff','#36cfc9','#ffd666'][i]}})),label:{show:true,position:'right',color:'#eaf7ff'},cursor:'pointer'}]},true);
}
function paintMetrics(){
 const m=metrics();$$('[data-metric]').forEach(el=>{const item=m[el.dataset.metric],ok=connected(item);el.textContent=ok?fmt(item.value):'暂未接入';el.disabled=!ok;el.setAttribute('aria-disabled',String(!ok));el.dataset.metricState=item?.state||'not_connected';el.setAttribute('aria-label',ok?`${item.label} ${fmt(item.value)}，查看脱敏明细`:'暂未接入');el.title=ok?`查看${item.label}明细`:'暂未接入'});
 $$('[data-rate]').forEach(el=>el.textContent=connected(m.annual_rate)?`${fmt(m.annual_rate.value)}%`:'暂未接入');
 $('#mapWarnN').textContent=connected(m.recent_warnings)?fmt(m.recent_warnings.value):'暂未接入';$('#mapTodoN').textContent=connected(m.pending)?fmt(m.pending.value):'暂未接入';$('#mapUpd').textContent=time(snapshot.query.as_of);renderMap(snapshot.map);paintFeed();paintCharts();
}
async function refresh(){
 if(!authorized)return;const version=++requestVersion;status('正在同步演示数据…','loading');
 try{const response=await api('/api/screen/snapshot?topic='+encodeURIComponent(topic));if(version!==requestVersion||!authorized)return;
  const data=response.data;if(!data?.query||!data.metrics||!Array.isArray(data.feed?.rows)||!Array.isArray(data.map?.points))throw Error('快照数据不完整');snapshot=data;paintMetrics();status(`数据已更新 ${time(data.query.as_of)}（北京时间） · 30 秒自动刷新`);
  if(detailMode==='metric')loadDetails();else if(detailMode==='feed')paintAlert();
 }catch(error){if(version!==requestVersion||!authorized)return;if(!snapshot){$('#mapFeed').textContent='数据加载失败，请点击立即刷新重试';$('#mapEmpty').textContent='地图数据加载失败';$('#mapEmpty').hidden=false}status(`更新失败：${error.message}；${snapshot?'保留上次成功数据与更新时间；':''}点击“立即刷新”重试`,'error')}
}
function setTopic(value){
 topic=topics[value]||value;requestVersion++;detailVersion++;clearData();$$('#sideTabs .st').forEach(el=>{const on=topics[el.dataset.d]===topic;el.classList.toggle('on',on);el.setAttribute('aria-selected',String(on))});$$('.business-column').forEach(el=>{const on=topic==='all'?el.dataset.d==='sex':topics[el.dataset.d]===topic;el.classList.toggle('on',on);el.setAttribute('aria-hidden',String(!on))});$('#screenAll').setAttribute('aria-pressed',String(topic==='all'));$('[data-d="sex"] .core .lb').textContent=topic==='all'?'全部专题关注人员':'防性侵关注人员';page=1;refresh();
}
function detailRow(row){return `<tr>${[`${row.name} · ${row.id}`,row.region,row.topics?.join('、')||row.topic,date(row.occurred_at||row.completed_at),row.status||'当前关注'].map(v=>`<td>${esc(v||'—')}</td>`).join('')}</tr>`}
function detailHead(){$('#dmHead').innerHTML='<tr><th>展示标识</th><th>演示片区</th><th>专题</th><th>记录时间（北京）</th><th>状态</th></tr>';$('#dmCnt').textContent=''}
async function loadDetails(){
 if(!snapshot||!authorized)return;const version=++detailVersion,asOf=snapshot.query.as_of;detailHead();$('#dmTitle').textContent=metrics()[metric]?.label||'脱敏明细';$('#dmBody').innerHTML='<tr><td colspan="5">正在加载授权范围内的脱敏明细…</td></tr>';$('#dmPrev').disabled=true;$('#dmNext').disabled=true;$('#dmPage').textContent='正在加载…';
 try{const result=await api(`/api/screen/details?metric=${encodeURIComponent(metric)}&topic=${encodeURIComponent(topic)}&pageNum=${page}&pageSize=20&as_of=${encodeURIComponent(asOf)}`);if(version!==detailVersion||!authorized)return;
  $('#dmCnt').textContent=`${fmt(result.total)} 条`;$('#dmBody').innerHTML=result.state==='not_connected'?'<tr><td colspan="5">暂未接入</td></tr>':result.rows.length?result.rows.map(detailRow).join(''):'<tr><td colspan="5">暂无记录（统计结果为 0）</td></tr>';$('#dmPage').textContent=`第 ${page} 页 · 共 ${Math.max(1,Math.ceil(result.total/20))} 页`;$('#dmPrev').disabled=page<=1;$('#dmNext').disabled=page*20>=result.total;
 }catch(error){if(version!==detailVersion||!authorized)return;$('#dmBody').innerHTML=`<tr><td colspan="5">明细加载失败：${esc(error.message)} <button id="dmRetry">重试</button></td></tr>`;$('#dmPage').textContent='未取得明细'}
}
function openDetails(key){if(!authorized||!snapshot||!connected(metrics()[key]))return;metric=key;page=1;showDialog('#dmMask');detailMode='metric';loadDetails()}
function paintAlert(){
 detailHead();$('#dmTitle').textContent='有效预警脱敏详情';const row=snapshot?.feed.rows.find(r=>String(r.id)===selectedAlert);$('#dmBody').innerHTML=row?detailRow(row):'<tr><td colspan="5">该记录已退出当前24小时窗口或授权范围，请关闭后核对最新流水。</td></tr>';$('#dmPage').textContent='所选记录 · 随快照更新';$('#dmPrev').disabled=true;$('#dmNext').disabled=true;
}
$('#screenLoginForm').addEventListener('submit',async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector('button'),data=Object.fromEntries(new FormData(e.currentTarget));const version=++sessionVersion;button.disabled=true;$('#loginError').textContent='正在验证账号…';
 try{const response=await api('/api/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)});if(version!==sessionVersion)return;const result=response.account?response:response.data;if(result?.account?.role!=='screen')throw Error('此入口仅供大屏展示账号使用');if(!result.token)throw Error('登录响应缺少凭证，请重试');localStorage.setItem(tokenKey,result.token);e.target.querySelector('[name=password]').value='';$('#loginError').textContent='';startSession()}catch(error){if(version===sessionVersion)$('#loginError').textContent=error.message}finally{button.disabled=false}
});
$('#screenLogout').addEventListener('click',()=>{const token=localStorage.getItem(tokenKey);endSession();fetch('/api/logout',{method:'POST',headers:token?{Authorization:'Bearer '+token}:{}}).catch(()=>{});$('#screenLoginForm [name=password]').focus()});
addEventListener('storage',e=>{if(e.key===tokenKey)endSession('登录状态已在其他页面变更，请重新登录')});
$('#screenRefresh').addEventListener('click',refresh);$('#screenAll').addEventListener('click',()=>setTopic('all'));$('#feedReset').addEventListener('click',()=>{selectedRegion=null;highlightRegion();paintFeed()});
$('#mzIn').addEventListener('click',()=>map?.zoomIn());$('#mzOut').addEventListener('click',()=>map?.zoomOut());$('#mzReset').addEventListener('click',resetMap);
const bindings={'basic.totalWcn':'people','basic.local':'local','basic.other':'other','preventionSexual.total':'people','crime.total':'people','suicide.total':'people','crime.visits':'visits','suicide.visits':'visits'};
$$('[data-bind]').forEach(el=>{const key=bindings[el.dataset.bind];if(key)el.dataset.metric=key;else{el.dataset.connected='no';el.title='此分项暂未接入，不计为零'}});
$$('[data-metric]').forEach(el=>{el.textContent='—';el.disabled=true;if(el.tagName!=='BUTTON'){el.setAttribute('role','button');el.tabIndex=0;el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openDetails(el.dataset.metric)}})}});
document.addEventListener('click',e=>{const button=e.target.closest('[data-metric]');if(button)openDetails(button.dataset.metric);if(e.target.closest('#dmRetry'))loadDetails()});
$$('#sideTabs .st').forEach(el=>{el.setAttribute('role','tab');el.tabIndex=0;el.setAttribute('aria-selected',String(el.dataset.d==='sex'));el.addEventListener('click',()=>setTopic(el.dataset.d));el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();setTopic(el.dataset.d)}else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();const tabs=$$('#sideTabs .st'),next=tabs[(tabs.indexOf(el)+(e.key==='ArrowRight'?1:3))%4];next.focus();setTopic(next.dataset.d)}})});
$$('.business-column').forEach(el=>{el.setAttribute('aria-hidden',String(!el.classList.contains('on')));const chart=document.createElement('div');chart.className='disposition-chart';chart.setAttribute('aria-label','有效预警处置概览，点击对应数字可查看明细');el.querySelector('.screen-live-metrics').after(chart)});
$('#screenAll').setAttribute('aria-pressed','false');$$('.basic .bg-label')[2].textContent='外地省内盗窃前科';$('[data-d="other"] .tt').textContent='基础情况';$('#sparkChart').textContent='趋势暂未接入';
$$('.tip').forEach(el=>{el.setAttribute('role','button');el.setAttribute('aria-label','查看统计口径');el.tabIndex=0;const show=()=>{showDialog('#hmMask');$('#hmTxt').textContent='演示口径：当前有效档案中，本地户籍、暂住、学籍至少一项成立，或属于省内盗窃前科范围，按档案去重；各专题按当前有效关注独立去重。演示档案默认模拟本地户籍。学生／前科细分与外部数据未接入，不从分类推断。年度有效预警按北京时间发生年份，待处置包含往年；主任务审核办结才计为处置。日常走访按本年度审核办结的任务逐次计数。地图采用本地原创示意图，点位代表虚构责任片区，不代表人员位置。'};el.addEventListener('click',show);el.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show()}})});
['dm','hm'].forEach(prefix=>{$('#'+prefix+'Close').addEventListener('click',()=>closeDialogs());$('#'+prefix+'Mask').addEventListener('click',e=>{if(e.target===e.currentTarget)closeDialogs()})});
document.addEventListener('keydown',e=>{const dialog=$$('.dm-mask').find(el=>el.style.display==='block');if(!dialog)return;if(e.key==='Escape'){e.preventDefault();closeDialogs()}if(e.key==='Tab'){const controls=[...dialog.querySelectorAll('button:not(:disabled)')],first=controls[0],last=controls[controls.length-1];if(e.shiftKey&&document.activeElement===first){e.preventDefault();last.focus()}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first.focus()}}});
$('#dmPrev').addEventListener('click',()=>{if(page>1){page--;loadDetails()}});$('#dmNext').addEventListener('click',()=>{page++;loadDetails()});
$('#mapFeed').addEventListener('click',e=>{const el=e.target.closest('[data-alert]');if(!el||!snapshot)return;selectedAlert=el.dataset.alert;const point=snapshot.map.points.find(p=>p.alert_ids.some(id=>String(id)===selectedAlert));selectedRegion=point?String(point.id):null;highlightRegion();if(point){const marker=pointMarkers.get(String(point.id));if(marker)map.panTo(marker.getLatLng())}showDialog('#dmMask');detailMode='feed';paintAlert();paintFeed()});
$$('.basic-panel,.business-column,.map-area').forEach(el=>['tl','tr','bl','br'].forEach(p=>el.insertAdjacentHTML('beforeend',`<i class="crn ${p}"></i>`)));
function resize(){if(innerWidth>900){const scale=Math.min(innerWidth/1960,innerHeight/1110);$('#dashboard').style.transform=`translate(-50%,-50%) scale(${scale})`}if(authorized){initMap();map.invalidateSize({pan:false});resetMap();paintCharts()}}
resize();addEventListener('resize',resize);function clock(){$('#clock').textContent=date(new Date())}clock();setInterval(clock,1000);
if(localStorage.getItem(tokenKey)){const version=sessionVersion;api('/api/me').then(response=>{if(version!==sessionVersion)return;const account=response.account||response.data?.account;if(account?.role!=='screen')throw Error('当前账号不是大屏只读账号');startSession()}).catch(error=>{if(version===sessionVersion)endSession(error.message)})}else endSession();
})();
