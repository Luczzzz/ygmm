<template>
  <BusinessPage
    title="人员档案"
    description="同一人跨专题共用一份档案。查询与详情仅展示当前账号授权范围。"
    :error="error"
    ><template #actions
      ><template v-if="county"
        ><el-button type="primary" @click="edit()">新增档案</el-button
        ><el-button
          @click="dispatch.show(selected)"
          :disabled="!selected.length"
          >下发所选档案任务</el-button
        ></template
      ></template
    ><el-form inline @submit.prevent="load"
      ><el-form-item label="姓名 / 地区"
        ><el-input
          v-model="query"
          placeholder="输入姓名或所在地区"
          clearable
          @keyup.enter="load" /></el-form-item
      ><el-form-item label="业务专题"
        ><el-select v-model="topic" clearable placeholder="全部专题"
          ><el-option
            v-for="t in topics"
            :key="t"
            :value="t" /></el-select></el-form-item
      ><el-form-item
        ><el-button type="primary" @click="load">查询</el-button
        ><el-button
          @click="
            query = '';
            topic = '';
            load();
          "
          >重置</el-button
        ></el-form-item
      ></el-form
    >
    <div v-if="county" class="toolbar">
      <el-button @click="download">下载档案 XLSX 模板</el-button
      ><el-button :loading="importing" @click="fileInput.click()"
        >导入档案 XLSX</el-button
      ><input
        ref="fileInput"
        type="file"
        accept=".xlsx"
        aria-label="导入档案 XLSX"
        hidden
        @change="upload"
      /><el-button @click="batches.show()">导入批次</el-button
      ><span>重复或存疑行跳过，保留原档案与办理历史。</span>
    </div>
    <el-table
      :data="visible"
      v-loading="loading"
      row-key="id"
      @selection-change="selected = $event"
      empty-text="暂无符合条件的档案，可调整查询条件"
      ><el-table-column
        v-if="county"
        type="selection"
        width="45"
      /><el-table-column
        prop="name"
        label="姓名"
        min-width="100"
      /><el-table-column
        prop="birth_year"
        label="出生年份"
        width="95"
      /><el-table-column
        prop="home_area"
        label="所在地区"
        min-width="110"
      /><el-table-column label="责任归属" min-width="160"
        ><template #default="{ row }"
          >{{ departmentName(row.department_id) }} /
          {{ row.officer || row.officer_name || "未指定民警" }}</template
        ></el-table-column
      ><el-table-column label="专题 / 分类" min-width="200"
        ><template #default="{ row }"
          ><div v-for="t in row.topics" :key="t">
            {{ t }}：{{
              (row.topic_categories?.[t] || row.categories || []).join("、")
            }}
          </div></template
        ></el-table-column
      ><el-table-column
        prop="phone"
        label="联系电话"
        min-width="130"
      /><el-table-column label="操作" fixed="right" :width="county ? 210 : 85"
        ><template #default="{ row }"
          ><el-button link type="primary" @click="detail(row.id)"
            >详情</el-button
          ><template v-if="county"
            ><el-button link type="primary" @click="edit(row.id)"
              >编辑</el-button
            ><el-button link type="danger" @click="archive(row)"
              >删除 / 归档</el-button
            ></template
          ></template
        ></el-table-column
      ></el-table
    ><el-pagination
      v-if="filtered.length"
      v-model:current-page="page"
      :page-size="20"
      layout="total, prev, pager, next"
      :total="filtered.length" />
    <el-dialog
      v-model="editing"
      :title="form.id ? '编辑档案' : '新增档案'"
      width="min(850px,95vw)"
      :close-on-click-modal="false"
      ><el-alert
        v-if="formError"
        :title="formError"
        type="error"
        :closable="false"
      /><el-form
        ref="formRef"
        :model="form"
        :rules="rules"
        label-width="120px"
        :disabled="saving"
        ><el-row :gutter="20"
          ><el-col :sm="12"
            ><el-form-item label="姓名" prop="name"
              ><el-input
                v-model="form.name"
                maxlength="40" /></el-form-item></el-col
          ><el-col :sm="12"
            ><el-form-item label="出生年份" prop="birth_year"
              ><el-input-number
                v-model="form.birth_year"
                :min="1900"
                :max="new Date().getFullYear()" /></el-form-item></el-col
          ><el-col :sm="12"
            ><el-form-item label="性别" prop="gender"
              ><el-select v-model="form.gender"
                ><el-option
                  v-for="g in ['男', '女', '未知']"
                  :key="g"
                  :value="g" /></el-select></el-form-item></el-col
          ><el-col :sm="12"
            ><el-form-item label="联系电话" prop="phone"
              ><el-input
                v-model="form.phone"
                maxlength="30" /></el-form-item></el-col></el-row
        ><el-form-item label="所在地区" prop="home_area"
          ><el-input v-model="form.home_area" maxlength="120" /></el-form-item
        ><el-form-item label="责任单位" prop="department_id"
          ><el-select
            v-model="form.department_id"
            @change="form.officer_id = ''"
            ><el-option
              v-for="d in departments.filter((d) => d.id !== 'county')"
              :key="d.id"
              :value="d.id"
              :label="d.name" /></el-select></el-form-item
        ><el-form-item label="责任民警"
          ><el-select
            v-model="form.officer_id"
            clearable
            placeholder="可暂不指定"
            ><el-option
              v-for="o in officers.filter(
                (o) => o.department_id === form.department_id,
              )"
              :key="o.id"
              :value="o.id"
              :label="`${o.name} (${o.username})`" /></el-select></el-form-item
        ><el-form-item label="本地生活范围"
          ><el-checkbox v-model="form.local_household">户籍在本地</el-checkbox
          ><el-checkbox v-model="form.local_temporary"
            >暂住登记在本地</el-checkbox
          ><el-checkbox v-model="form.local_school">学籍在本地</el-checkbox
          ><el-checkbox v-model="form.provincial_theft"
            >全省盗窃前科对接范围</el-checkbox
          ></el-form-item
        ><el-form-item label="业务专题" prop="topics"
          ><el-checkbox-group v-model="form.topics"
            ><el-checkbox v-for="t in topics" :key="t" :value="t">{{
              t
            }}</el-checkbox></el-checkbox-group
          ></el-form-item
        >
        <p class="section-note">
          各专题分别维护分类，可同时关联多个专题，每个专题可填写多个分类。
        </p>
        <el-form-item
          v-for="t in form.topics"
          :key="t"
          :label="`${t}分类`"
          :prop="`topic_categories.${t}`"
          :rules="{
            type: 'array',
            required: true,
            min: 1,
            message: '请至少填写一个分类',
            trigger: 'change',
          }"
          ><el-select
            v-model="form.topic_categories[t]"
            multiple
            filterable
            allow-create
            default-first-option
            placeholder="输入分类后按 Enter，可添加多项" /></el-form-item
        ><el-form-item v-if="form.id" label="备注操作"
          ><el-select v-model="form.notes_action" aria-label="备注操作"
            ><el-option value="preserve" label="保留原备注（默认）" />
            <el-option value="replace" label="替换备注" />
            <el-option value="clear" label="清空备注" /></el-select
          ><p class="section-note">原备注不回显；保留不会修改原文，清空将删除原备注。</p></el-form-item
        ><el-form-item v-if="!form.id || form.notes_action === 'replace'" label="备注"
          ><el-input
            v-model="form.notes"
            type="textarea"
            :rows="3"
            maxlength="500" /></el-form-item></el-form
      ><template #footer
        ><el-button @click="editing = false" :disabled="saving">取消</el-button
        ><el-button type="primary" :loading="saving" @click="save"
          >保存档案</el-button
        ></template
      ></el-dialog
    >
    <el-drawer v-model="showDetail" title="人员档案详情" size="min(1000px,95vw)"
      ><el-skeleton v-if="detailLoading" :rows="8" animated /><template
        v-else-if="person"
        ><el-descriptions :column="2" border
          ><el-descriptions-item label="姓名">{{
            person.name
          }}</el-descriptions-item
          ><el-descriptions-item label="出生年份">{{
            person.birth_year
          }}</el-descriptions-item
          ><el-descriptions-item label="性别">{{
            person.gender
          }}</el-descriptions-item
          ><el-descriptions-item label="联系电话">{{
            person.phone
          }}</el-descriptions-item
          ><el-descriptions-item label="所在地区">{{
            person.home_area
          }}</el-descriptions-item
          ><el-descriptions-item label="责任归属"
            >{{ departmentName(person.department_id) }} /
            {{
              person.officer || person.officer_name || "未指定"
            }}</el-descriptions-item
          ><el-descriptions-item label="专题分类" :span="2"
            ><p v-for="t in person.topics" :key="t">
              {{ t }}：{{
                (person.topic_categories?.[t] || person.categories || []).join(
                  "、",
                )
              }}
            </p></el-descriptions-item
          ><el-descriptions-item label="备注" :span="2">{{
            person.notes_present ? "已脱敏" : "—"
          }}</el-descriptions-item></el-descriptions
        >
        <h3>授权范围内关联预警（{{ relatedAlerts.length }}）</h3>
        <el-table :data="relatedAlerts" empty-text="暂无关联预警"
          ><el-table-column prop="topic" label="专题" /><el-table-column
            prop="status_name"
            label="核查状态"
          /><el-table-column
            prop="disposal_name"
            label="处置状态"
          /><el-table-column label="查看"
            ><template #default="{ row }"
              ><el-button
                link
                type="primary"
                @click="
                  router.push({
                    path: '/business/alerts',
                    query: { id: row.id },
                  })
                "
                >预警详情</el-button
              ></template
            ></el-table-column
          ></el-table
        >
        <h3>授权范围内关联任务（{{ relatedTasks.length }}）</h3>
        <TaskTable :rows="relatedTasks" /></template></el-drawer
    ><ImportBatches ref="batches" kind="persons" /><DispatchForm
      ref="dispatch"
      @done="dispatched"
  /></BusinessPage>
