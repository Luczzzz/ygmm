"""Read-only screen projections over the shared synthetic demo records.

One SQLite read transaction and one clock anchor keep a snapshot coherent.
No business descriptions, addresses, phones or feedback bodies leave this seam.
"""
import json
from datetime import datetime, timedelta, timezone
from task_service import TaskError, STATUSES

LOCAL = timezone(timedelta(hours=8))
TOPICS = ('防性侵', '防犯罪', '防自杀', '其他')
METRICS = {'people': '当前关注人员', 'local': '生活在本地（含就读）', 'other': '外地省内盗窃前科', 'annual_valid': '年度有效预警',
           'annual_completed': '年度已处置', 'pending': '待处置（含往年）',
           'visits': '年度审核通过走访', 'recent_warnings': '滚动60分钟有效预警'}
# Authored schematic coordinates, deliberately unrelated to personal locations.
REGIONS = {'station_a': {'id': 'station_a', 'name': '城关演示片区', 'x': 34, 'y': 42},
           'station_b': {'id': 'station_b', 'name': '西屏演示片区', 'x': 62, 'y': 56}}


def initialize(db):
 """Demo-only defaults: existing/new records simulate local household residency."""
 db.executescript(''' 
 CREATE TABLE IF NOT EXISTS person_screen_scope(
 person_id TEXT PRIMARY KEY REFERENCES persons(id),
 local_household INTEGER NOT NULL DEFAULT 1 CHECK(local_household IN (0,1)),
 local_temporary INTEGER NOT NULL DEFAULT 0 CHECK(local_temporary IN (0,1)),
 local_school INTEGER NOT NULL DEFAULT 0 CHECK(local_school IN (0,1)),
 provincial_theft INTEGER NOT NULL DEFAULT 0 CHECK(provincial_theft IN (0,1)));
 INSERT OR IGNORE INTO person_screen_scope(person_id) SELECT id FROM persons;
 CREATE TRIGGER IF NOT EXISTS persons_screen_scope_insert AFTER INSERT ON persons
 BEGIN INSERT OR IGNORE INTO person_screen_scope(person_id) VALUES(NEW.id); END;
 ''')


def read_time(value):
 try:
  result = datetime.fromisoformat(value.replace('Z', '+00:00'))
  if result.tzinfo is None: raise ValueError()
  return result.astimezone(timezone.utc)
 except (TypeError, ValueError, AttributeError):
  raise TaskError(400, '时间须为带时区的 ISO 日期时间')


class ScreenQuery:
 """Shared role/topic/time boundary for summaries, details, map and feed."""
 def __init__(self, user, query):
  if user['role'] != 'screen': raise TaskError(403, '仅大屏只读账号可访问')
  self.topic = query.get('topic', ['all'])[0]
  if self.topic not in ('all', *TOPICS): raise TaskError(400, '专题无效')
  self.as_of = read_time(query['as_of'][0]) if query.get('as_of') else datetime.now(timezone.utc)
  if self.as_of > datetime.now(timezone.utc) + timedelta(seconds=5): raise TaskError(400, '查询时间不可晚于当前时间')
  # Annual counts are always this Beijing-calendar year; backlog has no lower bound.
  year = self.as_of.astimezone(LOCAL).year
  self.year_start = datetime(year, 1, 1, tzinfo=LOCAL).astimezone(timezone.utc)
  self.feed_start = self.as_of - timedelta(hours=24)
  self.warning_start = self.as_of - timedelta(minutes=60)
  self.department = user['department_id']

 def allowed(self, department):
  return self.department == 'county' or department == self.department

 def matches(self, topics):
  return self.topic == 'all' or self.topic in topics

 def within(self, value, start):
  return bool(value) and start <= read_time(value) <= self.as_of

 def metadata(self):
  return {'topic': self.topic, 'as_of': self.as_of.isoformat(),
          'year': self.as_of.astimezone(LOCAL).year, 'timezone': 'Asia/Shanghai',
          'annual_start': self.year_start.isoformat(), 'feed_start': self.feed_start.isoformat(),
          'warning_start': self.warning_start.isoformat(), 'department_id': self.department}


def masked_name(name):
 return name[:1] + '＊＊' if name else '＊＊'


