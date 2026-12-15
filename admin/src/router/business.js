import Layout from "@/layout/index.vue";
export function businessRoutes(role, permissions = []) {
  const audit = ["county_admin", "system_admin"].includes(role) && permissions.includes("ygmm:audit:read") ? [{
    path: "audit",
    name: "BusinessAudit",
    component: () => import("@/views/business/audit.vue"),
    meta: { title: "访问与操作审计", icon: "time-range", noCache: true },
  }] : [];
  if (!["county_admin", "station_lead", "officer"].includes(role)) return audit.length ? [{
    path: "/business", component: Layout, redirect: "/business/audit",
    meta: { title: "访问与操作审计", icon: "time-range" }, children: audit,
  }] : [];
  return [
    {
      path: "/business",
      component: Layout,
      redirect: "/business/overview",
      alwaysShow: true,
      meta: { title: "业务工作", icon: "documentation" },
      children: [
        ...audit,
        {
          path: "overview",
          name: "BusinessOverview",
          component: () => import("@/views/business/overview.vue"),
          meta: { title: "工作首页", icon: "dashboard", noCache: true },
        },
        {
          path: "persons",
          name: "BusinessPersons",
          component: () => import("@/views/business/persons.vue"),
          meta: { title: "人员档案", icon: "peoples", noCache: true },
        },
        {
          path: "alerts",
          name: "BusinessAlerts",
          component: () => import("@/views/business/alerts.vue"),
          meta: { title: "预警管理", icon: "message", noCache: true },
        },
        {
          path: "lists",
          name: "BusinessLists",
          component: () => import("@/views/business/lists.vue"),
          meta: { title: "清单管理", icon: "list", noCache: true },
        },
        {
          path: "tasks/:id",
          name: "BusinessTask",
          hidden: true,
          component: () => import("@/views/business/task.vue"),
          meta: {
            title: "任务详情",
            activeMenu: "/business/lists",
            noCache: true,
          },
        },
      ],
    },
  ];
}
