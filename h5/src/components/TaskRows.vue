<script setup lang="ts">
import type { Task } from '../api'
import { formatTime } from '../api'
defineProps<{ tasks: Task[] }>()
</script>
<template>
  <ul class="task-list">
    <li v-for="t in tasks" :key="t.id">
      <router-link class="task-link" :to="{ name: 'detail', params: { id: t.id } }">
        <div class="task-labels"><van-tag plain :type="t.status === 'returned' ? 'danger' : 'primary'">{{ t.status_name }}</van-tag><van-tag v-if="t.is_new" type="success" plain>新任务</van-tag><van-tag v-if="t.overdue" type="danger" plain>首次反馈逾期</van-tag></div>
        <h3>{{ t.person_name }} · {{ t.task_type_name }}</h3><p>{{ t.list_title }}</p><p class="muted">截止 {{ formatTime(t.deadline) }}</p><span class="task-open">查看任务 <van-icon name="arrow" /></span>
      </router-link>
    </li>
  </ul>
</template>
