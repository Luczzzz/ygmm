<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { router } from '../router'
import { session, taskApi, statusNames, type Task } from '../api'
import TaskRows from '../components/TaskRows.vue'
const route = useRoute()
const rows = ref<Task[]>([]), total = ref(0), page = ref(1), busy = ref(false), error = ref('')
const status = ref(String(route.query.status || '')), indicator = ref(String(route.query.indicator || '')), list = ref(String(route.query.list_id || ''))
const lists = ref<{ id: string; title: string }[]>([])
const listsError = ref('')
let generation = 0
async function load() {
  const current = ++generation, epoch = session.epoch
  busy.value = true; error.value = ''; rows.value = []
  try {
    const data = await taskApi.list({ pageNum: page.value, pageSize: 20, status: status.value, indicator: indicator.value, list_id: list.value })
    if (current !== generation || epoch !== session.epoch) return
    rows.value = data.rows; total.value = data.total
  } catch (e) { if (current === generation) error.value = (e as Error).message }
  finally { if (current === generation) busy.value = false }
}
async function filter() {
  page.value = 1
  await router.replace({ name: 'tasks', query: { ...(status.value ? { status: status.value } : {}), ...(indicator.value ? { indicator: indicator.value } : {}), ...(list.value ? { list_id: list.value } : {}) } })
}
watch(() => route.fullPath, () => { status.value = String(route.query.status || ''); indicator.value = String(route.query.indicator || ''); list.value = String(route.query.list_id || ''); void load() })
async function loadLists() {
  const epoch = session.epoch
  listsError.value = ''
  try { const data = await taskApi.lists(); if (epoch === session.epoch) lists.value = data }
  catch (e) { if (epoch === session.epoch) listsError.value = (e as Error).message }
}
onMounted(() => { void load(); void loadLists() })
</script>
<template>
  <section class="page-intro"><h1>工作清单</h1><p>按状态和标记查找本人任务。</p></section>
  <p v-if="listsError" class="error" role="alert">{{ listsError }} <van-button size="small" @click="loadLists">重试所属清单</van-button></p>
  <div class="filters">
    <label>办理状态<select aria-label="办理状态" v-model="status" @change="filter"><option value="">全部状态</option><option v-for="(label, key) in statusNames" :key="key" :value="key">{{ label }}</option></select></label>
    <label>任务标记<select aria-label="任务标记" v-model="indicator" @change="filter"><option value="">全部标记</option><option value="todo">待我办理</option><option value="new">新任务</option><option value="returned">已退回</option><option value="overdue">首次反馈逾期</option></select></label>
    <label v-if="lists.length" class="wide">所属清单<select aria-label="所属清单" v-model="list" @change="filter"><option value="">全部清单</option><option v-for="l in lists" :key="l.id" :value="l.id">{{ l.title }}</option></select></label>
  </div>
  <div class="toolbar"><van-button size="small" :disabled="busy" @click="status = ''; indicator = ''; list = ''; filter()">清除筛选</van-button><van-button size="small" :loading="busy" @click="load">刷新清单</van-button></div>
  <p v-if="busy" class="loading" role="status"><van-loading size="20" />正在加载任务…</p>
  <section v-else-if="error" class="surface"><p class="error" role="alert">{{ error }}</p><van-button @click="load">重新加载</van-button></section>
  <template v-else><TaskRows v-if="rows.length" :tasks="rows" /><van-empty v-else description="暂无符合条件的任务" /><div class="pagination"><van-button size="small" :disabled="page <= 1" @click="page--; load()">上一页</van-button><span>第 {{ page }} 页 · 共 {{ total }} 条</span><van-button size="small" :disabled="page * 20 >= total" @click="page++; load()">下一页</van-button></div></template>
</template>
