#!/usr/bin/env python3
"""Runnable, synthetic-data foundation for the Yang Guang Miao Miao demo."""
from __future__ import annotations
import csv, hashlib, hmac, io, json, os, secrets, sqlite3, time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlparse, parse_qs
import task_service
import alert_service
import screen_service

ROOT = Path(__file__).parent
DB_PATH = Path(os.environ.get('YGMM_DB', ROOT / 'data' / 'demo.sqlite3'))
ROLES = {
 'system_admin': '系统管理员', 'county_admin': '县局业务管理员',
 'station_lead': '派出所负责人', 'officer': '责任民警', 'screen': '大屏展示账号'
}
TOPICS = ('防性侵', '防犯罪', '防自杀', '其他')
DEMO_PASSWORD = 'Demo123!'
STATIC_TYPES = {
 '.css': 'text/css; charset=utf-8',
 '.js': 'text/javascript; charset=utf-8',
 '.csv': 'text/csv; charset=utf-8',
 '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

def now(): return datetime.now(timezone.utc).isoformat(timespec='seconds')
def digest(password, salt): return hashlib.pbkdf2_hmac('sha256', password.encode(), salt.encode(), 180_000).hex()
def connect():
 DB_PATH.parent.mkdir(parents=True, exist_ok=True)
 db = sqlite3.connect(DB_PATH, timeout=10)
 db.row_factory = sqlite3.Row
 db.execute('PRAGMA foreign_keys=ON')
 return db

def initialize():
 with connect() as db:
  db.executescript('''
   CREATE TABLE IF NOT EXISTS departments(id TEXT PRIMARY KEY,name TEXT NOT NULL,parent_id TEXT REFERENCES departments(id));
   CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY,username TEXT UNIQUE NOT NULL,name TEXT NOT NULL,role TEXT NOT NULL,department_id TEXT REFERENCES departments(id),password_hash TEXT NOT NULL,password_salt TEXT NOT NULL,active INTEGER NOT NULL DEFAULT 1);
   CREATE TABLE IF NOT EXISTS persons(id TEXT PRIMARY KEY,name TEXT NOT NULL,birth_year INTEGER NOT NULL,gender TEXT NOT NULL,phone TEXT NOT NULL,home_area TEXT NOT NULL,department_id TEXT NOT NULL REFERENCES departments(id),officer_id TEXT REFERENCES accounts(id),topics TEXT NOT NULL,categories TEXT NOT NULL,notes TEXT NOT NULL DEFAULT '',active INTEGER NOT NULL DEFAULT 1,created_at TEXT NOT NULL,updated_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS imports(id TEXT PRIMARY KEY,source TEXT NOT NULL,actor_id TEXT NOT NULL REFERENCES accounts(id),created_at TEXT NOT NULL,total INTEGER NOT NULL,created_count INTEGER NOT NULL,skipped_count INTEGER NOT NULL,rows_json TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS audit(id INTEGER PRIMARY KEY AUTOINCREMENT,actor_id TEXT NOT NULL,action TEXT NOT NULL,target_type TEXT NOT NULL,target_id TEXT NOT NULL,result TEXT NOT NULL,created_at TEXT NOT NULL);
   CREATE TABLE IF NOT EXISTS sessions(token_hash TEXT PRIMARY KEY,account_id TEXT NOT NULL REFERENCES accounts(id),expires_at INTEGER NOT NULL);
  ''')
  task_service.initialize(db)
  alert_service.initialize(db)
  screen_service.initialize(db)
  if db.execute('SELECT COUNT(*) FROM departments').fetchone()[0]: return
  depts=[('county','松阳县公安局',None),('station_a','城关派出所','county'),('station_b','西屏派出所','county')]
  db.executemany('INSERT INTO departments VALUES(?,?,?)',depts)
  people=[('admin','sysadmin','系统管理员','system_admin','county'),('county-user','county','县局业务管理员','county_admin','county'),('station-user','station','派出所负责人','station_lead','station_a'),('officer-user','officer','责任民警','officer','station_a'),('screen-user','screen','大屏展示账号','screen','county')]
  for aid,user,name,role,dept in people:
   salt=secrets.token_hex(16); db.execute('INSERT INTO accounts VALUES(?,?,?,?,?,?,?,1)',(aid,user,name,role,dept,digest(DEMO_PASSWORD,salt),salt))
  sample=[('p-1001','林小禾',2011,'女','13800000001','城关镇','station_a','officer-user',['防性侵'],['重点关注'],'虚构演示档案'),('p-1002','周予安',2010,'男','13800000002','西屏街道','station_b',None,['防犯罪','其他'],['一般关注','需走访'],'虚构演示档案')]
  for pid,name,year,gender,phone,area,dept,officer,topics,cats,notes in sample:
   db.execute('INSERT INTO persons VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(pid,name,year,gender,phone,area,dept,officer,json.dumps(topics,ensure_ascii=False),json.dumps(cats,ensure_ascii=False),notes,1,now(),now()))

def initialize_task_accounts():
 # Additional synthetic assignees make both seeded jurisdictions dispatchable,
 # including when upgrading a pre-existing T01 database.
 with connect() as db:
  for aid,username,name,dept in [('officer-b-user','officer2','西屏责任民警','station_b'),('officer-peer-user','officer3','城关协办民警','station_a')]:
   if not db.execute('SELECT 1 FROM accounts WHERE username=?',(username,)).fetchone():
    salt=secrets.token_hex(16)
    db.execute('INSERT INTO accounts VALUES(?,?,?,?,?,?,?,1)',(aid,username,name,'officer',dept,digest(DEMO_PASSWORD,salt),salt))

def safe_account(row):
 return {'id':row['id'],'username':row['username'],'name':row['name'],'role':row['role'],'role_name':ROLES[row['role']],'department_id':row['department_id'],'department':row['department_name'],'active':bool(row['active'])}
def mask_phone(value): return value[:3]+'****'+value[-4:] if len(value)>=7 else '****'
def person_json(row, full=False):
 result=dict(row); result['topics']=json.loads(result['topics']); result['categories']=json.loads(result['categories']); result['officer']=result.pop('officer_name',None)
 if not full: result['phone']=mask_phone(result['phone']); result['notes']=''
 return result

class Handler(BaseHTTPRequestHandler):
 server_version='YGMM-Demo/1.0'
 def log_message(self,*args): pass
 def send(self,status,data,content_type='application/json; charset=utf-8'):
  raw=data if isinstance(data,bytes) else (json.dumps(data,ensure_ascii=False).encode() if content_type.startswith('application/json') else str(data).encode())
  self.send_response(status); self.send_header('Content-Type',content_type); self.send_header('Content-Length',str(len(raw))); self.send_header('Cache-Control','no-store'); self.send_header('X-Content-Type-Options','nosniff'); self.end_headers(); self.wfile.write(raw)
 def body(self):
  n=int(self.headers.get('Content-Length','0'))
  if n>2_000_000: raise ValueError('请求内容过大')
  return self.rfile.read(n)
 def json_body(self): return json.loads(self.body() or b'{}')
 def request_path(self): return urlparse(self.path).path
 def auth(self):
  token=self.headers.get('Authorization','').removeprefix('Bearer ').strip()
  if not token: return None
  with connect() as db:
   row=db.execute('SELECT a.*,d.name department_name FROM sessions s JOIN accounts a ON a.id=s.account_id JOIN departments d ON d.id=a.department_id WHERE s.token_hash=? AND s.expires_at>? AND a.active=1',(hashlib.sha256(token.encode()).hexdigest(),int(time.time()))).fetchone()
  return row
 def audit(self,actor,action,kind,target,result='success'):
  with connect() as db: db.execute('INSERT INTO audit(actor_id,action,target_type,target_id,result,created_at) VALUES(?,?,?,?,?,?)',(actor,action,kind,target,result,now()))
 def fail(self,status,message): self.send(status,{'code':status,'message':message})
 def do_GET(self):
  path=self.request_path()
  if path in ('/screen','/screen/'):
   return self.send(200,(ROOT/'web'/'screen.html').read_bytes(),'text/html; charset=utf-8')
  if path in ('/','/admin/','/h5/'):
   page={'/':'admin','/admin/':'admin','/h5/':'h5','/screen/':'screen'}[path]
   return self.send(200,(ROOT/'web'/'index.html').read_bytes().replace(b'__ENTRY__',page.encode()),'text/html; charset=utf-8')
  if path.startswith('/assets/'):
   file=ROOT/'web'/Path(path).name
   if file.is_file(): return self.send(200,file.read_bytes(),STATIC_TYPES.get(file.suffix.lower(),'application/octet-stream'))
   return self.fail(404,'未找到')
  if path=='/api/health': return self.send(200,{'ok':True,'environment':'演示环境'})
  user=self.auth()
  if not user: return self.fail(401,'请先登录')
  if self.screen_request(user,'GET',path): return
  if self.alert_request(user,'GET',path): return
  if self.task_request(user,'GET',path): return
  with connect() as db:
   if path=='/api/me': return self.send(200,{'account':safe_account(user),'environment':'演示环境'})
   if path=='/api/departments':
    if user['role'] not in ('system_admin','county_admin'): return self.fail(403,'无权查看组织')
    return self.send(200,[dict(r) for r in db.execute('SELECT id,name,parent_id FROM departments ORDER BY id')])
   if path=='/api/accounts':
    if user['role']!='system_admin': return self.fail(403,'仅系统管理员可管理账号')
    rows=db.execute('SELECT a.*,d.name department_name FROM accounts a JOIN departments d ON d.id=a.department_id ORDER BY role').fetchall()
    return self.send(200,[safe_account(r) for r in rows])
   if path=='/api/persons':
    if user['role']=='screen': return self.fail(403,'大屏账号仅可访问脱敏统计')
    query=parse_qs(urlparse(self.path).query).get('q',[''])[0].strip().lower()
    sql='SELECT p.*,a.name officer_name FROM persons p LEFT JOIN accounts a ON a.id=p.officer_id WHERE p.active=1'; args=[]
    if user['role']=='station_lead': sql+=' AND p.department_id=?'; args.append(user['department_id'])
    elif user['role']=='officer': sql+=' AND (p.officer_id=? OR EXISTS(SELECT 1 FROM tasks t WHERE t.person_id=p.id AND t.officer_id=?))'; args.extend([user['id'],user['id']])
    if query: sql+=' AND (lower(p.name) LIKE ? OR p.home_area LIKE ?)'; args += [f'%{query}%',f'%{query}%']
    rows=db.execute(sql+' ORDER BY p.name',args).fetchall(); self.audit(user['id'],'list','person','*')
    return self.send(200,[person_json(r,user['role'] in ('county_admin','system_admin')) for r in rows])
   if path.startswith('/api/persons/'):
    pid=path.rsplit('/',1)[-1]; row=db.execute('SELECT p.*,a.name officer_name FROM persons p LEFT JOIN accounts a ON a.id=p.officer_id WHERE p.id=? AND p.active=1',(pid,)).fetchone()
    if not row: return self.fail(404,'档案不存在')
    if not self.can_access_person(user,row): self.audit(user['id'],'read','person',pid,'denied'); return self.fail(403,'无权查看此档案')
    self.audit(user['id'],'read','person',pid)
    return self.send(200,person_json(row,user['role'] in ('county_admin','system_admin')))
   if path=='/api/imports':
    if user['role'] not in ('system_admin','county_admin'): return self.fail(403,'无权查看导入记录')
    rows=db.execute('SELECT i.*,a.name actor_name FROM imports i JOIN accounts a ON a.id=i.actor_id ORDER BY created_at DESC').fetchall()
    return self.send(200,[{'id':r['id'],'source':r['source'],'actor':r['actor_name'],'created_at':r['created_at'],'total':r['total'],'created':r['created_count'],'skipped':r['skipped_count'],'rows':json.loads(r['rows_json'])} for r in rows])
   if path=='/api/audit':
    if user['role']!='system_admin': return self.fail(403,'仅系统管理员可查看审计记录')
    rows=db.execute('SELECT au.id,a.name actor,au.action,au.target_type,au.target_id,au.result,au.created_at FROM audit au LEFT JOIN accounts a ON a.id=au.actor_id ORDER BY au.id DESC LIMIT 200').fetchall()
    return self.send(200,[dict(r) for r in rows])
  return self.fail(404,'未找到')
 def screen_request(self,user,method,path):
  if not path.startswith('/api/screen/'): return False
  try:
   with connect() as db:
    db.execute('BEGIN')
    result=screen_service.route(db,user,method,path,parse_qs(urlparse(self.path).query))
   self.send(200,result)
  except task_service.TaskError as exc: self.fail(exc.status,exc.message)
  except sqlite3.Error: self.fail(503,'大屏数据读取失败，请稍后刷新')
  return True
 def alert_request(self,user,method,path):
  if not (path in ('/api/alerts','/api/alert-imports') or path.startswith('/api/alerts/') or path.startswith('/api/alert-imports/')): return False
  try:
   data=self.json_body() if method=='POST' else None
   if data is not None and not isinstance(data,dict): raise task_service.TaskError(400,'请求须为 JSON 对象')
   with connect() as db:
    db.execute('BEGIN IMMEDIATE')
    result=alert_service.route(db,user,method,path,data,parse_qs(urlparse(self.path).query))
   if result is None: self.fail(404,'未找到')
   else: self.send(200,result)
  except task_service.TaskError as exc: self.fail(exc.status,exc.message)
  except (ValueError,TypeError) as exc: self.fail(400,str(exc) or '请求数据无效')
  except sqlite3.IntegrityError: self.fail(409,'记录已变化或来源重复，请刷新后核对')
  return True
 def task_request(self,user,method,path):
  if not (path in ('/api/task-lists','/api/tasks','/api/dictionaries','/api/task-officers') or path.startswith('/api/tasks/')): return False
  try:
   data=self.json_body() if method=='POST' else None
   if data is not None and not isinstance(data,dict): raise task_service.TaskError(400,'请求须为 JSON 对象')
   with connect() as db:
    # Serialize state checks with their writes, feedback versions, history and audit.
    db.execute('BEGIN IMMEDIATE')
    result=task_service.route(db,user,method,path,data,parse_qs(urlparse(self.path).query))
   if result is None: self.fail(404,'未找到')
   else: self.send(200,result)
  except task_service.TaskError as exc: self.fail(exc.status,exc.message)
  except (ValueError,TypeError) as exc: self.fail(400,str(exc) or '请求数据无效')
  except sqlite3.IntegrityError: self.fail(409,'记录已变化或重复操作，请刷新后重试')
  return True
 def can_access_person(self,user,row):
  return user['role'] in ('system_admin','county_admin') or (user['role']=='station_lead' and row['department_id']==user['department_id']) or (user['role']=='officer' and (row['officer_id']==user['id'] or self.has_person_task(user,row['id'])))
 def has_person_task(self,user,pid):
  with connect() as db: return bool(db.execute('SELECT 1 FROM tasks WHERE person_id=? AND officer_id=?',(pid,user['id'])).fetchone())
 def do_POST(self):
  path=self.request_path()
  try:
   if path=='/api/login':
    data=self.json_body(); username=str(data.get('username','')); password=str(data.get('password',''))
    with connect() as db:
     row=db.execute('SELECT a.*,d.name department_name FROM accounts a JOIN departments d ON d.id=a.department_id WHERE username=? AND active=1',(username,)).fetchone()
     if not row or not hmac.compare_digest(digest(password,row['password_salt']),row['password_hash']): return self.fail(401,'账号或密码错误')
     token=secrets.token_urlsafe(32); db.execute('INSERT INTO sessions VALUES(?,?,?)',(hashlib.sha256(token.encode()).hexdigest(),row['id'],int(time.time())+43200)); db.execute('INSERT INTO audit(actor_id,action,target_type,target_id,result,created_at) VALUES(?,?,?,?,?,?)',(row['id'],'login','session',row['id'],'success',now()))
     return self.send(200,{'token':token,'account':safe_account(row),'environment':'演示环境'})
   user=self.auth()
   if not user: return self.fail(401,'请先登录')
   if self.screen_request(user,'POST',path): return
   if self.alert_request(user,'POST',path): return
   if self.task_request(user,'POST',path): return
   if path=='/api/logout':
    token=self.headers.get('Authorization','').removeprefix('Bearer ').strip()
    with connect() as db: db.execute('DELETE FROM sessions WHERE token_hash=?',(hashlib.sha256(token.encode()).hexdigest(),))
    self.audit(user['id'],'logout','session',user['id']); return self.send(200,{'ok':True})
   if path=='/api/persons':
    if user['role']!='county_admin': return self.fail(403,'仅县局业务管理员可维护档案')
    return self.save_person(user,None)
   if path=='/api/imports/persons':
    if user['role']!='county_admin': return self.fail(403,'仅县局业务管理员可导入档案')
    return self.import_people(user)
  except (ValueError,KeyError,json.JSONDecodeError) as exc: return self.fail(400,str(exc) or '请求数据无效')
  return self.fail(404,'未找到')
 def do_PUT(self):
  user=self.auth()
  if not user: return self.fail(401,'请先登录')
  if self.screen_request(user,'PUT',self.request_path()): return
  if self.alert_request(user,'PUT',self.request_path()): return
  if self.task_request(user,'PUT',self.request_path()): return
  parts=self.path.split('/')
  if len(parts)==4 and parts[:3]==['','api','persons']:
   if user['role']!='county_admin': return self.fail(403,'仅县局业务管理员可维护档案')
   return self.save_person(user,parts[-1])
  if self.path=='/api/password':
   data=self.json_body(); old=str(data.get('current_password','')); new=str(data.get('new_password',''))
   if len(new)<10: return self.fail(400,'新密码至少 10 位')
   with connect() as db:
    row=db.execute('SELECT password_hash,password_salt FROM accounts WHERE id=?',(user['id'],)).fetchone()
    if not hmac.compare_digest(digest(old,row['password_salt']),row['password_hash']): return self.fail(400,'当前密码不正确')
    salt=secrets.token_hex(16); db.execute('UPDATE accounts SET password_hash=?,password_salt=? WHERE id=?',(digest(new,salt),salt,user['id']))
   self.audit(user['id'],'change_password','account',user['id']); return self.send(200,{'ok':True})
  return self.fail(404,'未找到')
 def do_DELETE(self):
  user=self.auth()
  if not user: return self.fail(401,'请先登录')
  if self.screen_request(user,'DELETE',self.request_path()): return
  if self.alert_request(user,'DELETE',self.request_path()): return
  if self.task_request(user,'DELETE',self.request_path()): return
  parts=self.path.split('/')
  if len(parts)==4 and parts[:3]==['','api','persons']:
   if user['role']!='county_admin': return self.fail(403,'仅县局业务管理员可维护档案')
   pid=parts[-1]
   with connect() as db:
    row=db.execute('SELECT id FROM persons WHERE id=? AND active=1',(pid,)).fetchone()
    if not row: return self.fail(404,'档案不存在')
    db.execute('UPDATE persons SET active=0,updated_at=? WHERE id=?',(now(),pid))
   self.audit(user['id'],'archive','person',pid); return self.send(200,{'ok':True})
  return self.fail(404,'未找到')
 def save_person(self,user,pid):
  data=self.json_body(); required=('name','birth_year','gender','phone','home_area','department_id','topics','categories')
  missing=[key for key in required if not data.get(key)]
  if missing: return self.fail(400,'必填字段缺失：'+', '.join(missing))
  topics=list(dict.fromkeys(data['topics'])); categories=list(dict.fromkeys(data['categories']))
  if not topics or any(topic not in TOPICS for topic in topics): return self.fail(400,'专题须从四个业务专题中选择')
  if not categories or len(categories)>8 or any(len(str(c))>40 for c in categories): return self.fail(400,'分类至少一项且每项不超过 40 字')
  if not str(data['name']).strip() or len(str(data['name']))>40: return self.fail(400,'姓名长度须为 1 至 40 字')
  try: year=int(data['birth_year'])
  except (TypeError,ValueError): return self.fail(400,'出生年份无效')
  if year<1900 or year>datetime.now().year: return self.fail(400,'出生年份无效')
  is_update = bool(pid)
  with connect() as db:
   if not db.execute('SELECT 1 FROM departments WHERE id=?',(data['department_id'],)).fetchone(): return self.fail(400,'责任单位不存在')
   officer=data.get('officer_id') or None
   if officer and not db.execute("SELECT 1 FROM accounts WHERE id=? AND role='officer' AND department_id=? AND active=1",(officer,data['department_id'])).fetchone(): return self.fail(400,'责任民警须属于所选责任单位')
   if pid:
    if not db.execute('SELECT 1 FROM persons WHERE id=? AND active=1',(pid,)).fetchone(): return self.fail(404,'档案不存在')
    db.execute('UPDATE persons SET name=?,birth_year=?,gender=?,phone=?,home_area=?,department_id=?,officer_id=?,topics=?,categories=?,notes=?,updated_at=? WHERE id=?',(str(data['name']).strip(),year,str(data['gender']),str(data['phone']),str(data['home_area']),data['department_id'],officer,json.dumps(topics,ensure_ascii=False),json.dumps(categories,ensure_ascii=False),str(data.get('notes',''))[:500],now(),pid))
   else:
    pid='p-'+secrets.token_hex(6); db.execute('INSERT INTO persons VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(pid,str(data['name']).strip(),year,str(data['gender']),str(data['phone']),str(data['home_area']),data['department_id'],officer,json.dumps(topics,ensure_ascii=False),json.dumps(categories,ensure_ascii=False),str(data.get('notes',''))[:500],1,now(),now()))
  self.audit(user['id'],'update' if is_update else 'create','person',pid)
  return self.send(200,{'id':pid,'ok':True})
 def import_people(self,user):
  data=self.json_body(); text=data.get('csv','')
  if not isinstance(text,str) or len(text)>1_000_000: return self.fail(400,'CSV 文件过大或格式无效')
  reader=csv.DictReader(io.StringIO(text.lstrip('\ufeff')))
  expected={'姓名','出生年份','性别','联系电话','所在地区','责任单位','责任民警账号','业务专题','分类'}
  if not reader.fieldnames or not expected.issubset(set(reader.fieldnames)): return self.fail(400,'模板列不匹配，请下载固定模板')
  reports=[]; created=0
  with connect() as db:
   for index,row in enumerate(reader,start=2):
    reason=''
    try:
     name=(row.get('姓名') or '').strip(); year=int(row.get('出生年份') or '0'); dept=(row.get('责任单位') or '').strip(); phone=(row.get('联系电话') or '').strip(); gender=(row.get('性别') or '').strip(); area=(row.get('所在地区') or '').strip()
     topics=[s.strip() for s in (row.get('业务专题') or '').split('|') if s.strip()]; cats=[s.strip() for s in (row.get('分类') or '').split('|') if s.strip()]
     officer_login=(row.get('责任民警账号') or '').strip(); officer=db.execute("SELECT id FROM accounts WHERE username=? AND role='officer' AND department_id=? AND active=1",(officer_login,dept)).fetchone() if officer_login else None
     if not name or not phone or not area or not gender or not cats or not topics: raise ValueError('必填信息不完整')
     if year<1900 or year>datetime.now().year: raise ValueError('出生年份无效')
     if any(t not in TOPICS for t in topics): raise ValueError('业务专题无效')
     if not db.execute('SELECT 1 FROM departments WHERE id=?',(dept,)).fetchone(): raise ValueError('责任单位不存在')
     if officer_login and not officer: raise ValueError('责任民警账号与责任单位不匹配')
     if db.execute('SELECT 1 FROM persons WHERE active=1 AND name=? AND birth_year=?',(name,year)).fetchone(): raise ValueError('疑似重复档案（姓名与出生年份相同）')
     pid='p-'+secrets.token_hex(6); stamp=now()
     db.execute('INSERT INTO persons VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)',(pid,name,year,gender,phone,area,dept,officer['id'] if officer else None,json.dumps(topics,ensure_ascii=False),json.dumps(cats,ensure_ascii=False),'',1,stamp,stamp)); created+=1; reports.append({'line':index,'status':'created','reason':'已导入','person_id':pid})
    except (ValueError,TypeError) as exc: reports.append({'line':index,'status':'skipped','reason':str(exc)})
   batch='imp-'+secrets.token_hex(6); skipped=len(reports)-created
   db.execute('INSERT INTO imports VALUES(?,?,?,?,?,?,?,?)',(batch,str(data.get('source','上传 CSV 文件'))[:200],user['id'],now(),len(reports),created,skipped,json.dumps(reports,ensure_ascii=False)))
  self.audit(user['id'],'import','import_batch',batch)
  return self.send(200,{'id':batch,'total':len(reports),'created':created,'skipped':skipped,'rows':reports})

def main():
 initialize(); initialize_task_accounts(); host=os.environ.get('YGMM_HOST','127.0.0.1'); port=int(os.environ.get('PORT','8000'))
 print(f'阳光沐苗演示服务运行于 http://{host}:{port} （虚构数据）')
 ThreadingHTTPServer((host,port),Handler).serve_forever()
if __name__=='__main__': main()
