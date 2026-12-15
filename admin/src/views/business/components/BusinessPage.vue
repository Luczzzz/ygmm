<template>
  <div class="app-container business-page">
    <header>
      <div>
        <h1>{{ title }}</h1>
        <p v-if="description">{{ description }}</p>
      </div>
      <div class="page-actions"><slot name="actions" /></div>
    </header>
    <el-alert
      v-if="error"
      :title="error"
      type="error"
      show-icon
      :closable="false"
      class="business-error"
    /><slot />
  </div>
</template>
<script setup>
defineProps({ title: String, description: String, error: String });
</script>
<style>
.business-page {
  color: #303133;
}
.business-page header {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 20px;
  margin-bottom: 24px;
}
.business-page h1 {
  font-size: 22px;
  margin: 0 0 10px;
  font-weight: 600;
}
.business-page h2 {
  font-size: 18px;
  margin: 28px 0 16px;
}
.business-page p {
  color: #606266;
  line-height: 1.7;
  margin: 6px 0;
}
.business-page .page-actions,
.business-page .toolbar {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  align-items: center;
}
.business-page .toolbar {
  margin: 16px 0;
}
.business-page .el-select {
  min-width: 160px;
}
.business-error {
  margin-bottom: 16px;
}
.business-page .el-pagination {
  margin-top: 20px;
}
.business-page .preserve {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.business-page .el-descriptions {
  margin-top: 16px;
}
.business-page .el-form {
  max-width: 920px;
}
.business-page .el-form-item .el-select {
  width: 100%;
}
.business-page .section-note {
  margin: 16px 0;
}
.business-page .progress-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
  margin: 18px 0;
  font-variant-numeric: tabular-nums;
}
.business-page .progress-summary strong {
  font-size: 21px;
  padding-left: 8px;
}
.business-page .feedback-version {
  padding: 16px 0;
  border-bottom: 1px solid #dcdfe6;
}
.business-page .el-table {
  width: 100%;
}
@media (max-width: 768px) {
  .business-page header {
    flex-direction: column;
  }
  .business-page {
    padding: 16px;
  }
  .business-page .el-descriptions__label {
    min-width: 80px;
  }
}
</style>
