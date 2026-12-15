import { reactive } from 'vue'

export interface Account { id: string; username: string; name: string; role: string; role_name: string; department_id: string; department: string; active: boolean }
interface Envelope<T = unknown> { code?: number; msg?: string; message?: string; data?: T; rows?: T; total?: number; token?: string; account?: Account; user?: Record<string, any>; roles?: string[] }
const tokenKey = 'ygmm-h5-token'
export const session = reactive({ token: sessionStorage.getItem(tokenKey) || '', account: null as Account | null, epoch: 0 })
export function clearSession() {
  session.epoch++
  session.token = ''
  session.account = null
  sessionStorage.removeItem(tokenKey)
}
export class ApiError extends Error { constructor(message: string, public status: number) { super(message) } }
export async function request<T = unknown>(path: string, init: RequestInit = {}): Promise<Envelope<T>> {
  const token = session.token
  const response = await fetch(`/api${path}`, { ...init, cache: 'no-store', headers: { ...(init.body ? { 'Content-Type': 'application/json' } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}), ...init.headers } })
  let body: Envelope<T>
  try { body = await response.json() } catch { throw new Error('服务器响应无效，请稍后重试') }
  if (response.status === 401 || body.code === 401) {
    if (session.token === token) clearSession()
  }
  if (!response.ok || (body.code !== undefined && body.code !== 200)) throw new ApiError(body.message || body.msg || `请求失败（${response.status}）`, response.status)
  // RuoYi: top-level token/account/user, data, rows/total, and no-data actions.
  return body
}
function accountFrom(body: Envelope): Account {
  if (body.account) return body.account
  const u = body.user
  if (!u) throw new Error('账号信息缺失，请重新登录')
  return { id: String(u.id ?? u.userId), username: u.username ?? u.userName, name: u.name ?? u.nickName, role: u.role ?? body.roles?.[0], role_name: u.role_name ?? body.roles?.[0] ?? '', department_id: String(u.department_id ?? u.deptId ?? ''), department: u.department ?? u.dept?.deptName ?? '', active: u.active ?? u.status === '0' }
}
export async function login(username: string, password: string) {
  const body = await request('/login', { method: 'POST', body: JSON.stringify({ username, password }) })
  if (!body.token) throw new Error('登录响应缺少凭证，请联系管理员')
  session.token = body.token
  sessionStorage.setItem(tokenKey, body.token)
  try { session.account = body.account || (await identity()) } catch (e) { clearSession(); throw e }
}
export async function identity() {
  const epoch = session.epoch
  let body: Envelope
  try { body = await request('/me') } catch (e) {
    // /getInfo is the upstream RuoYi identity interface; only use on absent /me.
    if (e instanceof ApiError && e.status === 404) body = await request('/getInfo')
    else throw e
  }
  if (epoch !== session.epoch) throw new Error('登录状态已变更，请重新登录')
  const account = accountFrom(body)
  session.account = account
  return account
}
export async function logout() {
  try { await request('/logout', { method: 'POST' }) } finally { clearSession() }
}
export const isOfficer = () => session.account?.active && session.account.role === 'officer'
export interface Review { decision: string; reason: string; reviewed_by_name: string; reviewed_at: string }
export interface Feedback { id: string; version: number; handled_at: string; method: string; method_label: string; result: string; result_label: string; content: string; follow_up: boolean; submitted_by_name: string; submitted_at: string; review: Review | null }
export interface History { id: number; action: string; actor_name: string; created_at: string; details: { version?: number; old_officer_name?: string; new_officer_name?: string; reason?: string } }
export interface Task { id: string; officer_id: string; person_name: string; home_area: string; topics: string[]; list_title: string; list_id: string; task_type_name: string; task_type: string; status: string; status_name: string; is_new: boolean; overdue: boolean; requirements: string; deadline: string; created_at: string; signed_at?: string; first_submitted_at?: string; completed_at?: string; department_name: string; officer_name: string; dispatch_path: string; can_sign: boolean; can_feedback: boolean; feedback: Feedback[]; history: History[] }
export interface Dictionary { options: { kind: string; value: string; label: string }[]; task_types: Record<string, string>; statuses: Record<string, string> }
export const statusNames: Record<string, string> = { pending_assignment: '待分配', pending_sign: '待签收', pending_feedback: '待反馈', pending_review: '待审核', returned: '已退回', completed: '已办结' }
export const taskApi = {
  async lists() {
    const body = await request<{ id: string; title: string }[]>('/task-lists');
    if (!Array.isArray(body.data)) throw new Error('所属清单加载失败，请重试');
    return body.data;
  },
  async list(params: Record<string, string | number> = {}) {
    const q = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))
    const body = await request<Task[]>(`/tasks?${q}`)
    if (!Array.isArray(body.rows) || typeof body.total !== 'number') throw new Error('任务列表响应不完整，请重试')
    // Server scope is authoritative. Additional UI boundary never shows another assignee.
    if (body.rows.some(t => t.officer_id !== session.account?.id)) throw new Error('任务归属已变更，请刷新后重试')
    return { rows: body.rows, total: body.total }
  },
  async detail(id: string) {
    const body = await request<Task>(`/tasks/${encodeURIComponent(id)}`)
    if (!body.data || body.data.officer_id !== session.account?.id) throw new Error('无权查看此任务，任务可能已转派')
    return body.data
  },
  async dictionaries() {
    const body = await request<Dictionary>('/dictionaries')
    if (!body.data) throw new Error('办理字典加载失败')
    return body.data
  },
  sign: (id: string) => request(`/tasks/${encodeURIComponent(id)}/sign`, { method: 'POST', body: '{}' }),
  feedback: (id: string, data: unknown) => request(`/tasks/${encodeURIComponent(id)}/feedback`, { method: 'POST', body: JSON.stringify(data) }),
}
export const formatTime = (value?: string) => value ? new Date(value).toLocaleString('zh-CN', { hour12: false }) : '—'
export function localTime(value = new Date().toISOString()) {
  const d = new Date(value)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}
export function latestFeedback(task: Task) { return [...task.feedback].sort((a, b) => b.version - a.version)[0] }
