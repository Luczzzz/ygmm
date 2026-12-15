<template>
  <BusinessPage
    :title="
      task
        ? `${task.person_name} · ${task.task_type_name || taskTypes[task.task_type]}`
        : '任务详情'
    "
    description="任务状态、每次反馈及对应审核意见独立留存。"
    :error="error"
    ><template #actions
      ><el-button @click="router.push('/business/lists')">返回清单</el-button
      ><el-button @click="load" :loading="loading"
        >刷新详情</el-button
      ></template
    ><el-skeleton v-if="loading" :rows="10" animated /><template
      v-else-if="task"
      ><el-space wrap
        ><el-tag
          :type="
            task.status === 'completed'
              ? 'success'
              : task.status === 'returned'
                ? 'danger'
                : 'info'
          "
          >{{ task.status_name || statuses[task.status] }}</el-tag
        ><el-tag v-if="task.overdue" type="danger"
          >首次反馈逾期（保留记录，仍可办理）</el-tag
        ><el-tag v-if="task.is_new">新任务</el-tag></el-space
      ><el-descriptions :column="2" border
        ><el-descriptions-item label="所属清单">{{
          task.list_title
        }}</el-descriptions-item
        ><el-descriptions-item label="责任归属"
          >{{ task.department_name }} /
          {{ task.officer_name || "待分配" }}</el-descriptions-item
        ><el-descriptions-item label="审核路径">{{
          task.dispatch_path === "direct"
            ? "县局业务管理员一级审核"
            : "派出所负责人一级审核"
        }}</el-descriptions-item
        ><el-descriptions-item label="截止时间">{{
          fmt(task.deadline)
        }}</el-descriptions-item
        ><el-descriptions-item label="签收时间">{{
          fmt(task.signed_at)
        }}</el-descriptions-item
        ><el-descriptions-item label="首次提交">{{
          fmt(task.first_submitted_at)
        }}</el-descriptions-item
        ><el-descriptions-item label="办结时间">{{
          fmt(task.completed_at)
        }}</el-descriptions-item
        ><el-descriptions-item label="关联档案"
          ><el-button
            link
            type="primary"
            @click="
              router.push({
                path: '/business/persons',
                query: { id: task.person_id },
              })
            "
            >查看档案</el-button
          ></el-descriptions-item
        ><el-descriptions-item label="办理要求" :span="2"
          ><div class="preserve">
            {{ task.requirements }}
          </div></el-descriptions-item
        ></el-descriptions
      >
      <section v-if="task.can_assign || task.can_transfer">
        <h2>{{ task.can_transfer ? "转派任务" : "分配任务" }}</h2>
        <p>
          责任单位和原审核路径保持不变。转派后原承办人失去办理权限，新民警须重新签收。
        </p>
        <el-form
          ref="routingRef"
          :model="routing"
          label-width="110px"
          :disabled="saving"
          ><el-form-item
            label="责任民警"
            prop="officer_id"
            :rules="{ required: true, message: '请选择本所民警' }"
            ><el-select
              v-model="routing.officer_id"
              placeholder="选择本所的其他在用民警"
              ><el-option
                v-for="o in officers"
                :key="o.id"
                :value="o.id"
                :label="`${o.name} (${o.username})`" /></el-select></el-form-item
          ><el-form-item
            v-if="task.can_transfer"
            label="转派原因"
            prop="reason"
            :rules="{
              required: true,
              whitespace: true,
              message: '请填写转派原因',
            }"
            ><el-input
              v-model="routing.reason"
              type="textarea"
              :rows="3"
              maxlength="2000" /></el-form-item
          ><el-form-item
            ><el-button
              type="primary"
              :loading="saving"
              :disabled="!officers.length"
              @click="routeTask"
              >{{ task.can_transfer ? "确认转派" : "确认分配" }}</el-button
            ><span v-if="!officers.length"
              >暂无其他在用民警，请联系系统管理员。</span
            ></el-form-item
          ></el-form
        >
      </section>
      <div v-if="task.can_sign" class="toolbar">
        <el-button type="primary" :loading="saving" @click="sign"
          >签收任务</el-button
        >
      </div>
      <section v-if="task.can_feedback">
        <h2>
          {{ task.status === "returned" ? "补充并重新提交" : "处置反馈" }}
        </h2>
        <el-alert
          v-if="task.status === 'returned'"
          :title="`退回原因：${lastFeedback?.review?.reason || '请核对审核意见'}`"
          type="warning"
          :closable="false"
          show-icon
        />
        <p>
          以下五项均为必填。处置方式和结果使用统一字典，无需定位或上传材料。
        </p>
        <el-form
          ref="feedbackRef"
          :model="feedback"
          label-width="145px"
          :disabled="saving"
          ><el-form-item
            label="处置时间"
            prop="handled_at"
            :rules="{ required: true, message: '请选择处置时间' }"
            ><el-date-picker
              v-model="feedback.handled_at"
              type="datetime" /></el-form-item
          ><el-form-item
            label="处置方式"
            prop="method"
            :rules="{ required: true, message: '请选择处置方式' }"
            ><el-select v-model="feedback.method"
              ><el-option
                v-for="o in dictionary.filter(
                  (o) => o.kind === 'feedback_method',
                )"
                :key="o.value"
                :value="o.value"
                :label="o.label" /></el-select></el-form-item
          ><el-form-item
            label="处置结果"
            prop="result"
            :rules="{ required: true, message: '请选择处置结果' }"
            ><el-select v-model="feedback.result"
              ><el-option
                v-for="o in dictionary.filter(
                  (o) => o.kind === 'feedback_result',
                )"
                :key="o.value"
                :value="o.value"
                :label="o.label" /></el-select></el-form-item
          ><el-form-item
            label="具体反馈"
            prop="content"
            :rules="{
              required: true,
              whitespace: true,
              message: '请填写具体反馈',
            }"
            ><el-input
              v-model="feedback.content"
              type="textarea"
              :rows="5"
              maxlength="4000" /></el-form-item
          ><el-form-item
            label="是否需要后续跟进"
            prop="follow_up"
            :rules="{
              validator: (_, v, cb) =>
                typeof v === 'boolean'
                  ? cb()
                  : cb(new Error('请选择是否需要后续跟进')),
              trigger: 'change',
            }"
            ><el-radio-group v-model="feedback.follow_up"
              ><el-radio :value="true">是</el-radio
              ><el-radio :value="false">否</el-radio></el-radio-group
            ></el-form-item
          ><el-form-item
            ><el-button type="primary" :loading="saving" @click="submitFeedback"
              >提交审核</el-button
            ></el-form-item
          ></el-form
        >
      </section>
      <section v-if="task.can_review">
        <h2>审核本次反馈</h2>
        <p>
          审核第
          {{ lastFeedback?.version }} 次反馈；退回时必须说明需要补充的内容。
        </p>
        <el-form label-width="110px" :disabled="saving"
          ><el-form-item label="审核意见"
            ><el-input
              v-model="reviewReason"
              type="textarea"
              :rows="3"
              maxlength="2000"
              placeholder="退回原因必填，通过时可填写意见" /></el-form-item
          ><el-form-item
            ><el-button
              type="success"
              :loading="saving"
              @click="review('approve')"
              >通过并办结</el-button
            ><el-button
              type="warning"
              :loading="saving"
              @click="review('return')"
              >退回补充</el-button
            ></el-form-item
          ></el-form
        >
      </section>
      <h2>反馈与审核历史</h2>
      <el-empty v-if="!task.feedback?.length" description="尚未提交反馈" />
      <section v-for="f in task.feedback" :key="f.id" class="feedback-version">
        <h3>第 {{ f.version }} 次反馈</h3>
        <p>{{ f.submitted_by_name }} · {{ fmt(f.submitted_at) }}</p>
        <el-descriptions :column="2" border
          ><el-descriptions-item label="处置时间">{{
            fmt(f.handled_at)
          }}</el-descriptions-item
          ><el-descriptions-item label="处置方式">{{
            f.method_label
          }}</el-descriptions-item
          ><el-descriptions-item label="处置结果">{{
            f.result_label
          }}</el-descriptions-item
          ><el-descriptions-item label="后续跟进">{{
            f.follow_up ? "是" : "否"
          }}</el-descriptions-item
          ><el-descriptions-item label="具体反馈" :span="2"
            ><div class="preserve">{{ f.content }}</div></el-descriptions-item
          ></el-descriptions
        ><el-alert
          v-if="f.review"
          :type="f.review.decision === 'approve' ? 'success' : 'warning'"
          :title="`${f.review.decision === 'approve' ? '审核通过' : '退回原因'}：${f.review.reason || '已通过'}`"
          :closable="false"
          ><template #default
            >{{ f.review.reviewed_by_name }} ·
            {{ fmt(f.review.reviewed_at) }}</template
          ></el-alert
        >
        <p v-else>等待审核</p>
      </section>
      <h2>办理历史</h2>
      <el-timeline
        ><el-timeline-item
          v-for="(h, i) in history"
          :key="h.id || i"
          :timestamp="`${fmt(h.created_at)} · ${h.actor_name}`"
          ><strong>{{ actions[h.action] || h.action }}</strong>
          <p v-if="['assign', 'transfer'].includes(h.action)">
            {{
              h.details?.old_officer_name ||
              h.details?.old_officer_id ||
              "未分配"
            }}
            → {{ h.details?.new_officer_name || h.details?.new_officer_id
            }}<br />原因：{{ h.details?.reason || "首次分配" }}
          </p>
          <p v-if="h.details?.version">
            第 {{ h.details.version }} 次反馈
          </p></el-timeline-item
        ></el-timeline
      ></template
    ></BusinessPage
  >