</template>
<script setup>
import { ElMessage, ElMessageBox } from "element-plus";
import useUserStore from "@/store/modules/user";
import {
  api,
  get,
  list,
  rowsOf,
  topics,
  template,
  importXlsx,
  idPath,
} from "@/api/business";
import BusinessPage from "./components/BusinessPage.vue";
import ImportBatches from "./components/ImportBatches.vue";
import DispatchForm from "./components/DispatchForm.vue";
import TaskTable from "./components/TaskTable.vue";
const router = useRouter(),
  route = useRoute(),
  county = computed(() => useUserStore().account?.role === "county_admin"),
  loading = ref(false),
  error = ref(""),
  rows = ref([]),
  query = ref(""),
  topic = ref(""),
  page = ref(1),
  selected = ref([]),
  departments = ref([]),
  officers = ref([]),
  batches = ref(),
  dispatch = ref(),
  fileInput = ref(),
  importing = ref(false),
  editing = ref(false),
  saving = ref(false),
  formError = ref(""),
  formRef = ref(),
  form = ref({}),
  showDetail = ref(false),
  detailLoading = ref(false),
  person = ref(),
  relatedAlerts = ref([]),
  relatedTasks = ref([]);
const filtered = computed(() =>
    rows.value.filter((p) => !topic.value || p.topics?.includes(topic.value)),
  ),
  visible = computed(() =>
    filtered.value.slice((page.value - 1) * 20, page.value * 20),
  );
