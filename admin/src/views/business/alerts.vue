<template>
  <BusinessPage
    title="预警管理"
    description="登记后待核查；有效预警的唯一主任务审核通过后才计为已处置。"
    :error="error"
    ><template #actions
      ><el-button v-if="county" type="primary" @click="register"
        >登记预警</el-button
      ><el-button @click="load" :loading="loading">刷新</el-button></template
    >
    <div v-if="summary" class="progress-summary">
      <span
        >{{ summary.year }} 年有效<strong>{{
          summary.annual_valid
        }}</strong></span
      ><span
        >年度已处置<strong>{{ summary.annual_completed }}</strong></span
      ><span
        >年度处置率<strong>{{ summary.annual_rate }}%</strong></span
      ><span
        >待处置（含往年）<strong>{{ summary.pending }}</strong></span
      >
    </div>
    <p>
      汇总与当前权限及筛选一致。待核查、重复和无效记录不计入有效预警；年度按发生时间计算。
    </p>
    <el-form inline class="toolbar"
      ><el-form-item label="核查状态"
        ><el-select v-model="query.status" clearable placeholder="全部状态"
          ><el-option
            v-for="(v, k) in alertStatuses"
            :key="k"
            :value="k"
            :label="v" /></el-select></el-form-item
      ><el-form-item label="业务专题"
        ><el-select v-model="query.topic" clearable placeholder="全部专题"
          ><el-option
            v-for="t in topics"
            :key="t"
            :value="t" /></el-select></el-form-item
      ><el-form-item label="处置状态"
        ><el-select v-model="query.disposal_status" clearable placeholder="全部"
          ><el-option label="待处置" value="pending" /><el-option
            label="已处置"
            value="completed" /></el-select></el-form-item
      ><el-form-item
        ><el-button
          type="primary"
          @click="
            page = 1;
            load();
          "
          >查询</el-button
        ><el-button @click="reset">重置</el-button></el-form-item
      ></el-form
    >
    <div v-if="county" class="toolbar">
      <el-button
        type="primary"
        :disabled="!selected.length"
        @click="dispatch.show(selected)"
        >下发所选有效预警</el-button
      ><el-button @click="download">下载预警 XLSX 模板</el-button
      ><el-button :loading="importing" @click="fileInput.click()"
        >导入预警 XLSX</el-button
      ><input
        ref="fileInput"
        type="file"
        accept=".xlsx"
        aria-label="导入预警 XLSX"
        hidden
        @change="upload"
      /><el-button @click="batches.show()">导入批次</el-button>
    </div>
    <el-table
      :data="rows"
      v-loading="loading"
      row-key="id"
      empty-text="暂无符合条件的预警，可调整筛选条件"
      @selection-change="selected = $event"
      ><el-table-column
        v-if="county"
        type="selection"
        :selectable="(r) => r.status === 'valid' && !r.main_task_id"
        width="45"
      /><el-table-column
        prop="person_name"
        label="关联人员"
        min-width="110"
      /><el-table-column
        prop="topic"
        label="业务专题"
        min-width="110"
      /><el-table-column label="发生时间" min-width="180"
        ><template #default="{ row }">{{
          fmt(row.occurred_at)
        }}</template></el-table-column
      ><el-table-column label="核查状态" min-width="100"
        ><template #default="{ row }"
          ><el-tag
            :type="
              row.status === 'valid'
                ? 'success'
                : row.status === 'pending'
                  ? 'warning'
                  : 'info'
            "
            >{{ row.status_name || alertStatuses[row.status] }}</el-tag
          ></template
        ></el-table-column
      ><el-table-column
        prop="disposal_name"
        label="处置状态"
        min-width="120"
      /><el-table-column
        prop="task_status_name"
        label="主任务状态"
        min-width="110"
      /><el-table-column
        prop="department_name"
        label="责任单位"
        min-width="130"
      /><el-table-column label="操作" fixed="right" width="100"
        ><template #default="{ row }"
          ><el-button link type="primary" @click="detail(row.id)">{{
            county && row.status === "pending" ? "核查 / 详情" : "查看详情"
          }}</el-button></template
        ></el-table-column
      ></el-table
    ><el-pagination
      v-model:current-page="page"
      :total="total"
      :page-size="20"
      layout="total, prev, pager, next"
      @current-change="load" />
    <el-dialog
      v-model="registering"
      title="登记预警"
      width="min(750px,95vw)"
      :close-on-click-modal="false"
      ><el-alert
        v-if="formError"
        :title="formError"
        type="error"
        :closable="false"
      />
      <p>
        保存后进入待核查。紧急情况按既有应急机制及时处理，系统用于记录与跟踪。
      </p>
      <el-form
        ref="formRef"
        :model="form"
        label-width="110px"
        :disabled="saving"
        ><el-form-item
          label="关联档案"
          prop="person_id"
          :rules="{ required: true, message: '请选择关联档案' }"
          ><el-select
            v-model="form.person_id"
            filterable
            placeholder="选择已建档人员"
            ><el-option
              v-for="p in persons"
              :key="p.id"
              :value="p.id"
              :label="`${p.name} · ${p.department_id} · ${p.id}`" /></el-select></el-form-item
        ><el-form-item
          label="业务专题"
          prop="topic"
          :rules="{ required: true, message: '请选择专题' }"
          ><el-select v-model="form.topic"
            ><el-option
              v-for="t in topics"
              :key="t"
              :value="t" /></el-select></el-form-item
        ><el-form-item
          label="发生时间"
          prop="occurred_at"
          :rules="{ required: true, message: '请选择发生时间' }"
          ><el-date-picker
            v-model="form.occurred_at"
            type="datetime" /></el-form-item
        ><el-form-item label="来源编号"
          ><el-input
            v-model="form.source_key"
            maxlength="120"
            placeholder="选填，填写后须唯一" /></el-form-item
        ><el-form-item
          label="情况说明"
          prop="description"
          :rules="{
            required: true,
            whitespace: true,
            message: '请填写情况说明',
          }"
          ><el-input
            v-model="form.description"
            type="textarea"
            :rows="4"
            maxlength="2000" /></el-form-item></el-form
      ><template #footer
        ><el-button :disabled="saving" @click="registering = false"
          >取消</el-button
        ><el-button type="primary" :loading="saving" @click="save"
          >保存为待核查</el-button
        ></template
      ></el-dialog
    >
    <el-drawer
      v-model="showDetail"
      title="预警详情与人工核查"
      size="min(950px,95vw)"
      ><el-alert
        v-if="detailError"
        :title="detailError"
        type="error"
        :closable="false"
      /><el-skeleton v-if="detailLoading" :rows="8" animated /><template
        v-else-if="alert"
        ><el-descriptions :column="2" border
          ><el-descriptions-item label="预警 ID" :span="2">{{
            alert.id
          }}</el-descriptions-item
          ><el-descriptions-item label="关联人员"
            ><el-button
              link
              type="primary"
              @click="
                router.push({
                  path: '/business/persons',
                  query: { id: alert.person_id },
                })
              "
              >{{ alert.person_name }}</el-button
            ></el-descriptions-item
          ><el-descriptions-item label="业务专题">{{
            alert.topic
          }}</el-descriptions-item
          ><el-descriptions-item label="核查状态">{{
            alert.status_name || alertStatuses[alert.status]
          }}</el-descriptions-item
          ><el-descriptions-item label="处置状态">{{
            alert.disposal_name
          }}</el-descriptions-item
          ><el-descriptions-item label="发生时间">{{
            fmt(alert.occurred_at)
          }}</el-descriptions-item
          ><el-descriptions-item label="责任单位">{{
            alert.department_name
          }}</el-descriptions-item
          ><el-descriptions-item label="登记人"
            >{{ alert.created_by_name }} ·
            {{ fmt(alert.created_at) }}</el-descriptions-item
          ><el-descriptions-item label="核查人"
            >{{ alert.verified_by_name || "尚未核查" }} ·
            {{ fmt(alert.verified_at) }}</el-descriptions-item
          ><el-descriptions-item label="来源编号">{{
            alert.source_key || "手工登记"
          }}</el-descriptions-item
          ><el-descriptions-item v-if="alert.batch" label="导入来源"
            ><el-button
              link
              type="primary"
              @click="batches.show(alert.batch_id)"
              >{{ alert.batch.source }}</el-button
            ></el-descriptions-item
          ><el-descriptions-item v-if="alert.duplicate_of" label="原预警"
            ><el-button
              link
              type="primary"
              @click="detail(alert.duplicate_of)"
              >{{ alert.duplicate_of }}</el-button
            ></el-descriptions-item
          ><el-descriptions-item
            v-if="alert.invalid_reason"
            label="无效原因"
            :span="2"
            >{{ alert.invalid_reason }}</el-descriptions-item
          ><el-descriptions-item label="情况说明" :span="2"
            ><div style="white-space: pre-wrap">
              {{ alert.description }}
            </div></el-descriptions-item
          ></el-descriptions
        >
        <section v-if="county && alert.status === 'pending'">
          <h3>人工核查</h3>
          <el-form
            ref="verifyRef"
            :model="verification"
            label-width="110px"
            :disabled="saving"
            ><el-form-item
              label="核查结论"
              prop="status"
              :rules="{ required: true, message: '请选择核查结论' }"
              ><el-select v-model="verification.status"
                ><el-option label="有效，需处置" value="valid" /><el-option
                  label="重复，关联原预警"
                  value="duplicate" /><el-option
                  label="无效，填写原因"
                  value="invalid" /></el-select></el-form-item
            ><el-form-item
              v-if="verification.status === 'duplicate'"
              label="有效原预警"
              prop="duplicate_of"
              :rules="{ required: true, message: '请选择同一档案的有效原预警' }"
              ><el-select
                v-model="verification.duplicate_of"
                filterable
                placeholder="选择同一档案的有效预警"
                ><el-option
                  v-for="o in originals"
                  :key="o.id"
                  :value="o.id"
                  :label="`${o.topic} · ${fmt(o.occurred_at)} · ${o.id}`" /></el-select></el-form-item
            ><el-form-item
              v-if="verification.status === 'invalid'"
              label="无效原因"
              prop="invalid_reason"
              :rules="{
                required: true,
                whitespace: true,
                message: '请填写无效原因',
              }"
              ><el-input
                v-model="verification.invalid_reason"
                type="textarea"
                :rows="3"
                maxlength="2000" /></el-form-item
            ><el-form-item
              ><el-button type="primary" :loading="saving" @click="verify"
                >保存核查结论</el-button
              ></el-form-item
            ></el-form
          >
          <p>保存后结论锁定，请核对后提交。</p>
        </section>
        <h3>唯一主处置任务</h3>
        <template v-if="alert.main_task"
          ><p>
            {{ alert.main_task.status_name }} ·
            {{ alert.main_task.officer_name || "待分配" }} ·
            {{ alert.main_task.list_title }}
          </p>
          <p>主任务审核通过前始终待处置；退回重提不增加处置数。</p>
          <el-button
            type="primary"
            @click="
              router.push(
                '/business/tasks/' + encodeURIComponent(alert.main_task.id),
              )
            "
            >查看任务、反馈与审核历史</el-button
          >
          <section
            v-for="f in alert.main_task.feedback"
            :key="f.id"
            class="feedback-version"
          >
            <h4>第 {{ f.version }} 次反馈</h4>
            <p>
              {{ f.submitted_by_name }} · {{ fmt(f.submitted_at) }} ·
              {{ f.method_label }} · {{ f.result_label }}
            </p>
            <p style="white-space: pre-wrap">{{ f.content }}</p>
            <p v-if="f.review">
              {{
                f.review.decision === "approve" ? "审核通过" : "退回原因"
              }}：{{ f.review.reason || "已通过" }} ·
              {{ f.review.reviewed_by_name }} · {{ fmt(f.review.reviewed_at) }}
            </p>
            <p v-else>等待审核</p>
          </section></template
        ><template v-else
          ><p>
            {{
              alert.status === "valid"
                ? "尚未下发，计为待处置。"
                : "待核查、重复和无效预警不允许下发。"
            }}
          </p>
          <el-button
            v-if="county && alert.status === 'valid'"
            type="primary"
            @click="dispatch.show([alert])"
            >下发主处置任务</el-button
          ></template
        >
        <h3>预警历史</h3>
        <el-timeline
          ><el-timeline-item
            v-for="(h, i) in (alert.history || []).filter(
              (h) => h.action !== 'read',
            )"
            :key="h.id || i"
            :timestamp="`${fmt(h.created_at)} · ${h.actor_name}`"
            >{{ actionNames[h.action] || h.action
            }}<span v-if="h.details?.status">
              · {{ alertStatuses[h.details.status] }}</span
            ></el-timeline-item
          ></el-timeline
        ></template
      ></el-drawer
    ><ImportBatches ref="batches" kind="alerts" /><DispatchForm
      ref="dispatch"
      alerts
      @done="dispatched"
  /></BusinessPage>