</template>
<script setup>
import { ElMessage } from "element-plus";
import {
  api,
  get,
  rowsOf,
  fmt,
  statuses,
  taskTypes,
  idPath,
} from "@/api/business";
import BusinessPage from "./components/BusinessPage.vue";
const route = useRoute(),
  router = useRouter(),
  task = ref(),
  loading = ref(false),
  saving = ref(false),
  error = ref(""),
  officers = ref([]),
  dictionary = ref([]),
  routingRef = ref(),
  feedbackRef = ref(),
  routing = ref({ officer_id: "", reason: "" }),
  feedback = ref({}),
  reviewReason = ref(""),
  lastFeedback = computed(() => task.value?.feedback?.at(-1)),
  history = computed(() =>
    (task.value?.history || []).filter((h) => h.action !== "read"),
  ),
  actions = {
    dispatch: "下发任务",
    assign: "分配任务",
    transfer: "转派任务",
    sign: "签收任务",
    feedback: "提交反馈",
    approve: "审核通过",
    return: "退回补充",
  };
const path = computed(() => idPath("/tasks", route.params.id));
async function load() {
  loading.value = true;
  error.value = "";
  task.value = null;
  try {
    task.value = await get(path.value);
    routing.value = { officer_id: "", reason: "" };
    reviewReason.value = "";
    const t = task.value;
    if (t.can_assign || t.can_transfer)
      officers.value = rowsOf(await get("/task-officers")).filter(
        (o) => o.department_id === t.department_id && o.id !== t.officer_id,
      );
    if (t.can_feedback) {
      dictionary.value = (await get("/dictionaries")).options || [];
      const f = lastFeedback.value;
      feedback.value = {
        handled_at: f?.handled_at ? new Date(f.handled_at) : new Date(),
        method: f?.method || "",
        result: f?.result || "",
        content: f?.content || "",
        follow_up: f ? f.follow_up : undefined,
      };
    }
  } catch (e) {
    error.value = e.message || "任务不存在或无权访问";
  } finally {
    loading.value = false;
  }
}
async function mutate(action, data) {
  saving.value = true;
  error.value = "";
  try {
    await api(path.value + "/" + action, "post", data);
    ElMessage.success("操作成功");
    await load();
  } catch (e) {
    error.value = e.message || "操作失败，请刷新后重试";
  } finally {
    saving.value = false;
  }
}
async function routeTask() {
  if (!(await routingRef.value.validate().catch(() => false))) return;
  await mutate(task.value.can_transfer ? "transfer" : "assign", {
    ...routing.value,
    expected_officer_id: task.value.officer_id,
  });
}
const sign = () => mutate("sign");
async function submitFeedback() {
  if (!(await feedbackRef.value.validate().catch(() => false))) return;
  const f = feedback.value;
  await mutate("feedback", {
    ...f,
    handled_at: new Date(f.handled_at).toISOString(),
  });
}
async function review(decision) {
  if (decision === "return" && !reviewReason.value.trim()) {
    error.value = "请填写退回原因";
    ElMessage.warning(error.value);
    return;
  }
  await mutate("review", {
    decision,
    reason: reviewReason.value.trim(),
    feedback_id: lastFeedback.value?.id,
  });
}
onMounted(load);
watch(() => route.params.id, load);
</script>
