"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  PRIORITIES, STATUSES, displayName, formatDate, isOverdue,
  type Profile, type Status, type Task,
} from "@/lib/types";
import Avatar from "./Avatar";
import TaskEditor from "./TaskEditor";
import type { PageCtx } from "./PageView";

export default function TaskBoard({ page, members, profiles, me, permission }: PageCtx) {
  const supabase = useMemo(() => createClient(), []);
  const canEdit = permission === "edit";
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"board" | "list">("board");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("all");
  const [q, setQ] = useState("");
  const [editing, setEditing] = useState<Task | "new" | null>(null);
  const [newStatus, setNewStatus] = useState<Status>("todo");
  const [dragId, setDragId] = useState<string | null>(null);

  const byId = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  // Người có thể được giao việc: thành viên của trang + admin
  const assignable: Profile[] = useMemo(() => {
    const ids = new Set(members.map((m) => m.user_id));
    return profiles.filter((p) => ids.has(p.id) || p.role === "admin");
  }, [members, profiles]);

  const load = useCallback(async () => {
    // RLS quyết định trả về những task nào — nhân viên chỉ nhận được task của mình.
    const { data, error } = await supabase
      .from("tasks").select("*").eq("page_id", page.id).order("position");
    if (error) setError(error.message);
    else setTasks(data as Task[]);
    setLoading(false);
  }, [supabase, page.id]);

  useEffect(() => {
    load();
    const ch = supabase
      .channel(`tasks-${page.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks", filter: `page_id=eq.${page.id}` }, () => load())
      .subscribe();
    return () => {
      supabase.removeChannel(ch);
    };
  }, [supabase, page.id, load]);

  const filtered = tasks.filter((t) => {
    if (assigneeFilter === "none" && t.assignee_id) return false;
    if (assigneeFilter !== "all" && assigneeFilter !== "none" && t.assignee_id !== assigneeFilter) return false;
    if (q && !t.title.toLowerCase().includes(q.toLowerCase())) return false;
    return true;
  });

  const canMove = (t: Task) => canEdit || t.assignee_id === me.id || t.created_by === me.id;

  async function moveTo(id: string, status: Status) {
    const t = tasks.find((x) => x.id === id);
    if (!t || t.status === status || !canMove(t)) return;
    setTasks((ts) => ts.map((x) => (x.id === id ? { ...x, status } : x)));
    const { error } = await supabase.from("tasks").update({ status }).eq("id", id);
    if (error) {
      setError(error.message);
      load();
    }
  }

  const seesAll = canEdit || page.task_visibility === "all";

  return (
    <div>
      {!seesAll && (
        <div className="mb-4 rounded-md border border-line bg-white px-4 py-2.5 text-sm text-ink-soft">
          👤 Bạn đang thấy các task được giao cho bạn. Người quản lý trang thấy task của cả nhóm.
        </div>
      )}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex rounded-md border border-line bg-white p-0.5">
          {(["board", "list"] as const).map((v) => (
            <button key={v} onClick={() => setView(v)}
              className={`rounded px-3 py-1 text-sm ${view === v ? "bg-stone-100 font-medium" : "text-ink-soft"}`}>
              {v === "board" ? "Kanban" : "Danh sách"}
            </button>
          ))}
        </div>
        <input className="input w-56 py-1.5" placeholder="Tìm task…" value={q} onChange={(e) => setQ(e.target.value)} />
        {seesAll && (
          <select className="input w-52 py-1.5" value={assigneeFilter} onChange={(e) => setAssigneeFilter(e.target.value)}>
            <option value="all">Tất cả mọi người</option>
            <option value="none">Chưa giao</option>
            {assignable.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
          </select>
        )}
        <div className="flex-1" />
        <button className="btn-primary" onClick={() => { setNewStatus("todo"); setEditing("new"); }}>＋ Thêm task</button>
      </div>

      {error && (
        <div className="mb-3 flex items-center justify-between rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
          <button onClick={() => setError(null)} className="px-2">✕</button>
        </div>
      )}

      {loading ? (
        <div className="py-16 text-center text-sm text-ink-faint">Đang tải…</div>
      ) : view === "board" ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
          {STATUSES.map((s) => {
            const col = filtered.filter((t) => t.status === s.key);
            return (
              <section
                key={s.key}
                className={`flex min-h-[200px] flex-col rounded-lg bg-stone-100/70 p-2 ${dragId ? "ring-1 ring-transparent" : ""}`}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => { if (dragId) moveTo(dragId, s.key); setDragId(null); }}
              >
                <h3 className="flex items-center gap-2 px-1.5 pb-2 pt-1 text-sm font-medium">
                  <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                  {s.label}
                  <span className="text-ink-faint">{col.length}</span>
                </h3>
                <div className="flex flex-1 flex-col gap-2">
                  {col.map((t) => (
                    <TaskCard key={t.id} t={t} assignee={t.assignee_id ? byId.get(t.assignee_id) : null}
                      draggable={canMove(t)} onDragStart={() => setDragId(t.id)} onDragEnd={() => setDragId(null)}
                      onClick={() => setEditing(t)} />
                  ))}
                  <button className="btn-ghost justify-start text-xs" onClick={() => { setNewStatus(s.key); setEditing("new"); }}>
                    ＋ Thêm
                  </button>
                </div>
              </section>
            );
          })}
        </div>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-line text-left text-xs text-ink-faint">
              <tr>
                <th className="px-4 py-2 font-medium">Task</th>
                <th className="px-4 py-2 font-medium">Trạng thái</th>
                <th className="px-4 py-2 font-medium">Ưu tiên</th>
                <th className="px-4 py-2 font-medium">Phụ trách</th>
                <th className="px-4 py-2 font-medium">Hạn</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.length === 0 && (
                <tr><td colSpan={5} className="px-4 py-10 text-center text-ink-faint">Chưa có task nào</td></tr>
              )}
              {filtered.map((t) => {
                const pr = PRIORITIES.find((p) => p.key === t.priority)!;
                const a = t.assignee_id ? byId.get(t.assignee_id) : null;
                return (
                  <tr key={t.id} className="cursor-pointer hover:bg-stone-50" onClick={() => setEditing(t)}>
                    <td className="px-4 py-2.5 font-medium">{t.title}</td>
                    <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                      <select className="rounded border border-transparent bg-transparent py-0.5 text-sm hover:border-line disabled:opacity-100"
                        value={t.status} disabled={!canMove(t)} onChange={(e) => moveTo(t.id, e.target.value as Status)}>
                        {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </td>
                    <td className="px-4 py-2.5"><span className={`chip ${pr.cls}`}>{pr.label}</span></td>
                    <td className="px-4 py-2.5">
                      <span className="flex items-center gap-2"><Avatar profile={a} />{displayName(a)}</span>
                    </td>
                    <td className={`px-4 py-2.5 ${isOverdue(t) ? "font-medium text-red-700" : "text-ink-soft"}`}>
                      {formatDate(t.due_date)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {editing && (
        <TaskEditor
          task={editing === "new" ? null : editing}
          defaultStatus={newStatus}
          pageId={page.id}
          me={me}
          canEdit={canEdit}
          assignable={assignable}
          onClose={() => setEditing(null)}
          onSaved={() => { setEditing(null); load(); }}
        />
      )}
    </div>
  );
}

function TaskCard({
  t, assignee, draggable, onDragStart, onDragEnd, onClick,
}: {
  t: Task; assignee?: Profile | null; draggable: boolean;
  onDragStart: () => void; onDragEnd: () => void; onClick: () => void;
}) {
  const pr = PRIORITIES.find((p) => p.key === t.priority)!;
  const overdue = isOverdue(t);
  return (
    <article
      draggable={draggable}
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onClick}
      className="cursor-pointer rounded-md border border-line bg-white p-3 shadow-[0_1px_0_rgba(0,0,0,0.03)] transition hover:border-stone-300"
    >
      <div className={`mb-2 text-sm font-medium leading-snug ${t.status === "done" ? "text-ink-soft line-through" : ""}`}>{t.title}</div>
      <div className="flex items-center gap-2">
        <span className={`chip ${pr.cls}`}>{pr.label}</span>
        {t.due_date && (
          <span className={`text-xs ${overdue ? "font-medium text-red-700" : "text-ink-faint"}`}>
            {overdue ? "Trễ · " : ""}{formatDate(t.due_date)}
          </span>
        )}
        <span className="flex-1" />
        <Avatar profile={assignee} />
      </div>
    </article>
  );
}
