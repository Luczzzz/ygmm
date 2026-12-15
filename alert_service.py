"""Synthetic alert registration and verification; caller owns one write transaction.

Task dispatch uses the shared task service and its unique tasks_main_alert index.
Verification status stays 'valid'; disposal is derived solely from task completion.
"""
import base64
import binascii
import csv
import io
import json
import alert_xlsx
from datetime import datetime, timedelta, timezone
import task_service as tasks

STATUSES = {'pending': '待核查', 'valid': '有效', 'duplicate': '重复', 'invalid': '无效'}
TOPICS = ('防性侵', '防犯罪', '防自杀', '其他')
COLUMNS = ['来源编号', '档案ID', '业务专题', '发生时间', '情况说明']
LOCAL = timezone(timedelta(hours=8))


def initialize(db):
 db.executescript('''
 CREATE TABLE IF NOT EXISTS alert_imports(
 id TEXT PRIMARY KEY,source TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,
 total INTEGER NOT NULL,created_count INTEGER NOT NULL,skipped_count INTEGER NOT NULL,rows_json TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS alerts(
 id TEXT PRIMARY KEY,person_id TEXT NOT NULL REFERENCES persons(id),topic TEXT NOT NULL,occurred_at TEXT NOT NULL,
 description TEXT NOT NULL,status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','valid','duplicate','invalid')),
 duplicate_of TEXT REFERENCES alerts(id),invalid_reason TEXT NOT NULL DEFAULT '',source_key TEXT UNIQUE,
 batch_id TEXT REFERENCES alert_imports(id),created_by TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,
 verified_by TEXT REFERENCES accounts(id),verified_at TEXT,
 CHECK((status='duplicate' AND duplicate_of IS NOT NULL AND duplicate_of!=id) OR (status!='duplicate' AND duplicate_of IS NULL)),
 CHECK(status!='invalid' OR length(trim(invalid_reason))>0));
 CREATE INDEX IF NOT EXISTS alerts_person_time ON alerts(person_id,occurred_at);
 CREATE TABLE IF NOT EXISTS alert_history(
 id INTEGER PRIMARY KEY AUTOINCREMENT,alert_id TEXT NOT NULL REFERENCES alerts(id),action TEXT NOT NULL,
 actor_id TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,details TEXT NOT NULL);
 ''')


def manager(user):
 if user['role'] != 'county_admin': raise tasks.TaskError(403, '仅县局业务管理员可登记、核查和下发预警')


def scope(user):
 if user['role'] == 'county_admin': return '1=1', []
 if user['role'] == 'station_lead': return 'p.department_id=?', [user['department_id']]
 if user['role'] == 'officer':
  # Alert data is only needed by the current primary-task assignee, not every
  # officer who happens to have an unrelated visit on the same person.
  return 't.officer_id=?', [user['id']]
 raise tasks.TaskError(403, '无预警业务访问权限')


SELECT = '''SELECT a.*,p.name person_name,p.department_id,p.officer_id person_officer_id,
 d.name department_name,u.name created_by_name,v.name verified_by_name,
 t.id main_task_id,t.status task_status,t.completed_at
 FROM alerts a JOIN persons p ON p.id=a.person_id JOIN departments d ON d.id=p.department_id
 JOIN accounts u ON u.id=a.created_by LEFT JOIN accounts v ON v.id=a.verified_by
 LEFT JOIN tasks t ON t.alert_id=a.id AND t.task_type='alert' '''


def get_alert(db, user, aid):
 where, args = scope(user)
 row = db.execute(SELECT+' WHERE a.id=? AND '+where, [aid]+args).fetchone()
 if not row: raise tasks.TaskError(404, '预警不存在或无权访问')
 return row


def alert_json(row):
 data = dict(row)
 data['status_name'] = STATUSES[data['status']]
 data['disposal_status'] = ('completed' if data['task_status']=='completed' else 'pending') if data['status']=='valid' else None
 data['disposal_name'] = {'completed':'已处置','pending':'待处置',None:'不计入有效预警'}[data['disposal_status']]
 data['task_status_name'] = tasks.STATUSES.get(data['task_status'], '未下发')
 return data


def history(db, user, aid, action, details=None):
 when = tasks.stamp()
 db.execute('INSERT INTO alert_history(alert_id,action,actor_id,created_at,details) VALUES(?,?,?,?,?)',
            (aid,action,user['id'],when,json.dumps(details or {},ensure_ascii=False)))
 db.execute('INSERT INTO audit(actor_id,action,target_type,target_id,result,created_at) VALUES(?,?,?,?,?,?)',
            (user['id'],action,'alert',aid,'success',when))


