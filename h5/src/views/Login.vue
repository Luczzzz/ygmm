<script setup lang="ts">
import { ref } from 'vue'
import { useRoute } from 'vue-router'
import { login, session } from '../api'
import { router } from '../router'
const route = useRoute()
const username = ref(''), password = ref(''), busy = ref(false), error = ref('')
async function submit() {
  busy.value = true; error.value = ''
  try {
    await login(username.value.trim(), password.value)
    const redirect = String(route.query.redirect || '/')
    await router.replace(session.account?.role !== 'officer' ? '/profile' : (redirect.startsWith('/') && !redirect.startsWith('//') && redirect !== '/login' ? redirect : '/'))
  } catch (e) { error.value = (e as Error).message }
  finally { busy.value = false }
}
</script>
<template>
  <section class="login-intro"><van-icon name="shield-o" size="40" /><h1>阳光沐苗</h1><p>任务有回应，办理有记录。</p></section>
  <section class="surface login-form"><h2>账号密码登录</h2><p class="muted">使用系统管理员分配的账号。</p>
    <van-form @submit="submit">
      <van-field v-model="username" name="username" label="账号" autocomplete="username" placeholder="请输入账号" :rules="[{ required: true, message: '请输入账号' }]" />
      <van-field v-model="password" name="password" label="密码" type="password" autocomplete="current-password" placeholder="请输入密码" :rules="[{ required: true, message: '请输入密码' }]" />
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <van-button class="form-submit" type="primary" block native-type="submit" :loading="busy" :disabled="busy">登录</van-button>
    </van-form>
  </section><p class="footnote">仅用于演示和测试，请勿录入真实未成年人信息。</p>
</template>
