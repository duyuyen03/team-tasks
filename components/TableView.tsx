"use client";

import { useMemo, useRef, useState } from "react";
import {
  COLUMN_TYPES, PRIORITIES, STATUSES, displayName, isOverdue,
  type Column, type Priority, type Profile, type Status, type Task,
} from "@/lib/types";
import Avatar from "./Avatar";
import ColumnDialog from "./ColumnDialog";
import PropEditor from "./PropEditor";

type BuiltIn = "title" | "status" | "assignee" | "priority" | "due_date";
type SortKey = BuiltIn | string;

const WIDTH: Record<string, number> = {
  title: 300, status: 140, assignee: 190, priority: 110, due_date: 140,
  text: 220, number: 120, select: 160, multi: 220, date: 140, checkbox: 120, person: 190, url: 220,
};

export default function TableView({
  tasks, columns, people, byId, me, canEdit, onOpen, onUpdate, onSetProp, onCreate, onColumnsChange,
}: {
  tasks: Task[];
  columns: Column[];
  people: Profile[];
  byId: Map<string, Profile>;
  me: Profile;
  canEdit: boolean;
  onOpen: (t: Task) => void;
  onUpdate: (id: string, patch: Partial<Task>) => void;
  onSetProp: (id: string, key: string, value: unknown) => void;
  onCreate: (title: string) => Promise<void>;
  onColumnsChange: (cols: Column[]) => Promise<void>;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const [editingCol, setEditingCol] = useState<Column | "new" | null>(null);
  const [newTitle, setNewTitle] = useState("");

  const own = (t: Task) => t.assignee_id === me.id || t.created_by === me.id;
  const canRow = (t: Task) => canEdit || own(t);

  const sorted = useMemo(() => {
    if (!sort) return tasks;
    const val = (t: Task): string | number => {
      switch (sort.key) {
        case "title": return t.title.toLowerCase();
        case "status": return STATUSES.findIndex((s) => s.key === t.status);
        case "priority": return PRIORITIES.findIndex((p) => p.key === t.priority);
        case "assignee": return displayName(t.assignee_id ? byId.get(t.assignee_id) : null).toLowerCase();
        case "due_date": return t.due_date ?? "9999";
        default: {
          const v = t.props?.[sort.key];
          if (v == null) return sort.dir === 1 ? "￿" : "";
          if (typeof v === "number") return v;
          if (typeof v === "boolean") return v ? 1 : 0;
          if (Array.isArray(v)) return v.join(",").toLowerCase();
          return String(v).toLowerCase();
        }
      }
    };
    return [...tasks].sort((a, b) => {
      const x = val(a), y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [tasks, sort, byId]);

  const toggleSort = (key: SortKey) =>
    setSort((s) => (!s || s.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null));

  const sortMark = (key: SortKey) => (sort?.key === key ? (sort.dir === 1 ? " ↑" : " ↓") : "");

  const totalWidth =
    WIDTH.title + WIDTH.status + WIDTH.assignee + WIDTH.priority + WIDTH.due_date +
    columns.reduce((s, c) => s + (WIDTH[c.type] ?? 180), 0) + (canEdit ? 48 : 0);

  const th = "border-b border-r border-line px-2 py-2 text-left text-xs font-medium text-ink-soft last:border-r-0";
  const td = "border-b border-r border-line p-0 align-middle last:border-r-0";

  async function addRow(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;
    await onCreate(newTitle.trim());
    setNewTitle("");
  }

  return (
    <div className="card overflow-hidden">
      <div className="overflow-x-auto">
        <table className="table-fixed border-collapse text-sm" style={{ width: Math.max(totalWidth, 600) }}>
          <colgroup>
            <col style={{ width: WIDTH.title }} />
            <col style={{ width: WIDTH.status }} />
            <col style={{ width: WIDTH.assignee }} />
            <col style={{ width: WIDTH.priority }} />
            <col style={{ width: WIDTH.due_date }} />
            {columns.map((c) => <col key={c.id} style={{ width: WIDTH[c.type] ?? 180 }} />)}
            {canEdit && <col style={{ width: 48 }} />}
          </colgroup>
          <thead className="bg-stone-50/80">
            <tr>
              <th className={`${th} sticky left-0 z-10 bg-stone-50 shadow-[1px_0_0_0_#e6e4df]`}><button className="w-full text-left hover:text-ink" onClick={() => toggleSort("title")}>Aa Tên task{sortMark("title")}</button></th>
              <th className={th}><button className="w-full text-left hover:text-ink" onClick={() => toggleSort("status")}>◔ Trạng thái{sortMark("status")}</button></th>
              <th className={th}><button className="w-full text-left hover:text-ink" onClick={() => toggleSort("assignee")}>👤 Phụ trách{sortMark("assignee")}</button></th>
              <th className={th}><button className="w-full text-left hover:text-ink" onClick={() => toggleSort("priority")}>⚑ Ưu tiên{sortMark("priority")}</button></th>
              <th className={th}><button className="w-full text-left hover:text-ink" onClick={() => toggleSort("due_date")}>📅 Hạn chót{sortMark("due_date")}</button></th>
              {columns.map((c) => {
                const icon = COLUMN_TYPES.find((t) => t.key === c.type)?.icon;
                return (
                  <th key={c.id} className={th}>
                    <div className="group flex items-center gap-1">
                      <button className="min-w-0 flex-1 truncate text-left hover:text-ink" onClick={() => toggleSort(c.id)} title={c.name}>
                        {icon} {c.name}{sortMark(c.id)}
                      </button>
                      {canEdit && (
                        <button className="rounded px-1 text-ink-faint opacity-0 hover:bg-stone-200 hover:text-ink group-hover:opacity-100 focus:opacity-100"
                          onClick={() => setEditingCol(c)} aria-label={`Sửa cột ${c.name}`}>⋯</button>
                      )}
                    </div>
                  </th>
                );
              })}
              {canEdit && (
                <th className={`${th} text-center`}>
                  <button className="rounded px-2 text-base text-ink-soft hover:bg-stone-200 hover:text-ink" onClick={() => setEditingCol("new")}
                    aria-label="Thêm cột" title="Thêm cột">＋</button>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {sorted.map((t) => {
              const rowOk = canRow(t);
              const a = t.assignee_id ? byId.get(t.assignee_id) : null;
              const pr = PRIORITIES.find((p) => p.key === t.priority)!;
              const st = STATUSES.find((s) => s.key === t.status)!;
              return (
                <tr key={t.id} className="group/row hover:bg-stone-50">
                  {/* Tên */}
                  <td className={`${td} sticky left-0 z-10 bg-white shadow-[1px_0_0_0_#e6e4df] group-hover/row:bg-stone-50`}>
                    <div className="flex items-center">
                      <CellText value={t.title} disabled={!canEdit} bold onSave={(v) => v && onUpdate(t.id, { title: v })} />
                      <button onClick={() => onOpen(t)}
                        className="mr-1 shrink-0 rounded border border-line bg-white px-1.5 py-0.5 text-[11px] text-ink-soft opacity-0 hover:text-ink group-hover/row:opacity-100 focus:opacity-100">
                        Mở
                      </button>
                    </div>
                  </td>
                  {/* Trạng thái */}
                  <td className={td}>
                    <div className="relative px-2 py-1.5">
                      <span className="flex items-center gap-1.5"><span className={`h-2 w-2 rounded-full ${st.dot}`} />{st.label}</span>
                      <select className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" value={t.status} disabled={!rowOk}
                        onChange={(e) => onUpdate(t.id, { status: e.target.value as Status })} aria-label="Trạng thái">
                        {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
                      </select>
                    </div>
                  </td>
                  {/* Phụ trách */}
                  <td className={td}>
                    <div className="relative px-2 py-1.5">
                      <span className="flex items-center gap-1.5 truncate"><Avatar profile={a} size={20} />{a ? displayName(a) : <span className="text-ink-faint">Chưa giao</span>}</span>
                      <select className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" value={t.assignee_id ?? ""} disabled={!canEdit}
                        onChange={(e) => onUpdate(t.id, { assignee_id: e.target.value || null })} aria-label="Phụ trách">
                        <option value="">Chưa giao</option>
                        {people.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
                      </select>
                    </div>
                  </td>
                  {/* Ưu tiên */}
                  <td className={td}>
                    <div className="relative px-2 py-1.5">
                      <span className={`chip ${pr.cls}`}>{pr.label}</span>
                      <select className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" value={t.priority} disabled={!canEdit}
                        onChange={(e) => onUpdate(t.id, { priority: e.target.value as Priority })} aria-label="Ưu tiên">
                        {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
                      </select>
                    </div>
                  </td>
                  {/* Hạn chót */}
                  <td className={td}>
                    <input type="date" value={t.due_date ?? ""} disabled={!canEdit} aria-label="Hạn chót"
                      onChange={(e) => onUpdate(t.id, { due_date: e.target.value || null })}
                      className={`w-full rounded bg-transparent px-2 py-1.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-accent/20 ${isOverdue(t) ? "font-medium text-red-700" : ""}`} />
                  </td>
                  {/* Cột tuỳ chỉnh */}
                  {columns.map((c) => (
                    <td key={c.id} className={td}>
                      <PropEditor compact col={c} value={t.props?.[c.id]} people={people} disabled={!rowOk}
                        onSave={(v) => onSetProp(t.id, c.id, v)} />
                    </td>
                  ))}
                  {canEdit && <td className={td} />}
                </tr>
              );
            })}
            <tr>
              <td colSpan={5 + columns.length + (canEdit ? 1 : 0)} className="p-0">
                <form onSubmit={addRow} className="flex items-center">
                  <span className="pl-3 text-ink-faint">＋</span>
                  <input className="w-full bg-transparent px-2 py-2 text-sm outline-none placeholder:text-ink-faint"
                    placeholder={canEdit ? "Dòng mới — gõ tên task rồi Enter" : "Task mới cho bạn — gõ tên rồi Enter"}
                    value={newTitle} onChange={(e) => setNewTitle(e.target.value)} />
                </form>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <div className="border-t border-line bg-stone-50/60 px-3 py-1.5 text-xs text-ink-faint">
        {tasks.length} dòng{sort && " · bấm lại tiêu đề cột để đổi chiều / bỏ sắp xếp"}
      </div>

      {editingCol && (
        <ColumnDialog
          column={editingCol === "new" ? null : editingCol}
          onClose={() => setEditingCol(null)}
          onSave={async (c) => {
            const next = editingCol === "new" ? [...columns, c] : columns.map((x) => (x.id === c.id ? c : x));
            await onColumnsChange(next);
            setEditingCol(null);
          }}
          onDelete={editingCol === "new" ? undefined : async () => {
            await onColumnsChange(columns.filter((x) => x.id !== (editingCol as Column).id));
            setEditingCol(null);
          }}
        />
      )}
    </div>
  );
}

/** Ô văn bản cho tên task: gõ trực tiếp, lưu khi rời ô hoặc Enter. */
function CellText({ value, disabled, bold, onSave }: { value: string; disabled?: boolean; bold?: boolean; onSave: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [focused, setFocused] = useState(false);
  const cancelled = useRef(false);
  const shown = focused ? draft : value;
  return (
    <input
      className={`min-w-0 flex-1 rounded bg-transparent px-2 py-1.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-accent/20 disabled:cursor-default ${bold ? "font-medium" : ""}`}
      value={shown}
      disabled={disabled}
      onFocus={() => { setDraft(value); setFocused(true); cancelled.current = false; }}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={() => {
        setFocused(false);
        if (!cancelled.current && draft.trim() && draft !== value) onSave(draft.trim());
      }}
      onKeyDown={(e) => {
        if (e.key === "Enter") (e.target as HTMLInputElement).blur();
        if (e.key === "Escape") { cancelled.current = true; (e.target as HTMLInputElement).blur(); }
      }}
      aria-label="Tên task"
    />
  );
}
