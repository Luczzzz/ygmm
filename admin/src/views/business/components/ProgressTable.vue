<template>
  <el-table
    :data="rows"
    empty-text="暂无清单，请在人员档案或有效预警中选择对象下发任务"
    ><el-table-column type="expand"
      ><template #default="{ row }"
        ><el-table
          :data="
            Object.entries(row.departments || {}).map(([id, d]) => ({
              id,
              ...d,
            }))
          "
          style="padding: 12px 30px"
          ><el-table-column label="派出所" min-width="150"
            ><template #default="{ row: d }"
              ><el-button
                link
                type="primary"
                @click="
                  $emit('filter', { list_id: row.id, department_id: d.id })
                "
                >{{ d.name }}</el-button
              ></template
            ></el-table-column
          ><el-table-column
            prop="total"
            label="总数"
            width="70"
          /><el-table-column
            v-for="(v, k) in statuses"
            :key="k"
            :label="v"
            min-width="80"
            ><template #default="{ row: d }">{{
              d.states?.[k] || 0
            }}</template></el-table-column
          ><el-table-column label="完成率" width="120"
            ><template #default="{ row: d }"
              >{{ d.completion_rate }}%</template
            ></el-table-column
          ></el-table
        ></template
      ></el-table-column
    ><el-table-column label="清单名称" min-width="170"
      ><template #default="{ row }"
        ><el-button
          link
          type="primary"
          @click="$emit('filter', { list_id: row.id })"
          >{{ row.title }}</el-button
        ></template
      ></el-table-column
    ><el-table-column prop="total" label="总数" width="70" /><el-table-column
      v-for="(v, k) in statuses"
      :key="k"
      :label="v"
      min-width="80"
      ><template #default="{ row }">{{
        row.states?.[k] || 0
      }}</template></el-table-column
    ><el-table-column label="完成率" min-width="150"
      ><template #default="{ row }"
        ><el-progress
          :percentage="Number(row.completion_rate) || 0"
          :status="
            row.completion_rate === 100 ? 'success' : undefined
          " /></template></el-table-column
  ></el-table>
</template>
<script setup>
import { statuses } from "@/api/business";
defineProps({ rows: Array });
defineEmits(["filter"]);
</script>
