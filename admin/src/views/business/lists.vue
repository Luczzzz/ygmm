<template>
  <BusinessPage
    title="清单管理"
    description="每条任务独立办理、独立审核。按清单和派出所核对各状态及完成率。"
    :error="error"
    ><template #actions
      ><el-button @click="load" :loading="loading">刷新</el-button></template
    ><el-collapse
      ><el-collapse-item title="查看清单及派出所进度" name="progress"
        ><ProgressTable
          :rows="lists"
          @filter="filterProgress" /></el-collapse-item></el-collapse
    ><el-form inline class="toolbar" @submit.prevent="search"
      ><el-form-item label="办理状态"
        ><el-select v-model="query.status" clearable placeholder="全部状态"
          ><el-option
            v-for="(v, k) in statuses"
            :key="k"
            :label="v"
            :value="k" /></el-select></el-form-item
      ><el-form-item label="任务标记"
        ><el-select v-model="query.indicator" clearable placeholder="全部标记"
          ><el-option
            v-for="(v, k) in indicators"
            :key="k"
            :label="v"
            :value="k" /></el-select></el-form-item
      ><el-form-item label="所属清单"
        ><el-select v-model="query.list_id" clearable placeholder="全部清单"
          ><el-option
            v-for="l in lists"
            :key="l.id"
            :value="l.id"
            :label="l.title" /></el-select></el-form-item
      ><el-form-item label="派出所"
        ><el-select
          v-model="query.department_id"
          clearable
          placeholder="全部授权单位"
          ><el-option
            v-for="d in departments"
            :key="d.id"
            :value="d.id"
            :label="d.name" /></el-select></el-form-item
      ><el-form-item
        ><el-button type="primary" @click="search">查询</el-button
        ><el-button @click="reset">重置</el-button></el-form-item
      ></el-form
    ><TaskTable :rows="rows" :loading="loading" /><el-pagination
      v-model:current-page="page"
      :total="total"
      :page-size="20"
      layout="total, prev, pager, next"
      @current-change="loadTasks"
  /></BusinessPage>
</template>
<script setup>
import { get, list, rowsOf, statuses } from "@/api/business";
import BusinessPage from "./components/BusinessPage.vue";
import TaskTable from "./components/TaskTable.vue";
import ProgressTable from "./components/ProgressTable.vue";
const route = useRoute(),
  router = useRouter(),
  query = ref({
    status: "",
    indicator: "",
    list_id: "",
    department_id: "",
    ...route.query,
  }),
  rows = ref([]),
  lists = ref([]),
  total = ref(0),
  page = ref(1),
  loading = ref(false),
  error = ref(""),
  indicators = {
    todo: "待办理",
    new: "新任务",
    returned: "已退回",
    overdue: "首次反馈逾期",
    reviewable: "待我审核",
    assignable: "待我分配",
  },
  departments = computed(() => [
    ...new Map(
      lists.value.flatMap((l) =>
        Object.entries(l.departments || {}).map(([id, d]) => [
          id,
          { id, name: d.name },
        ]),
      ),
    ).values(),
  ]);
async function loadTasks() {
  loading.value = true;
  error.value = "";
  try {
    const r = await list("/tasks", {
      ...query.value,
      pageNum: page.value,
      pageSize: 20,
    });
    rows.value = r.rows;
    total.value = r.total;
  } catch (e) {
    error.value = e.message || "任务读取失败";
  } finally {
    loading.value = false;
  }
}
async function load() {
  try {
    lists.value = rowsOf(await get("/task-lists"));
  } catch (e) {
    error.value = e.message;
  }
  await loadTasks();
}
function search() {
  page.value = 1;
  router.replace({ query: query.value });
  loadTasks();
}
function reset() {
  query.value = { status: "", indicator: "", list_id: "", department_id: "" };
  search();
}
function filterProgress(q) {
  query.value = {
    status: "",
    indicator: "",
    list_id: "",
    department_id: "",
    ...q,
  };
  search();
}
onMounted(load);
</script>
