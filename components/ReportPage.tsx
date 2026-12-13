"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { STATUSES, displayName, formatDate, isOverdue, type Task } from "@/lib/types";
import Avatar from "./Avatar";
import type { PageCtx } from "./PageView";

export default function ReportPage({ page, profiles, permission, taskPages }: PageCtx) {
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const canEdit = permission === "edit";
  const configured = page.config?.source_page_ids ?? [];
  // Chỉ giữ những nguồn mà người xem có quyền thấy
  const sources = configured.length ? taskPages.filter((p) => configured.includes(p.id)) : taskPages;
  const sourceIds = sources.map((s) => s.id);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [loading, setLoading] = useState(true);
  const [picking, setPicking] = useState(false);
  const byId = useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles]);
  const key = sourceIds.join(",");

  useEffect(() => {
    if (!sourceIds.length) { setTasks([]); setLoading(false); return; }
    supabase.from("tasks").select("*").in("page_id", sourceIds).then(({ data }) => {
      setTasks((data ?? []) as Task[]);
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [supabase, key]);

  async function toggleSource(id: string) {
    const base = configured.length ? configured : taskPages.map((p) => p.id);
    const next = base.includes(id) ? base.filter((x) => x !== id) : [...base, id];
    await supabase.from("pages").update({ config: { ...page.config, source_page_ids: next } }).eq("id", page.id);
    router.refresh();
  }

  const total = tasks.length;
  const done = tasks.filter((t) => t.status === "done").length;
  const overdue = tasks.filter(isOverdue);
  const inProgress = tasks.filter((t) => t.status === "in_progress" || t.status === "review").length;
  const pct = total ? Math.round((done / total) * 100) : 0;

  const people = useMemo(() => {
    const m = new Map<string, { total: number; done: number; active: number; overdue: number }>();
    for (const t of tasks) {
      const k = t.assignee_id ?? "";
      const r = m.get(k) ?? { total: 0, done: 0, active: 0, overdue: 0 };
      r.total++;
      if (t.status === "done") r.done++;
      if (t.status === "in_progress" || t.status === "review") r.active++;
      if (isOverdue(t)) r.overdue++;
      m.set(k, r);
    }
    return [...m.entries()].sort((a, b) => b[1].total - a[1].total);
  }, [tasks]);

  const pageName = new Map(taskPages.map((p) => [p.id, `${p.icon} ${p.title}`]));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2 text-sm text-ink-soft">
        <span>Nguồn dữ liệu:</span>
        {sources.length === 0 && <span className="text-ink-faint">chưa có bảng công việc nào bạn được xem</span>}
        {sources.map((s) => <span key={s.id} className="chip bg-white text-ink ring-1 ring-line">{s.icon} {s.title}</span>)}
        {canEdit && taskPages.length > 0 && (
          <button className="btn-ghost text-xs" onClick={() => setPicking((v) => !v)}>Chọn bảng…</button>
        )}
      </div>
      {picking && (
        <div className="card flex flex-wrap gap-3 p-3">
          {taskPages.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={sourceIds.includes(p.id)} onChange={() => toggleSource(p.id)} />
              {p.icon} {p.title}
            </label>
          ))}
        </div>
      )}
      <p className="text-xs text-ink-faint">Số liệu chỉ gồm những task bạn có quyền xem, nên mỗi người sẽ thấy báo cáo khác nhau.</p>

      {loading ? (
        <div className="py-16 text-center text-sm text-ink-faint">Đang tải…</div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="Tổng số task" value={total} />
            <Stat label="Hoàn thành" value={`${pct}%`} sub={`${done}/${total} task`} />
            <Stat label="Đang xử lý" value={inProgress} />
            <Stat label="Trễ hạn" value={overdue.length} warn={overdue.length > 0} />
          </div>

          <section className="card p-5">
            <h3 className="mb-3 text-sm font-semibold">Phân bổ theo trạng thái</h3>
            <div className="flex h-3 overflow-hidden rounded-full bg-stone-100">
              {STATUSES.map((s) => {
                const n = tasks.filter((t) => t.status === s.key).length;
                return total ? <div key={s.key} className={s.dot} style={{ width: `${(n / total) * 100}%` }} title={`${s.label}: ${n}`} /> : null;
              })}
            </div>
            <div className="mt-3 flex flex-wrap gap-4 text-xs text-ink-soft">
              {STATUSES.map((s) => (
                <span key={s.key} className="flex items-center gap-1.5">
                  <span className={`h-2 w-2 rounded-full ${s.dot}`} />
                  {s.label} <b className="text-ink">{tasks.filter((t) => t.status === s.key).length}</b>
                </span>
              ))}
            </div>
          </section>

          <section className="card overflow-x-auto">
            <h3 className="px-5 pt-4 text-sm font-semibold">Theo người phụ trách</h3>
            <table className="mt-2 w-full text-sm">
              <thead className="border-b border-line text-left text-xs text-ink-faint">
                <tr>
                  <th className="px-5 py-2 font-medium">Người</th>
                  <th className="px-3 py-2 text-right font-medium">Tổng</th>
                  <th className="px-3 py-2 text-right font-medium">Đang làm</th>
                  <th className="px-3 py-2 text-right font-medium">Trễ hạn</th>
                  <th className="w-1/3 px-5 py-2 font-medium">Tiến độ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {people.length === 0 && <tr><td colSpan={5} className="px-5 py-8 text-center text-ink-faint">Chưa có dữ liệu</td></tr>}
                {people.map(([id, r]) => {
                  const p = id ? byId.get(id) : null;
                  const pp = Math.round((r.done / r.total) * 100);
                  return (
                    <tr key={id || "none"}>
                      <td className="px-5 py-2.5"><span className="flex items-center gap-2"><Avatar profile={p} />{displayName(p)}</span></td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.total}</td>
                      <td className="px-3 py-2.5 text-right tabular-nums">{r.active}</td>
                      <td className={`px-3 py-2.5 text-right tabular-nums ${r.overdue ? "font-medium text-red-700" : ""}`}>{r.overdue}</td>
                      <td className="px-5 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-stone-100">
                            <div className="h-full bg-emerald-600" style={{ width: `${pp}%` }} />
                          </div>
                          <span className="w-10 text-right text-xs tabular-nums text-ink-soft">{pp}%</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          {overdue.length > 0 && (
            <section className="card p-5">
              <h3 className="mb-3 text-sm font-semibold text-red-800">Task trễ hạn</h3>
              <ul className="divide-y divide-line">
                {overdue.sort((a, b) => (a.due_date! < b.due_date! ? -1 : 1)).map((t) => {
                  const p = t.assignee_id ? byId.get(t.assignee_id) : null;
                  return (
                    <li key={t.id} className="flex items-center gap-3 py-2 text-sm">
                      <Avatar profile={p} />
                      <a href={`/p/${t.page_id}`} className="flex-1 hover:underline">{t.title}</a>
                      <span className="text-xs text-ink-faint">{pageName.get(t.page_id)}</span>
                      <span className="w-24 text-right text-xs font-medium text-red-700">{formatDate(t.due_date)}</span>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}
        </>
      )}
    </div>
  );
}

function Stat({ label, value, sub, warn }: { label: string; value: number | string; sub?: string; warn?: boolean }) {
  return (
    <div className="card p-4">
      <div className="text-xs text-ink-soft">{label}</div>
      <div className={`mt-1 text-2xl font-semibold tabular-nums ${warn ? "text-red-700" : ""}`}>{value}</div>
      {sub && <div className="text-xs text-ink-faint">{sub}</div>}
    </div>
  );
}
