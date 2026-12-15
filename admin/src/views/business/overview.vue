<template>
  <BusinessPage
    title="工作首页"
    description="仅汇总授权范围内的清单。提交反馈与审核办结分别计数。"
    :error="error"
    ><template #actions
      ><el-button @click="load" :loading="loading"
        >刷新工作进度</el-button
      ></template
    ><el-skeleton v-if="loading" :rows="6" animated /><template v-else
      ><div class="progress-summary">
        <span
          >任务总数<strong>{{ tasks.length }}</strong></span
        ><span
          >已办结<strong>{{ completed }}</strong></span
        ><el-button @click="jump({ indicator: 'reviewable' })"
          >待我审核 {{ reviews.length }}</el-button
        ><el-button
          v-if="role === 'station_lead'"
          @click="jump({ indicator: 'assignable' })"
          >待我分配 {{ assignments }}</el-button
        ><el-button
          v-if="role === 'officer'"
          @click="jump({ indicator: 'todo' })"
          >待我办理 {{ todo }}</el-button
        ><el-button @click="jump({ indicator: 'overdue' })"
          >首次反馈逾期 {{ overdue }}</el-button
        >
      </div>
      <h2>{{ role === "officer" ? "待我办理" : "待我审核" }}</h2>
      <TaskTable
        :rows="
          (role === 'officer'
            ? tasks.filter((t) => t.can_sign || t.can_feedback)
            : reviews
          ).slice(0, 10)
        " />
      <h2>清单及派出所进度</h2>
      <p>仅“已办结”计入完成率；展开清单查看各派出所状态，点击名称筛选任务。</p>
      <ProgressTable :rows="lists" @filter="jump" /></template
  ></BusinessPage>
</template>
<script setup>
import useUserStore from "@/store/modules/user";
import { get, list, rowsOf } from "@/api/business";
import BusinessPage from "./components/BusinessPage.vue";
import TaskTable from "./components/TaskTable.vue";
import ProgressTable from "./components/ProgressTable.vue";
const router = useRouter(),
  role = computed(() => useUserStore().account?.role),
  loading = ref(false),
  error = ref(""),
  tasks = ref([]),
  lists = ref([]),
  reviews = computed(() => tasks.value.filter((t) => t.can_review)),
  completed = computed(
    () => tasks.value.filter((t) => t.status === "completed").length,
  ),
  assignments = computed(() => tasks.value.filter((t) => t.can_assign).length),
  todo = computed(
    () => tasks.value.filter((t) => t.can_sign || t.can_feedback).length,
  ),
  overdue = computed(() => tasks.value.filter((t) => t.overdue).length);
const jump = (query) => router.push({ path: "/business/lists", query });
async function load() {
  loading.value = true;
  error.value = "";
  try {
    lists.value = rowsOf(await get("/task-lists"));
    let all = [],
      page = 1,
      r;
    do {
      r = await list("/tasks", { pageNum: page++, pageSize: 200 });
      all.push(...r.rows);
    } while (all.length < r.total && r.rows.length);
    tasks.value = all;
  } catch (e) {
    error.value = e.message || "工作进度读取失败";
  } finally {
    loading.value = false;
  }
}
onMounted(load);
</script>
