export type Role = "admin" | "manager" | "member";
export type PageType = "tasks" | "doc" | "report";
export type Permission = "view" | "edit";
export type Status = "todo" | "in_progress" | "review" | "done";
export type Priority = "low" | "medium" | "high" | "urgent";

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: Role;
}

export interface Page {
  id: string;
  title: string;
  icon: string;
  type: PageType;
  content: string;
  config: { source_page_ids?: string[] };
  task_visibility: "own" | "all";
  created_by: string;
  updated_at: string;
}

export interface PageMember {
  page_id: string;
  user_id: string;
  permission: Permission;
}

export interface Task {
  id: string;
  page_id: string;
  title: string;
  description: string;
  status: Status;
  priority: Priority;
  assignee_id: string | null;
  due_date: string | null;
  position: number;
  created_by: string;
  created_at: string;
  updated_at: string;
}

export const STATUSES: { key: Status; label: string; dot: string }[] = [
  { key: "todo", label: "Cần làm", dot: "bg-stone-400" },
  { key: "in_progress", label: "Đang làm", dot: "bg-sky-500" },
  { key: "review", label: "Chờ duyệt", dot: "bg-amber-500" },
  { key: "done", label: "Hoàn thành", dot: "bg-emerald-600" },
];

export const PRIORITIES: { key: Priority; label: string; cls: string }[] = [
  { key: "low", label: "Thấp", cls: "bg-stone-100 text-stone-600" },
  { key: "medium", label: "Vừa", cls: "bg-sky-50 text-sky-700" },
  { key: "high", label: "Cao", cls: "bg-amber-50 text-amber-800" },
  { key: "urgent", label: "Gấp", cls: "bg-red-50 text-red-700" },
];

export const PAGE_TYPES: { key: PageType; label: string; icon: string; hint: string }[] = [
  { key: "tasks", label: "Bảng công việc", icon: "✅", hint: "Kanban / danh sách task, giao việc cho thành viên" },
  { key: "doc", label: "Tài liệu", icon: "📝", hint: "Ghi chú, quy trình, biên bản họp (Markdown)" },
  { key: "report", label: "Báo cáo tiến độ", icon: "📊", hint: "Tự tổng hợp số liệu từ các bảng công việc" },
];

export const ROLE_LABEL: Record<Role, string> = {
  admin: "Admin",
  manager: "Quản lý",
  member: "Nhân viên",
};

export function displayName(p?: Profile | null) {
  if (!p) return "Chưa giao";
  return p.full_name || p.email;
}

/** Ngày hôm nay dạng YYYY-MM-DD theo múi giờ của team (mặc định giờ Việt Nam). */
export function todayStr() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: process.env.NEXT_PUBLIC_TZ || "Asia/Ho_Chi_Minh" });
}

export function isOverdue(t: Task) {
  if (!t.due_date || t.status === "done") return false;
  return t.due_date < todayStr();
}

export function formatDate(d: string | null) {
  if (!d) return "";
  const [y, m, day] = d.split("-");
  return `${day}/${m}/${y}`;
}