watch(topic, () => (page.value = 1));
const rules = Object.fromEntries(
  [
    "name",
    "birth_year",
    "gender",
    "phone",
    "home_area",
    "department_id",
    "topics",
  ].map((k) => [k, [{ required: true, message: "此项必填", trigger: "blur" }]]),
);
const departmentName = (id) =>
  departments.value.find((d) => d.id === id)?.name || id;
async function load() {
  loading.value = true;
  error.value = "";
  page.value = 1;
  try {
    rows.value = rowsOf(await get("/persons", { q: query.value }));
  } catch (e) {
    error.value = e.message || "档案读取失败，请重试";
  } finally {
    loading.value = false;
  }
}
async function edit(id) {
  formError.value = "";
  try {
    if (!officers.value.length)
      officers.value = rowsOf(await get("/task-officers"));
    const p = id ? await get(idPath("/persons", id)) : null;
    form.value = p
      ? {
          ...p,
          notes_action: "preserve",
          topic_categories: Object.fromEntries(
            topics.map((t) => [
              t,
              p.topic_categories?.[t] || p.categories || [],
            ]),
          ),
        }
      : {
          name: "",
          birth_year: 2012,
          gender: "",
          phone: "",
          home_area: "",
          department_id: "station_a",
          officer_id: "",
          topics: [],
          topic_categories: Object.fromEntries(topics.map((t) => [t, []])),
          notes: "",
          local_household: true,
          local_temporary: false,
          local_school: false,
          provincial_theft: false,
        };
    editing.value = true;
    await nextTick();
    formRef.value?.clearValidate();
  } catch (e) {
    error.value = e.message;
  }
}
async function save() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  saving.value = true;
  formError.value = "";
  try {
    const f = form.value,
      payload = {
        ...f,
        topic_categories: Object.fromEntries(
          f.topics.map((t) => [t, f.topic_categories[t]]),
        ),
        categories: [
          ...new Set(f.topics.flatMap((t) => f.topic_categories[t])),
        ],
      };
    if (f.id && f.notes_action === "replace" && !f.notes?.trim()) {
      formError.value = "替换备注时请填写内容；如需删除原备注，请选择清空备注";
      return;
    }
    if (f.id && f.notes_action !== "replace") delete payload.notes;
    await api(
      f.id ? idPath("/persons", f.id) : "/persons",
      f.id ? "put" : "post",
      payload,
    );
    editing.value = false;
    ElMessage.success("档案已保存");
    await load();
  } catch (e) {
    formError.value = e.message || "保存失败";
  } finally {
    saving.value = false;
  }
}
async function archive(p) {
  try {
    await ElMessageBox.confirm(
      `删除 / 归档 ${p.name} 的有效档案？既有预警、任务和办理历史将保留。`,
      "确认归档",
      { type: "warning" },
    );
    await api(idPath("/persons", p.id), "delete");
    ElMessage.success("档案已归档，办理历史保留");
    await load();
  } catch (e) {
    if (e !== "cancel" && e !== "close") error.value = e.message;
  }
}
async function detail(id) {
  showDetail.value = true;
  detailLoading.value = true;
  person.value = null;
  error.value = "";
  try {
    person.value = await get(idPath("/persons", id));
    const [a, t] = await Promise.all([
      useUserStore().permissions.includes("ygmm:alert:read") ? allRelated("/alerts", id) : [],
      useUserStore().permissions.includes("ygmm:task:read") ? allRelated("/tasks", id) : [],
    ]);
    relatedAlerts.value = a;
    relatedTasks.value = t;
  } catch (e) {
    showDetail.value = false;
    error.value = e.message || "详情读取失败";
  } finally {
    detailLoading.value = false;
  }
}
async function allRelated(path, id) {
  let result = [],
    p = 1,
    r;
  do {
    r = await list(path, { person_id: id, pageSize: 200, pageNum: p++ });
    result.push(...r.rows);
  } while (result.length < r.total && r.rows.length);
  return result;
}
async function download() {
  try {
    await template("/persons/template");
  } catch (e) {
    error.value = e.message;
  }
}
async function upload(e) {
  const file = e.target.files[0];
  if (!file) return;
  importing.value = true;
  error.value = "";
  try {
    const r = await importXlsx("/imports/persons", file);
    ElMessage.success(`新增 ${r.created} 条，跳过 ${r.skipped} 条`);
    await batches.value.show(r.id);
    await load();
  } catch (err) {
    error.value = err.message;
  } finally {
    importing.value = false;
    e.target.value = "";
  }
}
function dispatched(r) {
  ElMessage.success("任务已下发");
  router.push({ path: "/business/lists", query: { list_id: r.id } });
}
watch(
  () => route.query.id,
  (id) => {
    if (id) detail(id);
  },
);
onMounted(async () => {
  try {
    departments.value = rowsOf(await get("/departments"));
  } catch {}
  await load();
  if (route.query.id) detail(route.query.id);
});
</script>
