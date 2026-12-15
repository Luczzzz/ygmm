<template>
  <el-dialog
    v-model="open"
    :title="alerts ? '下发预警主处置任务' : '从档案下发任务'"
    width="min(820px, 95vw)"
    :close-on-click-modal="false"
    ><el-alert v-if="error" :title="error" type="error" :closable="false" />
    <p>
      每个对象生成独立任务；审核通过才计为办结。责任单位沿用档案所属派出所。
    </p>
    <el-form ref="formRef" :model="form" label-width="110px" :disabled="saving"
      ><el-form-item
        label="清单名称"
        prop="title"
        :rules="{ required: true, message: '请输入清单名称' }"
        ><el-input v-model="form.title" maxlength="120" /></el-form-item
      ><el-form-item label="下发路径"
        ><el-radio-group v-model="form.dispatch_path"
          ><el-radio value="direct">直接下发到民警（县局审核）</el-radio
          ><el-radio value="station"
            >按所属派出所下发（所负责人分配并审核）</el-radio
          ></el-radio-group
        ></el-form-item
      ><el-form-item v-if="!alerts" label="任务类型"
        ><el-select v-model="form.task_type"
          ><el-option
            v-for="(v, k) in types"
            :key="k"
            :label="v"
            :value="k" /></el-select></el-form-item
      ><el-form-item
        label="办理要求"
        prop="requirements"
        :rules="{ required: true, whitespace: true, message: '请填写办理要求' }"
        ><el-input
          v-model="form.requirements"
          type="textarea"
          :rows="3"
          maxlength="4000" /></el-form-item
      ><el-form-item
        label="截止时间"
        prop="deadline"
        :rules="{ required: true, message: '请选择截止时间' }"
        ><el-date-picker
          v-model="form.deadline"
          type="datetime"
          placeholder="选择截止时间" /></el-form-item
      ><el-form-item
        v-for="(p, i) in selected"
        :key="p.id"
        :label="p.person_name || p.name"
        :prop="`officers.${i}`"
        :rules="
          form.dispatch_path === 'direct'
            ? { required: true, message: '请选择该对象的责任民警' }
            : []
        "
        ><template v-if="form.dispatch_path === 'direct'"
          ><el-select
            v-model="form.officers[i]"
            placeholder="选择所属派出所民警"
            ><el-option
              v-for="o in officers.filter(
                (o) => o.department_id === p.department_id,
              )"
              :key="o.id"
              :value="o.id"
              :label="`${o.name} (${o.username})`" /></el-select></template
        ><span v-else
          >{{ p.department_name || p.department_id }} · 待所负责人分配</span
        ></el-form-item
      ></el-form
    ><template #footer
      ><el-button @click="open = false" :disabled="saving">取消</el-button
      ><el-button type="primary" :loading="saving" @click="submit"
        >确认下发 {{ selected.length }} 条</el-button
      ></template
    ></el-dialog
  >
</template>
<script setup>
import { api, get, unwrap, rowsOf, taskTypes } from "@/api/business";
const props = defineProps({ alerts: Boolean }),
  emit = defineEmits(["done"]),
  types = { ...taskTypes };
delete types.alert;
const open = ref(false),
  saving = ref(false),
  error = ref(""),
  selected = ref([]),
  officers = ref([]),
  formRef = ref(),
  form = ref({});
async function show(rows) {
  if (!rows.length) return;
  selected.value = rows;
  error.value = "";
  form.value = {
    title: props.alerts ? "预警处置清单" : "日常走访清单",
    dispatch_path: "direct",
    task_type: "visit",
    requirements: "",
    deadline: null,
    officers: rows.map((p) => p.officer_id || p.person_officer_id || ""),
  };
  open.value = true;
  try {
    officers.value = rowsOf(await get("/task-officers"));
  } catch (e) {
    error.value = e.message;
  }
}
async function submit() {
  if (!(await formRef.value.validate().catch(() => false))) return;
  if (new Date(form.value.deadline) <= new Date()) {
    error.value = "截止时间须晚于下发时间";
    return;
  }
  saving.value = true;
  error.value = "";
  try {
    const f = form.value;
    const items = selected.value.map((p, i) => ({
      ...(props.alerts
        ? { alert_id: p.id }
        : {
            person_id: p.id,
            task_type: f.task_type,
            department_id: p.department_id,
          }),
      dispatch_path: f.dispatch_path,
      officer_id: f.dispatch_path === "station" ? null : f.officers[i],
      requirements: f.requirements.trim(),
      deadline: new Date(f.deadline).toISOString(),
    }));
    const r = unwrap(
      await api(props.alerts ? "/alerts/dispatch" : "/task-lists", "post", {
        title: f.title,
        items,
      }),
    );
    open.value = false;
    emit("done", r);
  } catch (e) {
    error.value = e.message || "下发失败，请刷新后核对";
  } finally {
    saving.value = false;
  }
}
defineExpose({ show });
</script>
