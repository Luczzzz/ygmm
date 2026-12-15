<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { session, taskApi, type Task } from '../api'
import TaskRows from '../components/TaskRows.vue'
const rows = ref<Task[]>([]), busy = ref(true), error = ref('')
const today = ref(0)
const counts = ref({ todo: 0, new: 0, returned: 0, overdue: 0 })
async function load() {
  busy.value = true; error.value = ''; rows.value = []
  const epoch = session.epoch
  try {
    const all: Task[] = []
    let page = 1, total = 0
    do { const r = await taskApi.list({ pageNum: page++, pageSize: 200 }); all.push(...r.rows); total = r.total; if (!r.rows.length) break } while (all.length < total)
    if (epoch !== session.epoch) return
    const todo = all.filter(t => ['pending_sign', 'pending_feedback', 'returned'].includes(t.status))
    today.value = all.filter(t => new Date(t.created_at).toDateString() === new Date().toDateString()).length
    counts.value = { todo: todo.length, new: all.filter(t => t.is_new).length, returned: all.filter(t => t.status === 'returned').length, overdue: all.filter(t => t.overdue).length }
    rows.value = todo.slice(0, 10)
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
onMounted(load)
</script>
<template>
  <section class="page-intro"><p class="muted">{{ session.account?.department }} · {{ session.account?.name }}</p><h1>工作首页</h1><p>仅显示本人承办任务</p></section>
  <p v-if="busy" class="loading" role="status"><van-loading size="20" />正在加载任务…</p>
  <section v-else-if="error" class="surface"><p class="error" role="alert">{{ error }}</p><van-button @click="load">重新加载</van-button></section>
  <template v-else>
    <section class="summary-strip"><span>今日下发 <strong>{{ today }}</strong></span><router-link :to="{ name: 'tasks', query: { indicator: 'todo' } }">待我办理 <strong>{{ counts.todo }}</strong><van-icon name="arrow" /></router-link></section>
    <nav class="indicator-nav" aria-label="任务提示"><router-link v-for="(label, key) in { new: '新任务', returned: '已退回', overdue: '首次反馈逾期' }" :key="key" :to="{ name: 'tasks', query: { indicator: key } }"><strong>{{ counts[key] }}</strong><span>{{ label }}</span></router-link></nav>
    <div class="section-heading"><h2>待办任务</h2><router-link to="/tasks">全部清单 <van-icon name="arrow" /></router-link></div>
    <p class="section-note">提交反馈后，需等待审核通过才会办结。</p>
    <TaskRows v-if="rows.length" :tasks="rows" /><van-empty v-else description="暂无待办任务" />
    <p v-if="counts.todo > 10" class="footnote">展示前 10 条，请在工作清单查看其余任务。</p>
  </template>
</template>
