<script setup lang="ts">
import { ref } from 'vue'
import { session, request, clearSession, logout } from '../api'
import { router } from '../router'
const current = ref(''), password = ref(''), confirm = ref(''), busy = ref(false), error = ref('')
async function changePassword() {
  error.value = ''
  if (password.value !== confirm.value) { error.value = '两次新密码不一致'; return }
  busy.value = true
  try {
    await request('/password', { method: 'PUT', body: JSON.stringify({ current_password: current.value, new_password: password.value }) })
    clearSession(); await router.replace({ name: 'login' })
  } catch (e) { error.value = (e as Error).message } finally { busy.value = false }
}
async function exit() {
  busy.value = true; error.value = ''
  try { await logout() } catch { /* Local credentials must be cleared even if the network is unavailable. */ }
  finally { await router.replace({ name: 'login' }); busy.value = false }
}
</script>
<template>
  <section class="page-intro"><h1>个人中心</h1><p>管理本人账号与登录状态。</p></section>
  <section v-if="session.account" class="surface"><h2>{{ session.account.name }}</h2><dl><dt>账号</dt><dd>{{ session.account.username }}</dd><dt>角色</dt><dd>{{ session.account.role_name }}</dd><dt>所属单位</dt><dd>{{ session.account.department }}</dd></dl><p v-if="session.account.role !== 'officer'" class="review-note" role="alert">此 H5 办理入口仅供责任民警使用。当前角色可管理个人账号，请从对应入口处理业务。</p></section>
  <section class="surface"><h2>修改密码</h2><p class="muted">修改后需重新登录。</p><van-form @submit="changePassword"><van-field v-model="current" label="当前密码" type="password" autocomplete="current-password" :rules="[{ required: true, message: '请输入当前密码' }]" /><van-field v-model="password" label="新密码" type="password" autocomplete="new-password" :rules="[{ required: true, message: '请输入新密码' }, { validator: (v: string) => v.length >= 10, message: '新密码至少 10 位' }]" /><van-field v-model="confirm" label="确认新密码" type="password" autocomplete="new-password" :rules="[{ required: true, message: '请再次输入新密码' }]" /><p v-if="error" class="error" role="alert">{{ error }}</p><van-button type="primary" block class="form-submit" native-type="submit" :loading="busy" :disabled="busy">更新密码并重新登录</van-button></van-form></section>
  <div class="action-bar"><van-button block :loading="busy" :disabled="busy" @click="exit">退出登录</van-button></div>
</template>