</template>
<script setup>
import { ElMessage } from "element-plus";
import useUserStore from "@/store/modules/user";
import {
  api,
  get,
  list,
  rowsOf,
  unwrap,
  topics,
  alertStatuses,
  fmt,
  idPath,
  template,
  importXlsx,
} from "@/api/business";
import BusinessPage from "./components/BusinessPage.vue";
import ImportBatches from "./components/ImportBatches.vue";
import DispatchForm from "./components/DispatchForm.vue";
const route = useRoute(),
  router = useRouter(),
  county = computed(() => useUserStore().account?.role === "county_admin"),
  query = ref({ status: "", topic: "", disposal_status: "" }),
  rows = ref([]),
  selected = ref([]),
  page = ref(1),
  total = ref(0),
  summary = ref(),
  loading = ref(false),
  saving = ref(false),
  error = ref(""),
  formError = ref(""),
  detailError = ref(""),
  registering = ref(false),
  showDetail = ref(false),
  detailLoading = ref(false),
  alert = ref(),
  persons = ref([]),
  originals = ref([]),
  formRef = ref(),
  verifyRef = ref(),
  form = ref({}),
  verification = ref({}),
  batches = ref(),
  dispatch = ref(),
  fileInput = ref(),
  importing = ref(false),
  actionNames = {
    register: "登记预警",
    verify: "保存核查结论",
    dispatch: "下发主任务",
  };
