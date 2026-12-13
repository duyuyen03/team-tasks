"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ROLE_LABEL, displayName, type Permission } from "@/lib/types";
import Avatar from "./Avatar";
import Modal from "./Modal";
import type { PageCtx } from "./PageView";

export default function ShareDialog({
  open, onClose, page, members, profiles, me, permission,
}: PageCtx & { open: boolean; onClose: () => void }) {
  const router = useRouter();
  const canEdit = permission === "edit";
  const [addId, setAddId] = useState("");
  const [addPerm, setAddPerm] = useState<Permission>("view");
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const supabase = createClient();

  const memberIds = new Set(members.map((m) => m.user_id));
  const candidates = profiles.filter((p) => !memberIds.has(p.id) && p.role !== "admin");
  const byId = new Map(profiles.map((p) => [p.id, p]));

  async function run(fn: () => PromiseLike<{ error: { message: string } | null }>) {
    setError(null);
    const { error } = await fn();
    if (error) setError(error.message);
    router.refresh();
  }

  const add = () =>
    addId &&
    run(() => supabase.from("page_members").insert({ page_id: page.id, user_id: addId, permission: addPerm })).then(() => setAddId(""));

  async function deletePage() {
    const { error } = await supabase.from("pages").delete().eq("id", page.id);
    if (error) return setError(error.message);
    onClose();
    router.push("/");
    router.refresh();
  }

  const canDelete = me.role === "admin" || page.created_by === me.id;

  return (
    <Modal open={open} onClose={onClose} title={canEdit ? "Chia sẻ & phân quyền" : "Thành viên của trang"} wide>
      <div className="mb-4 rounded-md bg-accent-soft p-3 text-xs leading-5 text-ink-soft">
        <b className="text-ink">Quản lý trang</b>: sửa trang, thấy mọi task, giao việc cho người khác.
        <br />
        <b className="text-ink">Thành viên</b>: chỉ thấy task được giao cho mình
        {page.type === "tasks" && page.task_visibility === "all" && " (trang này đang bật cho thành viên xem tất cả)"}.
        <br />
        Admin luôn thấy mọi trang.
      </div>

      <ul className="mb-4 divide-y divide-line rounded-md border border-line">
        {members.map((m) => {
          const p = byId.get(m.user_id);
          const isCreator = m.user_id === page.created_by;
          return (
            <li key={m.user_id} className="flex items-center gap-3 px-3 py-2">
              <Avatar profile={p} size={28} />
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-medium">
                  {displayName(p)} {m.user_id === me.id && <span className="text-ink-faint">(bạn)</span>}
                </div>
                <div className="truncate text-xs text-ink-faint">
                  {p?.email} · {p ? ROLE_LABEL[p.role] : ""}
                  {isCreator && " · người tạo"}
                </div>
              </div>
              {canEdit && !isCreator ? (
                <>
                  <select
                    className="input w-40 py-1"
                    value={m.permission}
                    onChange={(e) =>
                      run(() =>
                        supabase.from("page_members").update({ permission: e.target.value })
                          .eq("page_id", page.id).eq("user_id", m.user_id)
                      )
                    }
                  >
                    <option value="view">Thành viên</option>
                    <option value="edit">Quản lý trang</option>
                  </select>
                  <button
                    className="btn-danger px-2"
                    aria-label="Gỡ khỏi trang"
                    onClick={() =>
                      run(() => supabase.from("page_members").delete().eq("page_id", page.id).eq("user_id", m.user_id))
                    }
                  >
                    ✕
                  </button>
                </>
              ) : (
                <span className="text-xs text-ink-soft">{m.permission === "edit" ? "Quản lý trang" : "Thành viên"}</span>
              )}
            </li>
          );
        })}
      </ul>

      {canEdit && (
        <>
          <div className="mb-5 flex gap-2">
            <select className="input flex-1" value={addId} onChange={(e) => setAddId(e.target.value)}>
              <option value="">Chọn người để thêm…</option>
              {candidates.map((p) => (
                <option key={p.id} value={p.id}>
                  {displayName(p)} — {p.email}
                </option>
              ))}
            </select>
            <select className="input w-40" value={addPerm} onChange={(e) => setAddPerm(e.target.value as Permission)}>
              <option value="view">Thành viên</option>
              <option value="edit">Quản lý trang</option>
            </select>
            <button className="btn-primary" onClick={add} disabled={!addId}>Thêm</button>
          </div>

          {page.type === "tasks" && (
            <label className="mb-5 flex cursor-pointer items-start gap-3 rounded-md border border-line p-3">
              <input
                type="checkbox"
                className="mt-1"
                checked={page.task_visibility === "all"}
                onChange={(e) =>
                  run(() => supabase.from("pages").update({ task_visibility: e.target.checked ? "all" : "own" }).eq("id", page.id))
                }
              />
              <span>
                <span className="block text-sm font-medium">Cho thành viên xem task của cả nhóm</span>
                <span className="block text-xs text-ink-soft">
                  Tắt (mặc định): mỗi nhân viên chỉ thấy task của chính mình. Bật: dùng cho bảng chung của cả nhóm.
                </span>
              </span>
            </label>
          )}
        </>
      )}

      {error && <p className="mb-3 text-sm text-red-700">{error}</p>}

      {canDelete && (
        <div className="flex items-center justify-between border-t border-line pt-4">
          <span className="text-xs text-ink-faint">Xoá trang sẽ xoá toàn bộ task và nội dung bên trong.</span>
          {confirmDelete ? (
            <span className="flex gap-2">
              <button className="btn-ghost" onClick={() => setConfirmDelete(false)}>Huỷ</button>
              <button className="btn bg-red-700 text-white hover:bg-red-800" onClick={deletePage}>Xác nhận xoá</button>
            </span>
          ) : (
            <button className="btn-danger" onClick={() => setConfirmDelete(true)}>Xoá trang</button>
          )}
        </div>
      )}
    </Modal>
  );
}
