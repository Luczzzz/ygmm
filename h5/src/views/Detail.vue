<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { router } from '../router'
import { taskApi, session, formatTime, latestFeedback, type Task } from '../api'
const id = String(useRoute().params.id)
const task = ref<Task>(), busy = ref(true), signing = ref(false), error = ref(''), actionError = ref('')
const actions: Record<string, string> = { dispatch: '下发任务', assign: '分配任务', transfer: '转派任务', sign: '签收任务', feedback: '提交反馈', approve: '审核通过', return: '退回补充' }
async function load() {
  task.value = undefined; busy.value = true; error.value = ''
  const epoch = session.epoch
  try { const data = await taskApi.detail(id); if (epoch === session.epoch) task.value = data }
  catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
async function sign() {
  signing.value = true; actionError.value = ''
  try { await taskApi.sign(id); await load() } catch (e) { actionError.value = (e as Error).message; await load() } finally { signing.value = false }
}
onMounted(load)
</script>
<template>
  <p v-if="busy" class="loading" role="status"><van-loading size="20" />正在加载任务…</p>
  <section v-else-if="error" class="surface"><h1>任务暂不可查看</h1><p class="error" role="alert">{{ error }}</p><p>任务可能已转派，或当前账号无权查看。</p><van-button @click="load">重新加载</van-button></section>
  <template v-else-if="task">
    <section class="detail-heading"><div class="task-labels"><van-tag type="primary" plain>{{ task.status_name }}</van-tag><van-tag v-if="task.is_new" type="success" plain>新任务</van-tag><van-tag v-if="task.overdue" type="danger" plain>首次反馈逾期（保留记录）</van-tag></div><h1>{{ task.person_name }} · {{ task.task_type_name }}</h1><p class="muted">{{ task.list_title }}</p></section>
    <section v-if="task.status === 'returned' && latestFeedback(task)?.review" class="surface review-note"><h2>退回原因</h2><p class="preserve">{{ latestFeedback(task)?.review?.reason }}</p><p>请补充上一版反馈后重新提交。</p></section>
    <section class="surface"><h2>办理要求</h2><p class="preserve">{{ task.requirements }}</p><dl><dt>截止时间</dt><dd>{{ formatTime(task.deadline) }}</dd><dt>责任归属</dt><dd>{{ task.department_name }} / {{ task.officer_name }}</dd><dt>关联信息</dt><dd>{{ task.home_area || '—' }} · {{ task.topics?.join('、') || '—' }}</dd><dt>审核路径</dt><dd>{{ task.dispatch_path === 'direct' ? '县局业务管理员一级审核' : '派出所负责人一级审核' }}</dd><dt>签收时间</dt><dd>{{ formatTime(task.signed_at) }}</dd><dt>首次提交时间</dt><dd>{{ formatTime(task.first_submitted_at) }}</dd><dt>办结时间</dt><dd>{{ formatTime(task.completed_at) }}</dd></dl></section>
    <p v-if="actionError" class="error surface" role="alert">{{ actionError }}</p>
    <div class="action-bar"><van-button v-if="task.can_sign" type="primary" :loading="signing" :disabled="signing" @click="sign">签收任务</van-button><van-button v-if="task.can_feedback" type="primary" @click="router.push({ name: 'feedback', params: { id } })">{{ task.status === 'returned' ? '补充并重新提交' : '填写处置反馈' }}</van-button></div>
    <p v-if="task.status === 'pending_review'" class="section-note">反馈已提交，等待审核通过后办结。</p>
    <section class="surface"><h2>反馈与审核历史</h2><p v-if="!task.feedback.length" class="muted">尚未提交反馈</p><article v-for="f in [...task.feedback].sort((a,b) => b.version-a.version)" :key="f.id" class="feedback-version"><h3>第 {{ f.version }} 次反馈</h3><p class="muted">{{ f.submitted_by_name }} · {{ formatTime(f.submitted_at) }}</p><dl><dt>处置时间</dt><dd>{{ formatTime(f.handled_at) }}</dd><dt>处置方式 / 结果</dt><dd>{{ f.method_label }} / {{ f.result_label }}</dd><dt>后续跟进</dt><dd>{{ f.follow_up ? '是' : '否' }}</dd></dl><p class="preserve">{{ f.content }}</p><div v-if="f.review" :class="f.review.decision === 'return' ? 'review-note' : 'approval-note'"><h3>{{ f.review.decision === 'return' ? '退回原因' : '审核通过' }}</h3><p class="preserve">{{ f.review.reason || '已通过' }}</p><p class="muted">{{ f.review.reviewed_by_name }} · {{ formatTime(f.review.reviewed_at) }}</p></div><p v-else class="muted">等待审核</p></article></section>
    <section class="surface"><h2>办理历史</h2><ol class="history"><li v-for="h in task.history.filter(h => h.action !== 'read')" :key="h.id">{{ actions[h.action] || h.action }}<template v-if="h.details.version"> · 第 {{ h.details.version }} 版</template><small>{{ h.actor_name }} · {{ formatTime(h.created_at) }}</small><p v-if="['transfer','assign'].includes(h.action)">{{ h.details.old_officer_name || '未分配' }} → {{ h.details.new_officer_name }}<br />{{ h.details.reason }}</p></li></ol></section>
  </template>
</template>
