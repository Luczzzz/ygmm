import { createRouter, createWebHistory } from 'vue-router'
import { clearSession, identity, session } from './api'
export const router = createRouter({
  history: createWebHistory('/h5/'),
  routes: [
    { path: '/login', name: 'login', component: () => import('./views/Login.vue'), meta: { title: '账号登录' } },
    { path: '/', name: 'home', component: () => import('./views/Home.vue'), meta: { title: '工作首页' } },
    { path: '/tasks', name: 'tasks', component: () => import('./views/Tasks.vue'), meta: { title: '工作清单' } },
    { path: '/tasks/:id', name: 'detail', component: () => import('./views/Detail.vue'), meta: { title: '任务详情' } },
    { path: '/tasks/:id/feedback', name: 'feedback', component: () => import('./views/Feedback.vue'), meta: { title: '处置反馈' } },
    { path: '/profile', name: 'profile', component: () => import('./views/Profile.vue'), meta: { title: '个人中心' } },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
router.beforeEach(async to => {
  if (!to.matched.length) return { name: 'home' }
  document.title = `${String(to.meta.title)} · 阳光沐苗 · 演示环境`
  if (to.name === 'login') return true
  if (!session.token) return { name: 'login', query: { redirect: to.fullPath } }
  try { await identity() } catch { clearSession(); return { name: 'login', query: { redirect: to.fullPath } } }
  if (session.account?.role !== 'officer' && to.name !== 'profile') return { name: 'profile' }
})