async function load() {
  loading.value = true;
  error.value = "";
  try {
    const r = await list("/alerts", {
      ...query.value,
      pageNum: page.value,
      pageSize: 20,
    });
    rows.value = r.rows;
    total.value = r.total;
    summary.value = r.summary;
  } catch (e) {
    error.value = e.message || "预警读取失败";
  } finally {
    loading.value = false;
  }
}
function reset() {
  query.value = { status: "", topic: "", disposal_status: "" };
  page.value = 1;
  load();
}
async function register() {
  formError.value = "";
  form.value = {
    person_id: "",
    topic: "",
    occurred_at: new Date(),
    source_key: "",
    description: "",
  };
  try {
    persons.value = rowsOf(await get("/persons"));
    registering.value = true;
  } catch (e) {
    error.value = e.message;
  }
}
async function save() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  saving.value = true;
  try {
    const a = unwrap(
      await api("/alerts", "post", {
        ...form.value,
        occurred_at: new Date(form.value.occurred_at).toISOString(),
      }),
    );
    registering.value = false;
    ElMessage.success("已保存为待核查");
    await load();
    await detail(a.id);
  } catch (e) {
    formError.value = e.message || "登记失败";
  } finally {
    saving.value = false;
  }
}
async function detail(id) {
  showDetail.value = true;
  detailLoading.value = true;
  detailError.value = "";
  alert.value = null;
  verification.value = { status: "", duplicate_of: "", invalid_reason: "" };
  try {
    alert.value = await get(idPath("/alerts", id));
    if (county.value && alert.value.status === "pending") {
      let all = [],
        p = 1,
        r;
      do {
        r = await list("/alerts", {
          person_id: alert.value.person_id,
          status: "valid",
          pageNum: p++,
          pageSize: 200,
        });
        all.push(...r.rows);
      } while (all.length < r.total && r.rows.length);
      originals.value = all;
    }
  } catch (e) {
    detailError.value = e.message || "预警不存在或无权访问";
  } finally {
    detailLoading.value = false;
  }
}
async function verify() {
  if (!(await verifyRef.value.validate().catch(() => false))) return;
  saving.value = true;
  detailError.value = "";
  try {
    await api(
      idPath("/alerts", alert.value.id) + "/verify",
      "post",
      verification.value,
    );
    ElMessage.success("核查结论已保存");
    await detail(alert.value.id);
    await load();
  } catch (e) {
    detailError.value = e.message || "核查保存失败";
  } finally {
    saving.value = false;
  }
}
async function download() {
  try {
    await template("/alerts/template");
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
    const r = await importXlsx("/alert-imports", file);
    ElMessage.success(`新增 ${r.created_count} 条，跳过 ${r.skipped_count} 条`);
    await batches.value.show(r.id);
    await load();
  } catch (err) {
    error.value = err.message;
  } finally {
    importing.value = false;
    e.target.value = "";
  }
}
async function dispatched(r) {
  ElMessage.success(
    `已新增 ${r.created} 条主任务，沿用 ${r.existing?.length || 0} 条已有任务`,
  );
  if (alert.value) await detail(alert.value.id);
  await load();
}
onMounted(async () => {
  await load();
  if (route.query.id) detail(route.query.id);
});
watch(
  () => route.query.id,
  (id) => {
    if (id) detail(id);
  },
);
</script>