def projection(db, query):
 # History stays in business tables; current screen only projects active WCN records.
 people = {r['id']: dict(r) for r in db.execute('SELECT p.id,p.name,p.active,p.department_id,p.topics,s.local_household,s.local_temporary,s.local_school,s.provincial_theft FROM persons p JOIN person_screen_scope s ON s.person_id=p.id')
           if query.allowed(r['department_id'])}
 for person in people.values():
  person['topics'] = json.loads(person['topics'])
  person['local'] = bool(person['local_household'] or person['local_temporary'] or person['local_school'])
  person['in_scope'] = person['local'] or bool(person['provincial_theft'])
 def identity(pid):
  person = people[pid]
  return {'person_ref': pid, 'name': masked_name(person['name']),
          'region': REGIONS.get(person['department_id'], {'name': '其他演示片区'})['name']}
 current = [{**identity(p['id']), 'id': p['id'], 'topics': p['topics']}
            for p in people.values() if p['active'] and p['in_scope'] and query.matches(p['topics'])]
 alerts = []
 for row in db.execute("""SELECT a.id,a.person_id,a.topic,a.occurred_at,t.id task_id,t.status task_status,t.completed_at
 FROM alerts a LEFT JOIN tasks t ON t.alert_id=a.id AND t.task_type='alert' WHERE a.status='valid'"""):
  r = dict(row)
  person = people.get(r['person_id'])
  if not person or not person['active'] or not person['in_scope'] or not query.matches([r['topic']]) or read_time(r['occurred_at']) > query.as_of: continue
  r.update(identity(r.pop('person_id')))
  r['completed'] = r['task_status'] == 'completed'
  r['status'] = '已处置' if r['completed'] else STATUSES.get(r['task_status'], '未下发')
  alerts.append(r)
 annual = [r for r in alerts if query.within(r['occurred_at'], query.year_start)]
 visits = []
 for row in db.execute("SELECT id,person_id,completed_at FROM tasks WHERE task_type='visit' AND status='completed'"):
  r = dict(row); pid = r.pop('person_id')
  if pid in people and people[pid]['active'] and people[pid]['in_scope'] and query.matches(people[pid]['topics']) and query.within(r['completed_at'], query.year_start):
   visits.append({**r, **identity(pid), 'topics': people[pid]['topics'], 'status': '审核通过'})
 groups = {'people': current, 'local': [r for r in current if people[r['id']]['local']],
           'other': [r for r in current if not people[r['id']]['local']], 'annual_valid': annual, 'annual_completed': [r for r in annual if r['completed']],
           'pending': [r for r in alerts if not r['completed']], 'visits': visits,
           'recent_warnings': [r for r in alerts if query.within(r['occurred_at'], query.warning_start)]}
 metrics = {key: {'value': len(rows), 'state': 'connected', 'label': METRICS[key]} for key, rows in groups.items()}
 metrics['annual_rate'] = {'value': round(len(groups['annual_completed']) / len(annual) * 100, 2) if annual else 0,
                           'state': 'connected', 'label': '年度预警处置率'}
 # No category/topic relation, education ledger, student breakdown or external sources exist yet.
 for key in ('student_breakdown', 'categories', 'education', 'trend', 'external_monitoring'):
  metrics[key] = {'value': None, 'state': 'not_connected', 'label': '暂未接入'}
 feed = sorted([r for r in alerts if query.within(r['occurred_at'], query.feed_start)],
               key=lambda r: (r['occurred_at'], r['id']), reverse=True)
 points = []
 for region in REGIONS.values():
  ids = [r['id'] for r in feed if people[r['person_ref']]['department_id'] == region['id']]
  if ids: points.append({**region, 'count': len(ids), 'alert_ids': ids})
 unmapped = [r['id'] for r in feed if people[r['person_ref']]['department_id'] not in REGIONS]
 return {'query': query.metadata(), 'metrics': metrics, 'groups': groups,
         'people': len(current), 'topics': {t: sum(p['active'] and p['in_scope'] and t in p['topics'] and query.matches(p['topics']) for p in people.values()) for t in TOPICS},
         'feed': {'rows': feed, 'total': len(feed), 'window_hours': 24},
         'map': {'points': points, 'unmapped_alert_ids': unmapped, 'synthetic': True,
                 'precision': 'department_schematic', 'window_hours': 24,
                 'notice': '本地原创示意图；虚构片区位置，不代表个人位置'},
         'environment': '演示环境 · 仅含虚构数据', 'refresh_seconds': 30}


def route(db, user, method, path, query):
 screen_query = ScreenQuery(user, query)
 if method != 'GET': raise TaskError(405, '大屏接口只读')
 endpoint = path.removeprefix('/api/screen/')
 if endpoint not in ('summary', 'metrics', 'details', 'feed', 'map', 'snapshot'): raise TaskError(404, '未找到')
 result = projection(db, screen_query)
 if endpoint == 'details':
  metric = query.get('metric', ['people'])[0]
  if metric not in result['metrics'] or metric == 'annual_rate': raise TaskError(400, '明细指标无效')
  try: page = max(1, int(query.get('pageNum', ['1'])[0])); size = min(200, max(1, int(query.get('pageSize', ['20'])[0])))
  except ValueError: raise TaskError(400, '分页参数无效')
  rows = result['groups'].get(metric, [])
  rows = sorted(rows, key=lambda row: row['id'])
  return {'code': 200, 'rows': rows[(page-1)*size:page*size], 'total': len(rows),
          'state': result['metrics'][metric]['state'], 'query': result['query']}
 result.pop('groups')
 if endpoint in ('map', 'feed'): return {'code': 200, 'data': {**result[endpoint], 'query': result['query']}}
 return {'code': 200, 'data': result}