def create_alert(db, user, data, batch=None):
 manager(user)
 pid = tasks.required(data,'person_id',100)
 if not db.execute('SELECT 1 FROM persons WHERE id=? AND active=1',(pid,)).fetchone():
  raise tasks.TaskError(400, '档案不存在或已归档，请核对档案ID')
 topic = data.get('topic')
 if topic not in TOPICS: raise tasks.TaskError(400, '请选择四个业务专题之一')
 occurred = tasks.timestamp(data.get('occurred_at'))
 if occurred > tasks.stamp(): raise tasks.TaskError(400, '发生时间不可晚于当前时间')
 description = tasks.required(data,'description',2000)
 source = data.get('source_key') or None
 if source is not None:
  if not isinstance(source,str) or not source.strip() or len(source)>120: raise tasks.TaskError(400,'来源编号长度须为 1 至 120 字')
  source = source.strip()
  if source[0] in '=+-@': raise tasks.TaskError(400,'来源编号不能以公式符号开头')
  if db.execute('SELECT 1 FROM alerts WHERE source_key=?',(source,)).fetchone(): raise tasks.TaskError(409,'来源编号重复，原记录保持不变')
 if batch and db.execute('SELECT 1 FROM alerts WHERE person_id=? AND topic=? AND occurred_at=?',(pid,topic,occurred)).fetchone():
  raise tasks.TaskError(409,'疑似重复：档案、专题和发生时间相同，请人工核对')
 aid = tasks.identifier('alert')
 db.execute('''INSERT INTO alerts(id,person_id,topic,occurred_at,description,source_key,batch_id,created_by,created_at)
 VALUES(?,?,?,?,?,?,?,?,?)''',(aid,pid,topic,occurred,description,source,batch,user['id'],tasks.stamp()))
 history(db,user,aid,'register',{'batch_id':batch})
 return {'id':aid,'status':'pending'}


def verify(db, user, aid, data):
 manager(user)
 alert = get_alert(db,user,aid)
 if alert['status'] != 'pending': raise tasks.TaskError(409,'核查结论已保存，不可重复核查或更改')
 status = data.get('status'); duplicate = None; reason = ''
 if status not in ('valid','duplicate','invalid'): raise tasks.TaskError(400,'请选择有效、重复或无效')
 if status == 'duplicate':
  duplicate = tasks.required(data,'duplicate_of',100)
  original = get_alert(db,user,duplicate)
  if duplicate == aid or original['person_id'] != alert['person_id'] or original['status'] != 'valid':
   raise tasks.TaskError(400,'重复记录须关联同一档案的另一条有效原预警')
 if status == 'invalid': reason = tasks.required(data,'invalid_reason',2000)
 db.execute('UPDATE alerts SET status=?,duplicate_of=?,invalid_reason=?,verified_by=?,verified_at=? WHERE id=?',
            (status,duplicate,reason,user['id'],tasks.stamp(),aid))
 history(db,user,aid,'verify',{'status':status,'duplicate_of':duplicate})
 return {'id':aid,'status':status}


def dispatch(db, user, data):
 """Retrying the same alerts returns their existing tasks without another list."""
 manager(user)
 items = data.get('items')
 if not isinstance(items,list) or not 1 <= len(items) <= 200: raise tasks.TaskError(400,'请选择 1 至 200 条有效预警')
 seen=set(); pending=[]; existing=[]
 for item in items:
  if not isinstance(item,dict): raise tasks.TaskError(400,'下发项格式无效')
  aid=tasks.required(item,'alert_id',100)
  if aid in seen: raise tasks.TaskError(400,'同一批不能重复选择预警')
  seen.add(aid); alert=get_alert(db,user,aid)
  if alert['status']!='valid': raise tasks.TaskError(400,'仅已核查有效的预警可下发')
  if alert['main_task_id']:
   existing.append({'alert_id':aid,'task_id':alert['main_task_id']}); continue
  if item.get('dispatch_path','direct')!='direct': raise tasks.TaskError(400,'本入口仅支持县局直派民警')
  pending.append({'alert_id':aid,'person_id':alert['person_id'],'task_type':'alert','dispatch_path':'direct',
                  'department_id':alert['department_id'],'officer_id':item.get('officer_id'),
                  'requirements':item.get('requirements'),'deadline':item.get('deadline')})
 created=tasks.create_task_list(db,user,{'title':data.get('title'),'items':pending}) if pending else {'id':None,'task_ids':[]}
 for item,tid in zip(pending,created['task_ids']): history(db,user,item['alert_id'],'dispatch',{'task_id':tid,'list_id':created['id']})
 return {**created,'created':len(pending),'existing':existing}


