<template>
  <div class="app-container">
    <template v-if="role === 'system_admin'"
      ><h2>系统管理</h2>
      <p>
        请从左侧菜单维护部门、账号、角色和字典。业务数据需单独授权。
      </p></template
    ><template v-else-if="role === 'screen'"
      ><h2>大屏展示账号</h2>
      <p>此账号仅可查看授权的脱敏大屏数据。</p>
      <el-link href="/screen/" type="primary">进入只读大屏</el-link></template
    ><el-empty
      v-else-if="!business"
      description="此账号暂无业务权限，请联系管理员"
    />
  </div>
</template>
<script setup>
import useUserStore from "@/store/modules/user";
const router = useRouter(),
  role = computed(() => useUserStore().account?.role),
  business = computed(() =>
    ["county_admin", "station_lead", "officer"].includes(role.value),
  );
onMounted(() => {
  if (business.value) router.replace("/business/overview");
});
</script>
