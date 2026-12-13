"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PRIORITIES, STATUSES, displayName, type Column, type Priority, type Profile, type Status, type Task } from "@/lib/types";
import Modal from "./Modal";
import PropEditor from "./PropEditor";

export default function TaskEditor({
  task, defaultStatus, pageId, me, canEdit, assignable, columns = [], onClose, onSaved,
}: {
  task: Task | null;
  defaultStatus: Status;
  pageId: string;
  me: Profile;
  canEdit: boolean;
  assignable: Profile[];
  columns?: Column[];
  onClose: () => void;
  onSaved: () => void;
}) {
  const isNew = !task;
  // Thành viên: khi tạo mới được nhập đủ (task tự giao cho mình); khi sửa chỉ đổi trạng thái + mô tả.
  const full = canEdit || isNew;
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [status, setStatus] = useState<Status>(task?.status ?? defaultStatus);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [assignee, setAssignee] = useState<string>(task ? task.assignee_id ?? "" : canEdit ? "" : me.id);
  const [due, setDue] = useState(task?.due_date ?? "");
  const [props, setProps] = useState<Record<string, unknown>>(task?.props ?? {});
  const setPropValue = (k: string, v: unknown) =>
    setProps((p) => { const n = { ...p }; if (v == null) delete n[k]; else n[k] = v; return n; });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const supabase = createClient();

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return setError("Nhập tên task");
    setSaving(true);
    setError(null);
    const payload = full
      ? { title: title.trim(), description, status, priority, assignee_id: assignee || null, due_date: due || null, props }
      : { description, status, props };
    const { error } = isNew
      ? await supabase.from("tasks").insert({ ...payload, page_id: pageId })
      : await supabase.from("tasks").update(payload).eq("id", task!.id);
    setSaving(false);
    if (error) return setError(error.message);
    onSaved();
  }

  async function remove() {
    const { error } = await supabase.from("tasks").delete().eq("id", task!.id);
    if (error) return setError(error.message);
    onSaved();
  }

  return (
    <Modal open onClose={onClose} title={isNew ? "Task mới" : "Chi tiết task"} wide>
      <form onSubmit={save} className="space-y-4">
        <div>
          <label className="label" htmlFor="t-title">Tên task</label>
          <input id="t-title" className="input text-base font-medium" value={title} disabled={!full}
            onChange={(e) => setTitle(e.target.value)} autoFocus={isNew} />
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <div>
            <label className="label">Trạng thái</label>
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value as Status)}>
              {STATUSES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Ưu tiên</label>
            <select className="input" value={priority} disabled={!full} onChange={(e) => setPriority(e.target.value as Priority)}>
              {PRIORITIES.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Phụ trách</label>
            <select className="input" value={assignee} disabled={!canEdit} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">Chưa giao</option>
              {assignable.map((p) => <option key={p.id} value={p.id}>{displayName(p)}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Hạn chót</label>
            <input type="date" className="input" value={due} disabled={!full} onChange={(e) => setDue(e.target.value)} />
          </div>
        </div>

        {columns.length > 0 && (
          <div className="grid grid-cols-1 gap-3 rounded-md bg-stone-50 p-3 md:grid-cols-2">
            {columns.map((c) => (
              <div key={c.id}>
                <span className="label">{c.name}</span>
                <PropEditor col={c} value={props[c.id]} people={assignable} onSave={(v) => setPropValue(c.id, v)} />
              </div>
            ))}
          </div>
        )}

        <div>
          <label className="label" htmlFor="t-desc">Mô tả / cập nhật tiến độ</label>
          <textarea id="t-desc" className="input min-h-[140px] leading-6" value={description}
            onChange={(e) => setDescription(e.target.value)} placeholder="Chi tiết công việc, link, ghi chú tiến độ…" />
        </div>

        {!canEdit && !isNew && (
          <p className="text-xs text-ink-faint">Bạn có thể cập nhật trạng thái và mô tả. Các mục khác do người quản lý trang chỉnh.</p>
        )}
        {error && <p className="text-sm text-red-700">{error}</p>}

        <div className="flex items-center gap-2 border-t border-line pt-4">
          {canEdit && !isNew && (
            confirmDelete ? (
              <>
                <button type="button" className="btn bg-red-700 text-white hover:bg-red-800" onClick={remove}>Xác nhận xoá</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>Không</button>
              </>
            ) : (
              <button type="button" className="btn-danger" onClick={() => setConfirmDelete(true)}>Xoá task</button>
            )
          )}
          <div className="flex-1" />
          <button type="button" className="btn-ghost" onClick={onClose}>Huỷ</button>
          <button className="btn-primary" disabled={saving}>{saving ? "Đang lưu…" : isNew ? "Tạo task" : "Lưu"}</button>
        </div>
      </form>
    </Modal>
  );
}
