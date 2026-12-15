"""Shared SQLite task workflow. Call mutations inside a write transaction."""
import json
import secrets
from datetime import datetime, timedelta, timezone

TASK_TYPES = {'visit': '日常走访', 'education': '帮扶教育', 'screening': '专项排摸', 'alert': '预警处置'}
STATUSES = {'pending_assignment': '待分配', 'pending_sign': '待签收', 'pending_feedback': '待反馈', 'pending_review': '待审核', 'returned': '已退回', 'completed': '已办结'}

class TaskError(Exception):
 def __init__(self, status, message): self.status, self.message = status, message

def stamp(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def identifier(prefix): return prefix + '-' + secrets.token_hex(8)
def required(data, key, limit=4000):
 value = data.get(key)
 if not isinstance(value, str) or not value.strip() or len(value) > limit: raise TaskError(400, key + ' 为必填项或长度超限')
 return value.strip()
def timestamp(value):
 try:
  dt = datetime.fromisoformat(value.replace('Z', '+00:00'))
  if dt.tzinfo is None: raise ValueError()
  return dt.astimezone(timezone.utc).isoformat(timespec='seconds')
 except (AttributeError, TypeError, ValueError): raise TaskError(400, '时间须为带时区的 ISO 日期时间')

def initialize(db):
 db.executescript('''
 CREATE TABLE IF NOT EXISTS dictionaries(kind TEXT NOT NULL,value TEXT NOT NULL,label TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1,sort_order INTEGER NOT NULL DEFAULT 0,PRIMARY KEY(kind,value));
 CREATE TABLE IF NOT EXISTS task_lists(id TEXT PRIMARY KEY,title TEXT NOT NULL,created_by TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS tasks(
 id TEXT PRIMARY KEY,list_id TEXT NOT NULL REFERENCES task_lists(id),person_id TEXT NOT NULL REFERENCES persons(id),
 task_type TEXT NOT NULL CHECK(task_type IN ('visit','education','screening','alert')),
 dispatch_path TEXT NOT NULL CHECK(dispatch_path IN ('direct','station')),
 department_id TEXT NOT NULL REFERENCES departments(id),officer_id TEXT REFERENCES accounts(id),
 status TEXT NOT NULL CHECK(status IN ('pending_assignment','pending_sign','pending_feedback','pending_review','returned','completed')),
 requirements TEXT NOT NULL,deadline TEXT NOT NULL,alert_id TEXT,
 created_by TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,updated_at TEXT NOT NULL,
 signed_at TEXT,first_submitted_at TEXT,completed_at TEXT,
 CHECK(dispatch_path!='direct' OR officer_id IS NOT NULL));
 CREATE UNIQUE INDEX IF NOT EXISTS tasks_main_alert ON tasks(alert_id) WHERE task_type='alert' AND alert_id IS NOT NULL;
 CREATE INDEX IF NOT EXISTS tasks_owner_status ON tasks(officer_id,status);
 CREATE INDEX IF NOT EXISTS tasks_list ON tasks(list_id);
 CREATE TABLE IF NOT EXISTS task_feedback(
 id TEXT PRIMARY KEY,task_id TEXT NOT NULL REFERENCES tasks(id),version INTEGER NOT NULL,
 handled_at TEXT NOT NULL,method TEXT NOT NULL,method_label TEXT NOT NULL,result TEXT NOT NULL,result_label TEXT NOT NULL,
 content TEXT NOT NULL,follow_up INTEGER NOT NULL CHECK(follow_up IN (0,1)),submitted_by TEXT NOT NULL REFERENCES accounts(id),submitted_at TEXT NOT NULL,UNIQUE(task_id,version));
 CREATE TABLE IF NOT EXISTS task_reviews(
 id TEXT PRIMARY KEY,feedback_id TEXT NOT NULL UNIQUE REFERENCES task_feedback(id),decision TEXT NOT NULL CHECK(decision IN ('approve','return')),
 reason TEXT NOT NULL,reviewed_by TEXT NOT NULL REFERENCES accounts(id),reviewed_at TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS task_history(
 id INTEGER PRIMARY KEY AUTOINCREMENT,task_id TEXT NOT NULL REFERENCES tasks(id),action TEXT NOT NULL,
 actor_id TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,feedback_id TEXT REFERENCES task_feedback(id),details TEXT NOT NULL DEFAULT '{}');
 ''')
 options = [('feedback_method','home','入户走访'),('feedback_method','phone','电话联系'),('feedback_method','school','到校了解'),('feedback_method','interview','面谈'),('feedback_result','done','已完成本次工作'),('feedback_result','follow_up','需持续跟进'),('feedback_result','unavailable','暂未联系到')]
 db.executemany('INSERT OR IGNORE INTO dictionaries(kind,value,label,sort_order) VALUES(?,?,?,?)', [(*v,i) for i,v in enumerate(options)])

def history(db, user, tid, action, feedback_id=None, details=None):
 when = stamp()
 db.execute('INSERT INTO task_history(task_id,action,actor_id,created_at,feedback_id,details) VALUES(?,?,?,?,?,?)', (tid,action,user['id'],when,feedback_id,json.dumps(details or {},ensure_ascii=False)))
 db.execute('INSERT INTO audit(actor_id,action,target_type,target_id,result,created_at) VALUES(?,?,?,?,?,?)', (user['id'],action,'task',tid,'success',when))

def scope(user, alias='t'):
 if user['role']=='county_admin': return '1=1', []
 if user['role']=='station_lead': return alias+'.department_id=?', [user['department_id']]
 if user['role']=='officer': return alias+'.officer_id=?', [user['id']]
 raise TaskError(403, '无业务任务权限')

# New means first dispatch within 24h, still awaiting the first-ever signature.
# Transfer resets signed_at, so immutable sign history must also be checked.
def new_task_cutoff(): return (datetime.now(timezone.utc)-timedelta(hours=24)).isoformat(timespec='seconds')
NEW_TASK_SQL = "t.status='pending_sign' AND t.signed_at IS NULL AND t.created_at>=? AND t.created_at<=? AND NOT EXISTS(SELECT 1 FROM task_history h WHERE h.task_id=t.id AND h.action='sign')"

TASK_SELECT = '''SELECT t.*,EXISTS(SELECT 1 FROM task_history h WHERE h.task_id=t.id AND h.action='sign') has_signed,p.name person_name,p.home_area,p.topics,a.name officer_name,d.name department_name,l.title list_title
 FROM tasks t JOIN persons p ON p.id=t.person_id LEFT JOIN accounts a ON a.id=t.officer_id
 JOIN departments d ON d.id=t.department_id JOIN task_lists l ON l.id=t.list_id'''

def get_task(db, user, tid):
 where, args = scope(user)
 row = db.execute(TASK_SELECT+' WHERE t.id=? AND '+where, [tid]+args).fetchone()
 if not row: raise TaskError(404,'任务不存在或无权访问')
 return row

def can_review(user, task):
 return user['id'] != task['officer_id'] and ((task['dispatch_path']=='direct' and user['role']=='county_admin') or (task['dispatch_path']=='station' and user['role']=='station_lead' and task['department_id']==user['department_id']))

def can_route(user, task):
 return user['role']=='station_lead' and task['department_id']==user['department_id'] and task['dispatch_path']=='station'

def task_json(row, user):
 data = dict(row)
 data['topics'] = json.loads(data['topics'])
 data['task_type_name'] = TASK_TYPES[data['task_type']]
 data['status_name'] = STATUSES[data['status']]
 data['overdue'] = (data['first_submitted_at'] or stamp()) > data['deadline']
 data['can_sign'] = user['id']==data['officer_id'] and data['status']=='pending_sign'
 data['can_feedback'] = user['id']==data['officer_id'] and data['status'] in ('pending_feedback','returned')
 data['can_review'] = can_review(user,data) and data['status']=='pending_review'
 data['can_assign'] = can_route(user,data) and data['status']=='pending_assignment'
 data['can_transfer'] = can_route(user,data) and data['status'] in ('pending_sign','pending_feedback','returned')
 data['is_new'] = (data['status']=='pending_sign' and data['signed_at'] is None and not data.pop('has_signed')
                   and new_task_cutoff() <= data['created_at'] <= stamp())
 # Always remove the internal history marker, including short-circuited states.
 data.pop('has_signed',None)
 return data

def detail(db, user, tid):
 data = task_json(get_task(db,user,tid), user)
 feedback = db.execute('SELECT f.*,a.name submitted_by_name FROM task_feedback f JOIN accounts a ON a.id=f.submitted_by WHERE task_id=? ORDER BY version', (tid,)).fetchall()
 data['feedback'] = []
 for row in feedback:
  item = dict(row); item['follow_up'] = bool(item['follow_up'])
  review = db.execute('SELECT r.*,a.name reviewed_by_name FROM task_reviews r JOIN accounts a ON a.id=r.reviewed_by WHERE feedback_id=?',(item['id'],)).fetchone()
  item['review'] = dict(review) if review else None
  data['feedback'].append(item)
 data['history'] = [dict(r) for r in db.execute('SELECT h.*,a.name actor_name FROM task_history h JOIN accounts a ON a.id=h.actor_id WHERE task_id=? ORDER BY h.id',(tid,))]
 for item in data['history']: item['details'] = json.loads(item['details'])
 return data

def create_task_list(db, user, data):
 """Shared atomic creation seam; T04 may supply verified alert items here."""
 if user['role']!='county_admin': raise TaskError(403,'仅县局业务管理员可下发')
 title = required(data,'title',120)
 items = data.get('items')
 if not isinstance(items,list) or not items or len(items)>200: raise TaskError(400,'请选择 1 至 200 条任务')
 list_id = identifier('list'); when = stamp()
 db.execute('INSERT INTO task_lists VALUES(?,?,?,?)',(list_id,title,user['id'],when))
 ids = []
 for item in items:
  if not isinstance(item,dict): raise TaskError(400,'任务格式无效')
  person = db.execute('SELECT * FROM persons WHERE id=? AND active=1',(required(item,'person_id',100),)).fetchone()
  if not person: raise TaskError(400,'档案不存在或已归档')
  kind = item.get('task_type'); path = item.get('dispatch_path','direct')
  if kind not in TASK_TYPES or path not in ('direct','station'): raise TaskError(400,'任务类型或下发路径无效')
  requirements = required(item,'requirements'); deadline = timestamp(item.get('deadline'))
  if deadline <= when: raise TaskError(400,'截止时间须晚于下发时间')
  dept = item.get('department_id') or person['department_id']; officer = item.get('officer_id') or None
  if dept != person['department_id']: raise TaskError(400,'任务责任单位须与档案辖区一致')
  if path=='direct' and not officer: raise TaskError(400,'直派须指定责任民警')
  if officer and not db.execute("SELECT 1 FROM accounts WHERE id=? AND role='officer' AND department_id=? AND active=1",(officer,dept)).fetchone(): raise TaskError(400,'责任民警须为所属派出所的在用民警')
  if path=='station' and officer: raise TaskError(400,'下发到所的任务须由负责人分配')
  alert_id = item.get('alert_id') or None
  if kind=='alert':
   # T04 owns alerts; fail closed until its verified source exists.
   if not alert_id or not db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='alerts'").fetchone(): raise TaskError(400,'预警处置须从已核查的预警下发')
   alert = db.execute('SELECT * FROM alerts WHERE id=?',(alert_id,)).fetchone()
   if not alert or alert['person_id']!=person['id'] or alert['status']!='valid': raise TaskError(400,'仅可下发已核查有效且关联本档案的预警')
   if db.execute("SELECT 1 FROM tasks WHERE alert_id=? AND task_type='alert'",(alert_id,)).fetchone(): raise TaskError(409,'该预警已有主处置任务')
  elif alert_id: raise TaskError(400,'本入口的档案任务不关联预警')
  tid = identifier('task'); ids.append(tid)
  db.execute('''INSERT INTO tasks(id,list_id,person_id,task_type,dispatch_path,department_id,officer_id,status,requirements,deadline,alert_id,created_by,created_at,updated_at)
 VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)''',(tid,list_id,person['id'],kind,path,dept,officer,'pending_sign' if path=='direct' else 'pending_assignment',requirements,deadline,alert_id,user['id'],when,when))
  history(db,user,tid,'dispatch')
 return {'id':list_id,'task_ids':ids}

def mutate_task(db, user, tid, action, data):
 task = get_task(db,user,tid)
 if action in ('assign','transfer'):
  if not can_route(user,task): raise TaskError(403,'仅本所负责人可分配或转派下发到所的任务')
  allowed = ('pending_assignment',) if action=='assign' else ('pending_sign','pending_feedback','returned')
  if task['status'] not in allowed: raise TaskError(409,'当前状态不可分配或转派；待审核须先完成审核，已办结记录受保护')
  # The responsibility department and original review path never change here.
  officer = required(data,'officer_id',100)
  target = db.execute("SELECT id,name FROM accounts WHERE id=? AND role='officer' AND department_id=? AND active=1",(officer,task['department_id'])).fetchone()
  if not target: raise TaskError(400,'责任民警须为本所的在用民警')
  if officer==task['officer_id']: raise TaskError(409,'请选择与原承办人不同的责任民警')
  if action=='transfer' and 'expected_officer_id' in data and data['expected_officer_id']!=task['officer_id']:
   raise TaskError(409,'承办人已变化，请刷新后转派')
  reason = required(data,'reason',2000) if action=='transfer' else ''
  when = stamp()
  db.execute("UPDATE tasks SET officer_id=?,status='pending_sign',signed_at=NULL,updated_at=? WHERE id=?",(officer,when,tid))
  history(db,user,tid,action,details={'old_officer_id':task['officer_id'],'old_officer_name':task['officer_name'],
   'new_officer_id':officer,'new_officer_name':target['name'],'reason':reason,'previous_status':task['status'],'transferred_at':when})
  return
 if action=='sign':
  if user['role']!='officer' or task['officer_id']!=user['id']: raise TaskError(403,'仅承办民警可签收')
  if task['status']!='pending_sign': raise TaskError(409,'任务已签收或当前状态不可签收')
  db.execute("UPDATE tasks SET status='pending_feedback',signed_at=?,updated_at=? WHERE id=?",(stamp(),stamp(),tid))
  history(db,user,tid,'sign'); return
 if action=='feedback':
  if user['role']!='officer' or task['officer_id']!=user['id']: raise TaskError(403,'仅承办民警可反馈')
  if task['status'] not in ('pending_feedback','returned'): raise TaskError(409,'仅待反馈或已退回任务可提交')
  handled = timestamp(data.get('handled_at')); content = required(data,'content')
  if handled > stamp(): raise TaskError(400,'处置时间不可晚于当前时间')
  labels = []
  for kind, key in [('feedback_method','method'),('feedback_result','result')]:
   value = required(data,key,100)
   option = db.execute('SELECT label FROM dictionaries WHERE kind=? AND value=? AND active=1',(kind,value)).fetchone()
   if not option: raise TaskError(400,'请选择字典中有效的处置方式和结果')
   labels.append(option['label'])
  if type(data.get('follow_up')) is not bool: raise TaskError(400,'请选择是否需要后续跟进')
  version = db.execute('SELECT COALESCE(MAX(version),0)+1 FROM task_feedback WHERE task_id=?',(tid,)).fetchone()[0]
  fid = identifier('feedback'); when = stamp()
  db.execute('INSERT INTO task_feedback VALUES(?,?,?,?,?,?,?,?,?,?,?,?)',(fid,tid,version,handled,data['method'],labels[0],data['result'],labels[1],content,int(data['follow_up']),user['id'],when))
  db.execute("UPDATE tasks SET status='pending_review',first_submitted_at=COALESCE(first_submitted_at,?),updated_at=? WHERE id=?",(when,when,tid))
  history(db,user,tid,'feedback',fid,{'version':version}); return
 if action=='review':
  if not can_review(user,task): raise TaskError(403,'无本下发路径审核权限，且办理人不得自审')
  if task['status']!='pending_review': raise TaskError(409,'任务当前不可审核，已办结记录受保护')
  decision = data.get('decision')
  if decision not in ('approve','return'): raise TaskError(400,'审核决定无效')
  reason = required(data,'reason',2000) if decision=='return' else str(data.get('reason') or '').strip()[:2000]
  feedback = db.execute('SELECT * FROM task_feedback WHERE task_id=? ORDER BY version DESC LIMIT 1',(tid,)).fetchone()
  if not feedback or data.get('feedback_id')!=feedback['id']: raise TaskError(409,'反馈版本已变化，请刷新后审核')
  if feedback['submitted_by']==user['id']: raise TaskError(403,'不能审核本人提交的反馈')
  when = stamp()
  db.execute('INSERT INTO task_reviews VALUES(?,?,?,?,?,?)',(identifier('review'),feedback['id'],decision,reason,user['id'],when))
  db.execute('UPDATE tasks SET status=?,completed_at=?,updated_at=? WHERE id=?',('completed' if decision=='approve' else 'returned',when if decision=='approve' else None,when,tid))
  history(db,user,tid,decision,feedback['id']); return
 raise TaskError(404,'未找到任务操作')

def list_tasks(db, user, query):
 where, args = scope(user)
 for key in ('status','list_id','person_id','department_id'):
  value = query.get(key,[''])[0]
  if value:
   where += ' AND t.'+key+'=?'; args.append(value)
 indicator = query.get('indicator',[''])[0]
 if indicator:
  if indicator=='overdue':
   where += ' AND COALESCE(t.first_submitted_at,?)>t.deadline'; args.append(stamp())
  elif indicator=='todo':
   where += " AND t.status IN ('pending_sign','pending_feedback','returned')"
  elif indicator=='reviewable':
   where += " AND t.status='pending_review' AND t.officer_id!=?"; args.append(user['id'])
   if user['role']=='county_admin': where += " AND t.dispatch_path='direct'"
   elif user['role']=='station_lead': where += " AND t.dispatch_path='station'"
   else: where += ' AND 1=0'
  elif indicator=='assignable':
   where += " AND t.status='pending_assignment' AND t.dispatch_path='station'"
   if user['role']!='station_lead': where += ' AND 1=0'
  elif indicator=='new':
   where += ' AND '+NEW_TASK_SQL; args.extend([new_task_cutoff(),stamp()])
  elif indicator=='returned':
   where += " AND t.status='returned'"
  else: raise TaskError(400,'任务标记筛选无效')
 try: page=max(1,int(query.get('pageNum',['1'])[0])); size=min(200,max(1,int(query.get('pageSize',['20'])[0])))
 except ValueError: raise TaskError(400,'分页参数无效')
 total = db.execute('SELECT COUNT(*) FROM tasks t WHERE '+where,args).fetchone()[0]
 rows = db.execute(TASK_SELECT+' WHERE '+where+' ORDER BY t.created_at DESC,t.id LIMIT ? OFFSET ?',args+[size,(page-1)*size]).fetchall()
 return {'code':200,'msg':'查询成功','rows':[task_json(r,user) for r in rows],'total':total}

def list_summaries(db,user):
 where,args=scope(user)
 rows=db.execute('SELECT t.list_id,l.title,l.created_at,t.status,t.department_id,d.name department_name FROM tasks t JOIN departments d ON d.id=t.department_id JOIN task_lists l ON l.id=t.list_id WHERE '+where+' ORDER BY l.created_at DESC',args).fetchall()
 result={}
 for r in rows:
  item=result.setdefault(r['list_id'],{'id':r['list_id'],'title':r['title'],'created_at':r['created_at'],'total':0,'completed':0,'states':{s:0 for s in STATUSES},'departments':{}})
  item['total']+=1; item['states'][r['status']]+=1; item['completed']+=r['status']=='completed'
  counts=item['departments'].setdefault(r['department_id'],{'name':r['department_name'],'total':0,'completed':0,'states':{s:0 for s in STATUSES}})
  counts['total']+=1; counts['completed']+=r['status']=='completed'; counts['states'][r['status']]+=1
 for item in result.values():
  item['completion_rate']=round(item['completed']/item['total']*100,2)
  for counts in item['departments'].values(): counts['completion_rate']=round(counts['completed']/counts['total']*100,2)
 return list(result.values())

def route(db,user,method,path,data=None,query=None):
 """Return response envelope or None if this path belongs to another service."""
 query=query or {}; data=data or {}
 if method=='GET' and path=='/api/dictionaries':
  scope(user)
  options=[dict(r) for r in db.execute('SELECT kind,value,label FROM dictionaries WHERE active=1 ORDER BY sort_order,value')]
  return {'code':200,'data':{'options':options,'task_types':TASK_TYPES,'statuses':STATUSES}}
 if method=='GET' and path=='/api/task-officers':
  if user['role'] not in ('county_admin','station_lead'): raise TaskError(403,'无权查看承办民警选项')
  sql="SELECT id,name,username,department_id FROM accounts WHERE role='officer' AND active=1"; args=[]
  if user['role']=='station_lead': sql+=' AND department_id=?'; args=[user['department_id']]
  return {'code':200,'data':[dict(r) for r in db.execute(sql+' ORDER BY name',args)]}
 if path=='/api/task-lists':
  if method=='GET': return {'code':200,'data':list_summaries(db,user)}
  if method=='POST': return {'code':200,'data':create_task_list(db,user,data)}
 if path=='/api/tasks' and method=='GET': return list_tasks(db,user,query)
 parts=path.strip('/').split('/')
 if len(parts) in (3,4) and parts[:2]==['api','tasks']:
  if len(parts)==3 and method=='GET':
   result=detail(db,user,parts[2]); history(db,user,parts[2],'read')
   return {'code':200,'data':result}
  if len(parts)==4 and method=='POST':
   mutate_task(db,user,parts[2],parts[3],data)
   return {'code':200,'msg':'操作成功'}
  if method in ('PUT','DELETE'): raise TaskError(409,'任务及已办结历史不可直接修改或删除')
 return None
