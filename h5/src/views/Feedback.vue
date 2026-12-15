<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useRoute } from 'vue-router'
import { router } from '../router'
import { taskApi, session, localTime, latestFeedback, type Task, type Dictionary } from '../api'
const id = String(useRoute().params.id)
const task = ref<Task>(), dict = ref<Dictionary>(), busy = ref(true), saving = ref(false), error = ref(''), errors = ref<Record<string, string>>({})
const form = reactive({ handled_at: localTime(), method: '', result: '', content: '', follow_up: '' })
const returnReason = ref('')
async function load() {
  busy.value = true; error.value = ''; task.value = undefined
  const epoch = session.epoch
  try {
    const [t, d] = await Promise.all([taskApi.detail(id), taskApi.dictionaries()])
    if (epoch !== session.epoch) return
    if (!t.can_feedback) throw new Error('当前任务不可反馈，请返回详情核对最新状态')
    task.value = t; dict.value = d
    if (t.status === 'returned') {
      const previous = latestFeedback(t)
      if (previous) {
        form.handled_at = localTime(previous.handled_at); form.method = previous.method; form.result = previous.result; form.content = previous.content; form.follow_up = previous.follow_up ? 'true' : 'false'
        returnReason.value = previous.review?.reason || ''
      }
    }
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
async function submit() {
  const e: Record<string, string> = {}
  const handled = new Date(form.handled_at)
  if (!form.handled_at || Number.isNaN(handled.getTime())) e.handled_at = '请填写处置时间'
  else if (handled.getTime() > Date.now()) e.handled_at = '处置时间不能晚于当前时间'
  if (!dict.value?.options.some(o => o.kind === 'feedback_method' && o.value === form.method)) e.method = '请选择处置方式'
  if (!dict.value?.options.some(o => o.kind === 'feedback_result' && o.value === form.result)) e.result = '请选择处置结果'
  if (!form.content.trim()) e.content = '请填写具体反馈'
  if (!['true', 'false'].includes(form.follow_up)) e.follow_up = '请选择是否需要后续跟进'
  errors.value = e
  if (Object.keys(e).length) return
  saving.value = true; error.value = ''
  try {
    await taskApi.feedback(id, { handled_at: handled.toISOString(), method: form.method, result: form.result, content: form.content.trim(), follow_up: form.follow_up === 'true' })
    await router.replace({ name: 'detail', params: { id } })
  } catch (e) { error.value = (e as Error).message } finally { saving.value = false }
}
onMounted(load)
</script>
<template>
  <section class="page-intro"><h1>处置反馈</h1><p>五项均需填写。逾期任务仍可提交。</p></section>
  <p v-if="busy" class="loading" role="status"><van-loading size="20" />正在加载表单…</p>
  <template v-else>
    <section v-if="!task" class="surface"><p class="error" role="alert">{{ error }}</p><van-button @click="load">重新加载</van-button></section>
    <template v-else>
      <section v-if="returnReason" class="surface review-note"><h2>退回原因</h2><p class="preserve">{{ returnReason }}</p><p>已带入上一版反馈。重提后保留原版本。</p></section>
      <form class="feedback-form" novalidate @submit.prevent="submit">
        <label for="handled-at">处置时间</label><input id="handled-at" v-model="form.handled_at" type="datetime-local" required :aria-invalid="!!errors.handled_at" aria-describedby="time-error" /><p v-if="errors.handled_at" id="time-error" class="field-error" role="alert">{{ errors.handled_at }}</p>
        <label for="method">处置方式</label><select id="method" v-model="form.method" required :aria-invalid="!!errors.method" aria-describedby="method-error"><option value="">请选择</option><option v-for="o in dict?.options.filter(o => o.kind === 'feedback_method')" :key="o.value" :value="o.value">{{ o.label }}</option></select><p v-if="errors.method" id="method-error" class="field-error" role="alert">{{ errors.method }}</p>
        <label for="result">处置结果</label><select id="result" v-model="form.result" required :aria-invalid="!!errors.result" aria-describedby="result-error"><option value="">请选择</option><option v-for="o in dict?.options.filter(o => o.kind === 'feedback_result')" :key="o.value" :value="o.value">{{ o.label }}</option></select><p v-if="errors.result" id="result-error" class="field-error" role="alert">{{ errors.result }}</p>
        <label for="content">具体反馈</label><textarea id="content" v-model="form.content" rows="6" maxlength="4000" required placeholder="请记录本次处置情况和联系结果" :aria-invalid="!!errors.content" aria-describedby="content-error" /><p class="hint">{{ form.content.length }} / 4000 字</p><p v-if="errors.content" id="content-error" class="field-error" role="alert">{{ errors.content }}</p>
        <fieldset><legend>是否需要后续跟进</legend><label><input v-model="form.follow_up" type="radio" name="follow_up" value="true" />是</label><label><input v-model="form.follow_up" type="radio" name="follow_up" value="false" />否</label></fieldset><p v-if="errors.follow_up" class="field-error" role="alert">{{ errors.follow_up }}</p>
        <p v-if="error" class="error" role="alert">{{ error }}</p><van-button class="form-submit" type="primary" block native-type="submit" :loading="saving" :disabled="saving">提交审核</van-button>
      </form>
    </template>
  </template>
</template>
