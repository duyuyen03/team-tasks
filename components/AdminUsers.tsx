"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { ROLE_LABEL, type Profile, type Role } from "@/lib/types";
import Avatar from "./Avatar";
import Modal from "./Modal";

export default function AdminUsers({ profiles, meId }: { profiles: Profile[]; meId: string }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);

  async function changeRole(id: string, role: Role) {
    setError(null);
    const { error } = await createClient().from("profiles").update({ role }).eq("id", id);
    if (error) setError(error.message);
    router.refresh();
  }

  async function removeUser(id: string) {
    const res = await fetch("/api/users", { method: "DELETE", body: JSON.stringify({ id }) });
    const j = await res.json();
    if (!res.ok) setError(j.error);
    setConfirmId(null);
    router.refresh();
  }

  return (
    <div className="mx-auto max-w-4xl px-8 py-10">
      <div className="mb-6 flex items-end justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Thành viên & vai trò</h1>
          <p className="mt-1 text-sm text-ink-soft">
            Admin thấy mọi trang. Quản lý được tạo trang mới. Nhân viên chỉ thấy trang được chia sẻ.
          </p>
        </div>
        <button className="btn-primary" onClick={() => setAdding(true)}>＋ Thêm thành viên</button>
      </div>
      {error && <p className="mb-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">{error}</p>}
      <ul className="card divide-y divide-line">
        {profiles.map((p) => (
          <li key={p.id} className="flex items-center gap-3 px-4 py-3">
            <Avatar profile={p} size={32} />
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-medium">{p.full_name || p.email} {p.id === meId && <span className="text-ink-faint">(bạn)</span>}</div>
              <div className="truncate text-xs text-ink-faint">{p.email}</div>
            </div>
            <select className="input w-36 py-1" value={p.role} onChange={(e) => changeRole(p.id, e.target.value as Role)}>
              {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
            </select>
            {p.id !== meId && (
              confirmId === p.id ? (
                <span className="flex gap-1">
                  <button className="btn bg-red-700 text-white hover:bg-red-800" onClick={() => removeUser(p.id)}>Xoá</button>
                  <button className="btn-ghost" onClick={() => setConfirmId(null)}>Huỷ</button>
                </span>
              ) : (
                <button className="btn-danger px-2" aria-label="Xoá tài khoản" onClick={() => setConfirmId(p.id)}>✕</button>
              )
            )}
          </li>
        ))}
      </ul>
      <AddUser open={adding} onClose={() => setAdding(false)} onDone={() => { setAdding(false); router.refresh(); }} />
    </div>
  );
}

function AddUser({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const [form, setForm] = useState({ full_name: "", email: "", password: "", role: "member" as Role });
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const res = await fetch("/api/users", { method: "POST", body: JSON.stringify(form) });
    const j = await res.json();
    setSaving(false);
    if (!res.ok) return setError(j.error);
    setForm({ full_name: "", email: "", password: "", role: "member" });
    onDone();
  }

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm({ ...form, [k]: e.target.value });

  return (
    <Modal open={open} onClose={onClose} title="Thêm thành viên">
      <form onSubmit={submit} className="space-y-3">
        <div><label className="label">Họ tên</label><input className="input" value={form.full_name} onChange={set("full_name")} required /></div>
        <div><label className="label">Email</label><input type="email" className="input" value={form.email} onChange={set("email")} required /></div>
        <div>
          <label className="label">Mật khẩu tạm (≥ 8 ký tự)</label>
          <input className="input" value={form.password} onChange={set("password")} minLength={8} required />
          <p className="mt-1 text-xs text-ink-faint">Gửi cho nhân viên, họ tự đổi trong mục Tài khoản.</p>
        </div>
        <div>
          <label className="label">Vai trò</label>
          <select className="input" value={form.role} onChange={set("role")}>
            {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
          </select>
        </div>
        {error && <p className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2 pt-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Huỷ</button>
          <button className="btn-primary" disabled={saving}>{saving ? "Đang tạo…" : "Tạo tài khoản"}</button>
        </div>
      </form>
    </Modal>
  );
}