def list_alerts(db, user, query):
 where,args=scope(user)
 for key in ('person_id','topic','status','batch_id'):
  value=query.get(key,[''])[0]
  if value: where+=' AND a.'+key+'=?'; args.append(value)
 disposal=query.get('disposal_status',[''])[0]
 if disposal:
  if disposal not in ('pending','completed'): raise tasks.TaskError(400,'处置状态无效')
  where+=" AND a.status='valid' AND "+("t.status='completed'" if disposal=='completed' else "(t.status IS NULL OR t.status!='completed')")
 try: page=max(1,int(query.get('pageNum',['1'])[0])); size=min(200,max(1,int(query.get('pageSize',['20'])[0])))
 except ValueError: raise tasks.TaskError(400,'分页参数无效')
 rows=db.execute(SELECT+' WHERE '+where+' ORDER BY a.created_at DESC,a.id',args).fetchall()
 # Counts and displayed rows always share the same scope and filters.
 year=datetime.now(LOCAL).year; valid=[r for r in rows if r['status']=='valid']
 annual=[r for r in valid if datetime.fromisoformat(r['occurred_at']).astimezone(LOCAL).year==year]
 completed=sum(r['task_status']=='completed' for r in annual)
 summary={'year':year,'annual_valid':len(annual),'annual_completed':completed,
          'pending':sum(r['task_status']!='completed' for r in valid),
          'annual_rate':round(completed/len(annual)*100,2) if annual else 0}
 return {'code':200,'rows':[alert_json(r) for r in rows[(page-1)*size:page*size]],'total':len(rows),'summary':summary}


def detail(db,user,aid):
 data=alert_json(get_alert(db,user,aid))
 data['history']=[{**dict(r),'details':json.loads(r['details'])} for r in db.execute(
  'SELECT h.*,u.name actor_name FROM alert_history h JOIN accounts u ON u.id=h.actor_id WHERE alert_id=? ORDER BY h.id',(aid,))]
 data['main_task']=None
 if data['main_task_id']:
  try: data['main_task']=tasks.detail(db,user,data['main_task_id'])
  except tasks.TaskError as exc:
   if exc.status!=404: raise
   # A person's current jurisdiction can differ from the task's original one.
   # Do not disclose task history outside the shared task scope.
   data['main_task_id']=None
 data['batch']=batch_detail(db,user,data['batch_id']) if data['batch_id'] and user['role']=='county_admin' else None
 history(db,user,aid,'read')
 return data


def batch_detail(db,user,bid):
 manager(user)
 row=db.execute('SELECT b.*,u.name actor_name FROM alert_imports b JOIN accounts u ON u.id=b.actor_id WHERE b.id=?',(bid,)).fetchone()
 if not row: raise tasks.TaskError(404,'导入批次不存在')
 result=dict(row); result['rows']=json.loads(result.pop('rows_json')); return result


def import_rows(data):
 """Normalize either transport into numbered rows; never evaluate XLSX formulas."""
 if ('xlsx' in data) == ('csv' in data): raise tasks.TaskError(400,'请仅提供一个 XLSX 或 CSV 文件')
 if 'xlsx' in data:
  encoded=data['xlsx']
  if not isinstance(encoded,str) or not encoded or len(encoded)>1_333_336:
   raise tasks.TaskError(400,'请上传不超过 1 MB 的 XLSX 文件（Base64 编码）')
  try: raw=base64.b64decode(encoded,validate=True)
  except (ValueError,binascii.Error): raise tasks.TaskError(400,'XLSX Base64 编码无效，请提供不带前缀的完整文件编码')
  try: return alert_xlsx.parse(raw,COLUMNS)
  except ValueError as exc: raise tasks.TaskError(400,str(exc))
 text=data['csv']
 if not isinstance(text,str) or not text.strip() or len(text.encode('utf-8'))>1_000_000:
  raise tasks.TaskError(400,'请上传不超过 1 MB 的 UTF-8 CSV 文件')
 reader=csv.reader(io.StringIO(text.lstrip('\ufeff')),strict=True)
 rows=[]
 try:
  if next(reader,None)!=COLUMNS: raise tasks.TaskError(400,'CSV 模板列不匹配，请使用固定模板的五列标题')
  for values in reader:
   if not values: continue
   rows.append((reader.line_num,values,'列数不匹配' if len(values)!=len(COLUMNS) else ''))
   if len(rows)>2000: raise tasks.TaskError(400,'单批最多 2000 行，请分批导入')
 except csv.Error as exc: raise tasks.TaskError(400,'CSV 格式无效：'+str(exc))
 return rows


