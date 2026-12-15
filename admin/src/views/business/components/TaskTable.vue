<template>
  <el-table
    :data="rows"
    v-loading="loading"
    empty-text="暂无符合条件的任务，收到下发后将显示在这里"
    ><el-table-column label="人员 / 类型" min-width="160"
      ><template #default="{ row }"
        ><el-button link type="primary" @click="open(row.id)"
          >{{ row.person_name }} ·
          {{ row.task_type_name || taskTypes[row.task_type] }}</el-button
        ></template
      ></el-table-column
    ><el-table-column label="办理状态" min-width="140"
      ><template #default="{ row }"
        ><el-tag
          :type="
            row.status === 'completed'
              ? 'success'
              : row.status === 'returned'
                ? 'danger'
                : 'info'
          "
          >{{ row.status_name || statuses[row.status] }}</el-tag
        ><el-tag v-if="row.is_new" type="primary" size="small">新任务</el-tag
        ><el-tag v-if="row.overdue" type="danger" size="small"
          >首次反馈逾期</el-tag
        ></template
      ></el-table-column
    ><el-table-column
      prop="list_title"
      label="所属清单"
      min-width="150"
    /><el-table-column label="责任归属" min-width="160"
      ><template #default="{ row }"
        >{{ row.department_name }} /
        {{ row.officer_name || "待分配" }}</template
      ></el-table-column
    ><el-table-column label="截止时间" min-width="180"
      ><template #default="{ row }">{{
        fmt(row.deadline)
      }}</template></el-table-column
    ><el-table-column label="操作" fixed="right" width="100"
      ><template #default="{ row }"
        ><el-button link type="primary" @click="open(row.id)">{{
          row.can_assign
            ? "分配任务"
            : row.can_review
              ? "审核反馈"
              : row.can_transfer
                ? "查看 / 转派"
                : "查看任务"
        }}</el-button></template
      ></el-table-column
    ></el-table
  >
</template>
<script setup>
import { fmt, statuses, taskTypes } from "@/api/business";
defineProps({ rows: { type: Array, default: () => [] }, loading: Boolean });
const router = useRouter();
const open = (id) => router.push("/business/tasks/" + encodeURIComponent(id));
</script>
