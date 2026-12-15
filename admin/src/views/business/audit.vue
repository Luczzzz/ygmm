<template>
  <BusinessPage title="访问与操作审计" description="仅展示操作人、动作、记录标识和时间，不记录或回显联系电话、备注及反馈正文。审计权限须单独授予。" :error="error">
    <template #actions><el-button :loading="loading" @click="refresh">刷新记录</el-button></template>
    <el-table :data="rows" v-loading="loading" row-key="id" empty-text="暂无访问与操作记录">
      <el-table-column label="操作人" min-width="160"><template #default="{ row }">{{ row.actor_name }}<div class="section-note">{{ row.actor_id }}</div></template></el-table-column>
      <el-table-column label="操作" min-width="100"><template #default="{ row }">{{ actions[row.action] || row.action }}</template></el-table-column>
      <el-table-column label="目标类型" min-width="110"><template #default="{ row }">{{ targets[row.target_type] || row.target_type }}</template></el-table-column>
      <el-table-column prop="target_id" label="目标标识" min-width="260" show-overflow-tooltip />
      <el-table-column label="时间" min-width="180"><template #default="{ row }">{{ fmt(row.created_at) }}</template></el-table-column>
    </el-table>
    <el-pagination v-if="total" v-model:current-page="page" :page-size="20" :total="total" layout="total, prev, pager, next" @current-change="load" />
  </BusinessPage>
</template>
<script setup>
import { list, fmt } from '@/api/business';
import BusinessPage from './components/BusinessPage.vue';
const rows = ref([]), page = ref(1), total = ref(0), loading = ref(false), error = ref('');
const actions = { read: '查看详情', list: '查询列表', create: '新增档案', update: '编辑档案', archive: '归档档案', import: '导入', register: '登记预警', verify: '核查预警', dispatch: '下发任务', assign: '分配任务', transfer: '转派任务', sign: '签收任务', feedback: '提交反馈', approve: '审核通过', return: '审核退回', change_password: '修改密码' };
const targets = { person: '人员档案', task: '任务', alert: '预警', record: '办理记录', import: '档案导入批次', alert_import: '预警导入批次', account: '账号' };
let generation = 0;
async function load() {
  const current = ++generation;
  loading.value = true; error.value = ''; rows.value = [];
  try { const r = await list('/audit', { pageNum: page.value, pageSize: 20 }); if (current === generation) { rows.value = r.rows; total.value = r.total; } }
  catch (e) { if (current === generation) error.value = e.message || '审计记录读取失败，请重试'; }
  finally { if (current === generation) loading.value = false; }
}
function refresh() { page.value = 1; return load(); }
onMounted(load);
</script>