def import_alerts(db,user,data):
 manager(user)
 rows=import_rows(data)
 if not rows: raise tasks.TaskError(400,'文件没有数据行')
 source=tasks.required(data,'source',200); bid=tasks.identifier('alert-import'); when=tasks.stamp()
 db.execute('INSERT INTO alert_imports VALUES(?,?,?,?,0,0,0,?)',(bid,source,user['id'],when,'[]'))
 reports=[]; created=0
 for line,values,reason in rows:
  try:
   if reason: raise tasks.TaskError(400,reason)
   entry={key:value.strip() for key,value in zip(COLUMNS,values)}
   if not entry['来源编号']: raise tasks.TaskError(400,'来源编号必填，用于重复导入核对')
   result=create_alert(db,user,{'source_key':entry['来源编号'],'person_id':entry['档案ID'],'topic':entry['业务专题'],
                             'occurred_at':entry['发生时间'],'description':entry['情况说明']},bid)
   created+=1; reports.append({'line':line,'status':'created','reason':'已导入，待人工核查','alert_id':result['id']})
  except tasks.TaskError as exc: reports.append({'line':line,'status':'skipped','reason':exc.message})
 db.execute('UPDATE alert_imports SET total=?,created_count=?,skipped_count=?,rows_json=? WHERE id=?',
            (len(reports),created,len(reports)-created,json.dumps(reports,ensure_ascii=False),bid))
 db.execute('INSERT INTO audit(actor_id,action,target_type,target_id,result,created_at) VALUES(?,?,?,?,?,?)',
            (user['id'],'import','alert_import',bid,'success',when))
 return batch_detail(db,user,bid)


def route(db,user,method,path,data=None,query=None):
 data=data or {}; query=query or {}
 if path=='/api/alerts':
  if method=='GET': return list_alerts(db,user,query)
  if method=='POST': return {'code':200,'data':create_alert(db,user,data)}
 if path=='/api/alerts/dispatch' and method=='POST': return {'code':200,'data':dispatch(db,user,data)}
 if path=='/api/alert-imports':
  manager(user)
  if method=='POST': return {'code':200,'data':import_alerts(db,user,data)}
  if method=='GET':
   ids=db.execute('SELECT id FROM alert_imports ORDER BY created_at DESC,id').fetchall()
   return {'code':200,'data':[batch_detail(db,user,r['id']) for r in ids]}
 if path=='/api/alerts/template' and method=='GET':
  manager(user)
  # Header-only template: downloading/importing it cannot create a hidden fixture.
  # Retain a CSV variant for existing API consumers.
  if query.get('format',['xlsx'])[0]=='csv':
   output=io.StringIO(); csv.writer(output).writerow(COLUMNS)
   return {'code':200,'data':{'filename':'虚构预警导入模板.csv','csv':'\ufeff'+output.getvalue(),'format':'csv'}}
  if query.get('format',['xlsx'])[0]!='xlsx': raise tasks.TaskError(400,'模板格式仅支持 xlsx 或 csv')
  return {'code':200,'data':{'filename':'虚构预警导入模板.xlsx','format':'xlsx','content_type':alert_xlsx.MIME,
                           'encoding':'base64','xlsx':base64.b64encode(alert_xlsx.template(COLUMNS)).decode('ascii')}}
 parts=path.strip('/').split('/')
 if len(parts)==3 and parts[:2]==['api','alert-imports'] and method=='GET': return {'code':200,'data':batch_detail(db,user,parts[2])}
 if parts[:2]==['api','alerts'] and len(parts) in (3,4):
  if len(parts)==3 and method=='GET': return {'code':200,'data':detail(db,user,parts[2])}
  if len(parts)==4 and parts[3]=='verify' and method=='POST': return {'code':200,'data':verify(db,user,parts[2],data)}
  if method in ('PUT','DELETE'): raise tasks.TaskError(409,'预警及办理历史不可直接修改或删除')
 return None
