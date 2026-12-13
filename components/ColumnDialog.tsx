"use client";

import { useState } from "react";
import { COLUMN_TYPES, type Column, type ColumnType } from "@/lib/types";
import Modal from "./Modal";

/** Thêm cột mới hoặc sửa / xoá một cột có sẵn. */
export default function ColumnDialog({
  column, onClose, onSave, onDelete,
}: {
  column: Column | null; // null = thêm mới
  onClose: () => void;
  onSave: (c: Column) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const isNew = !column;
  const [name, setName] = useState(column?.name ?? "");
  const [type, setType] = useState<ColumnType>(column?.type ?? "text");
  const [options, setOptions] = useState((column?.options ?? []).join("\n"));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const needsOptions = type === "select" || type === "multi";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    const opts = [...new Set(options.split("\n").map((s) => s.trim()).filter(Boolean))];
    await onSave({
      id: column?.id ?? `c_${Math.random().toString(36).slice(2, 10)}`,
      name: name.trim(),
      type,
      ...(needsOptions ? { options: opts } : {}),
    });
    setSaving(false);
  }

  return (
    <Modal open onClose={onClose} title={isNew ? "Thêm cột" : "Sửa cột"}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label className="label" htmlFor="col-name">Tên cột</label>
          <input id="col-name" className="input" value={name} onChange={(e) => setName(e.target.value)}
            placeholder="VD: Khách hàng, Ngân sách, Link tài liệu…" autoFocus />
        </div>

        <div>
          <label className="label">Kiểu dữ liệu</label>
          <div className="grid grid-cols-4 gap-2">
            {COLUMN_TYPES.map((t) => (
              <button type="button" key={t.key} disabled={!isNew} onClick={() => setType(t.key)}
                className={`flex flex-col items-center gap-1 rounded-md border px-2 py-2 text-xs ${
                  type === t.key ? "border-accent bg-accent-soft font-medium" : "border-line hover:bg-stone-50"
                } disabled:cursor-not-allowed disabled:opacity-60`}>
                <span className="text-base">{t.icon}</span>{t.label}
              </button>
            ))}
          </div>
          {!isNew && <p className="mt-1 text-xs text-ink-faint">Không đổi được kiểu của cột đã tạo. Hãy xoá và tạo cột mới nếu cần.</p>}
        </div>

        {needsOptions && (
          <div>
            <label className="label" htmlFor="col-opts">Các lựa chọn (mỗi dòng một lựa chọn)</label>
            <textarea id="col-opts" className="input min-h-[120px] leading-6" value={options}
              onChange={(e) => setOptions(e.target.value)} placeholder={"Marketing\nKinh doanh\nKỹ thuật"} />
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-line pt-4">
          {!isNew && onDelete && (
            confirmDelete ? (
              <>
                <button type="button" className="btn bg-red-700 text-white hover:bg-red-800" onClick={onDelete}>Xác nhận xoá cột</button>
                <button type="button" className="btn-ghost" onClick={() => setConfirmDelete(false)}>Không</button>
              </>
            ) : (
              <button type="button" className="btn-danger" onClick={() => setConfirmDelete(true)}>Xoá cột</button>
            )
          )}
          <div className="flex-1" />
          <button type="button" className="btn-ghost" onClick={onClose}>Huỷ</button>
          <button className="btn-primary" disabled={saving || !name.trim()}>{saving ? "Đang lưu…" : isNew ? "Thêm cột" : "Lưu"}</button>
        </div>
      </form>
    </Modal>
  );
}
