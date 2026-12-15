import request from "@/utils/request";
export const topics = ["防性侵", "防犯罪", "防自杀", "其他"];
export const statuses = {
  pending_assignment: "待分配",
  pending_sign: "待签收",
  pending_feedback: "待反馈",
  pending_review: "待审核",
  returned: "已退回",
  completed: "已办结",
};
export const taskTypes = {
  visit: "日常走访",
  education: "帮扶教育",
  screening: "专项排摸",
  alert: "预警处置",
};
export const alertStatuses = {
  pending: "待核查",
  valid: "有效",
  duplicate: "重复",
  invalid: "无效",
};
export const unwrap = (r) => r?.data ?? r;
export const rowsOf = (r) =>
  Array.isArray(r)
    ? r
    : Array.isArray(r?.rows)
      ? r.rows
      : Array.isArray(r?.data)
        ? r.data
        : r?.data?.rows || [];
export const api = async (url, method = "get", data) =>
  request({ url, method, ...(method === "get" ? { params: data } : { data }) });
export const get = async (url, params) => unwrap(await api(url, "get", params));
export const list = async (url, params) => {
  const r = await api(url, "get", params);
  return {
    rows: rowsOf(r),
    total: r.total ?? r.data?.total ?? rowsOf(r).length,
    summary: r.summary ?? r.data?.summary,
  };
};
export const fmt = (v) => (v ? new Date(v).toLocaleString("zh-CN") : "—");
export const idPath = (base, id) => `${base}/${encodeURIComponent(id)}`;
export async function template(path) {
  const t = await get(path),
    binary = atob(t.xlsx),
    bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0)),
    url = URL.createObjectURL(
      new Blob([bytes], {
        type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      }),
    ),
    a = document.createElement("a");
  a.href = url;
  a.download = t.filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function importXlsx(path, file) {
  if (
    !file.name.toLowerCase().endsWith(".xlsx") ||
    !file.size ||
    file.size > 1_000_000
  )
    throw Error("请上传非空且不超过 1 MB 的固定 XLSX 模板文件");
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 8192)
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return unwrap(
    await api(path, "post", { source: file.name, xlsx: btoa(binary) }),
  );
}
