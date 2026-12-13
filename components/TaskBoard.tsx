"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  PRIORITIES, STATUSES, displayName, formatDate, isOverdue,
  type Column, type Profile, type Status, type Task,
} from "@/lib/types";
import Avatar from "./Avatar";
import TableView from "./TableView";
import TaskEditor from "./TaskEditor";
import type { PageCtx } from "./PageView";

export default function TaskBoard({ page, members, profiles, me, permission }: PageCtx) {
  const supabase = useMemo(() => createClient(), []);
  const router = useRouter();
  const canEdit = permission === "edit";
  const [columns, setColumns] = useState<Column[]>(page.columns ?? []);
  useEffect(() => setColumns(page.columns ?? []), [page.columns]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<"table" | "board">("table");
  useEffect(() => {
    try { if (localStorage.getItem(`view-${page.id}`) === "board") setView("board"); } catch { /* bỏ qua */ }
  }, [page.id]);
  const chooseView = (v: "table" | "board") => {
    setView(v);
    try { localStorage.setItem(`view-${page.id}`, v); } catch { /* bỏ qua */ }
  };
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

  async function updateTask(id: string, patch: Partial<Task>) {
    setTasks((ts) => ts.map((x) => (x.id === id ? { ...x, ...patch } : x)));
    const { error } = await supabase.from("tasks").update(patch).eq("id", id);
    if (error) { setError(error.message); load(); }
  }

  async function setProp(id: string, key: string, value: unknown) {
    setTasks((ts) => ts.map((x) => {
      if (x.id !== id) return x;
      const props = { ...(x.props ?? {}) };
      if (value == null) delete props[key]; else props[key] = value;
      return { ...x, props };
    }));
    const { error } = await supabase.rpc("set_task_prop", { p_task: id, p_key: key, p_value: value ?? null });
    if (error) { setError(error.message); load(); }
  }

  async function createRow(title: string) {
    const { error } = await supabase.from("tasks").insert({
      page_id: page.id, title, assignee_id: canEdit ? null : me.id,
      ...(assigneeFilter !== "all" && assigneeFilter !== "none" && canEdit ? { assignee_id: assigneeFilter } : {}),
    });
    if (error) setError(error.message);
    else load();
  }

  async function saveColumns(next: Column[]) {
    const prev = columns;
    setColumns(next);
    const { error } = await supabase.from("pages").update({ columns: next }).eq("id", page.id);
    if (error) { setError(error.message); setColumns(prev); }
    else router.refresh();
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
          {(["table", "board"] as const).map((v) => (
            <button key={v} onClick={() => chooseView(v)}
              className={`rounded px-3 py-1 text-sm ${view === v ? "bg-stone-100 font-medium" : "text-ink-soft"}`}>
              {v === "table" ? "▦ Bảng" : "▥ Kanban"}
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
        <TableView
          tasks={filtered}
          columns={columns}
          people={assignable}
          byId={byId}
          me={me}
          canEdit={canEdit}
          onOpen={(t) => setEditing(t)}
          onUpdate={updateTask}
          onSetProp={setProp}
          onCreate={createRow}
          onColumnsChange={saveColumns}
        />
      )}

      {editing && (
        <TaskEditor
          task={editing === "new" ? null : editing}
          defaultStatus={newStatus}
          pageId={page.id}
          me={me}
          canEdit={canEdit}
          assignable={assignable}
          columns={columns}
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
