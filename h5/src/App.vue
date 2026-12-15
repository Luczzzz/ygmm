<script setup lang="ts">
import { watch } from 'vue'
import { useRoute } from 'vue-router'
import { router } from './router'
import { session } from './api'
const route = useRoute()
watch(() => session.token, token => { if (!token && route.name !== 'login') void router.replace({ name: 'login' }) })
</script>
<template>
  <div class="app-shell">
    <div class="demo-banner">演示环境 · 仅含虚构数据</div>
    <van-nav-bar :title="String(route.meta.title || '阳光沐苗')" >
      <template v-if="['detail','feedback'].includes(String(route.name))" #left><button class="back-button" type="button" @click="router.push({ name: route.name === 'feedback' ? 'detail' : 'tasks', params: route.name === 'feedback' ? route.params : {} })"><van-icon name="arrow-left" aria-hidden="true" />返回</button></template>
    </van-nav-bar>
    <main :key="session.epoch"><router-view v-if="route.name === 'login' || session.account" :key="route.fullPath" /></main>
    <van-tabbar v-if="session.account && ['home','tasks','profile'].includes(String(route.name))" route safe-area-inset-bottom>
      <van-tabbar-item v-if="session.account.role === 'officer'" to="/" icon="wap-home-o">首页</van-tabbar-item>
      <van-tabbar-item v-if="session.account.role === 'officer'" to="/tasks" icon="todo-list-o">工作清单</van-tabbar-item>
      <van-tabbar-item to="/profile" icon="user-o">个人中心</van-tabbar-item>
    </van-tabbar>
  </div>
</template>
