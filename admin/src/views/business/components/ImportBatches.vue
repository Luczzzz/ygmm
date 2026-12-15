<template>
  <el-drawer
    v-model="open"
    :title="`${kind === 'alerts' ? '预警' : '档案'}导入批次`"
    size="min(850px, 95vw)"
    ><el-alert
      v-if="error"
      :title="error"
      type="error"
      :closable="false" /><el-skeleton
      v-if="loading"
      :rows="5"
      animated /><el-empty
      v-else-if="!batches.length"
      description="暂无导入批次，导入固定 XLSX 模板后可在此核对结果" /><el-collapse
      v-else
      v-model="expanded"
      ><el-collapse-item
        v-for="b in batches"
        :key="b.id"
        :name="b.id"
        :title="`${b.source} · 新增 ${b.created ?? b.created_count} / 跳过 ${b.skipped ?? b.skipped_count}`"
        ><p>操作人：{{ b.actor || b.actor_name }} · {{ fmt(b.created_at) }}</p>
        <p>批次：{{ b.id }} · 共 {{ b.total }} 行</p>
        <el-table :data="b.rows || []"
          ><el-table-column
            prop="line"
            label="原始行号"
            width="95" /><el-table-column label="处理结果" width="100"
            ><template #default="{ row }">{{
              row.status === "created" ? "已导入" : "已跳过"
            }}</template></el-table-column
          ><el-table-column
            prop="reason"
            label="原因" /></el-table></el-collapse-item></el-collapse
  ></el-drawer>
</template>
<script setup>
import { get, rowsOf, fmt } from "@/api/business";
const props = defineProps({ kind: String }),
  open = ref(false),
  loading = ref(false),
  batches = ref([]),
  error = ref(""),
  expanded = ref([]);
async function show(id) {
  open.value = true;
  loading.value = true;
  error.value = "";
  try {
    batches.value = rowsOf(
      await get(props.kind === "alerts" ? "/alert-imports" : "/imports"),
    );
    expanded.value = id ? [id] : [];
  } catch (e) {
    error.value = e.message || "导入批次读取失败";
  } finally {
    loading.value = false;
  }
}
defineExpose({ show });
</script>
