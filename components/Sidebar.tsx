"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { PAGE_TYPES, ROLE_LABEL, type Page, type PageType, type Profile } from "@/lib/types";
import Avatar from "./Avatar";
import Modal from "./Modal";

type PageLite = Pick<Page, "id" | "title" | "icon" | "type">;

export default function Sidebar({ profile, pages }: { profile: Profile; pages: PageLite[] }) {
  const pathname = usePathname();
  const router = useRouter();
  const [creating, setCreating] = useState(false);
  const canCreate = profile.role === "admin" || profile.role === "manager";

  async function signOut() {
    await createClient().auth.signOut();
    router.replace("/login");
    router.refresh();
  }

  const navItem = (href: string, label: string, icon: string) => {
    const active = pathname === href;
    return (
      <Link
        href={href}
        className={`flex items-center gap-2 rounded-md px-2 py-1.5 text-sm ${
          active ? "bg-stone-200/70 font-medium text-ink" : "text-ink-soft hover:bg-stone-100"
        }`}
      >
        <span className="w-5 text-center">{icon}</span>
        <span className="truncate">{label}</span>
      </Link>
    );
  };

  const groups = PAGE_TYPES.map((t) => ({ ...t, items: pages.filter((p) => p.type === t.key) }));

  return (
    <aside className="flex w-64 shrink-0 flex-col border-r border-line bg-[#f4f2ee]">
      <div className="flex items-center gap-2 px-4 py-4">
        <Avatar profile={profile} size={28} />
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{profile.full_name || profile.email}</div>
          <div className="text-xs text-ink-faint">{ROLE_LABEL[profile.role]}</div>
        </div>
      </div>

      <nav className="flex-1 space-y-4 overflow-y-auto px-2 pb-4">
        <div className="space-y-0.5">
          {navItem("/", "Việc của tôi", "🏠")}
          {profile.role === "admin" && navItem("/admin", "Thành viên & vai trò", "👥")}
        </div>

        {groups.map((g) => (
          <div key={g.key}>
            <div className="mb-1 px-2 text-[11px] font-semibold uppercase tracking-wide text-ink-faint">{g.label}</div>
            <div className="space-y-0.5">
              {g.items.length === 0 && <div className="px-2 py-1 text-xs text-ink-faint">Chưa có trang</div>}
              {g.items.map((p) => navItem(`/p/${p.id}`, p.title, p.icon))}
            </div>
          </div>
        ))}

        {canCreate && (
          <button onClick={() => setCreating(true)} className="btn-ghost w-full justify-start px-2">
            <span className="w-5 text-center">＋</span> Tạo trang mới
          </button>
        )}
      </nav>

      <div className="space-y-0.5 border-t border-line px-2 py-2">
        {navItem("/account", "Tài khoản", "⚙️")}
        <button onClick={signOut} className="btn-ghost w-full justify-start px-2">
          <span className="w-5 text-center">↩</span> Đăng xuất
        </button>
      </div>

      <NewPageDialog
        open={creating}
        onClose={() => setCreating(false)}
        onCreated={(id) => {
          setCreating(false);
          router.push(`/p/${id}`);
          router.refresh();
        }}
      />
    </aside>
  );
}

function NewPageDialog({ open, onClose, onCreated }: { open: boolean; onClose: () => void; onCreated: (id: string) => void }) {
  const [type, setType] = useState<PageType>("tasks");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    const icon = PAGE_TYPES.find((t) => t.key === type)!.icon;
    const { data, error } = await supabase
      .from("pages")
      .insert({ title: title.trim() || "Trang mới", type, icon, created_by: user!.id })
      .select("id")
      .single();
    setSaving(false);
    if (error) return setError(error.message);
    setTitle("");
    onCreated(data.id);
  }

  return (
    <Modal open={open} onClose={onClose} title="Tạo trang mới">
      <form onSubmit={create}>
        <label className="label">Loại trang</label>
        <div className="mb-4 grid gap-2">
          {PAGE_TYPES.map((t) => (
            <button
              type="button"
              key={t.key}
              onClick={() => setType(t.key)}
              className={`flex items-start gap-3 rounded-md border p-3 text-left ${
                type === t.key ? "border-accent bg-accent-soft" : "border-line hover:bg-stone-50"
              }`}
            >
              <span className="text-lg">{t.icon}</span>
              <span>
                <span className="block text-sm font-medium">{t.label}</span>
                <span className="block text-xs text-ink-soft">{t.hint}</span>
              </span>
            </button>
          ))}
        </div>
        <label className="label" htmlFor="newtitle">Tên trang</label>
        <input id="newtitle" className="input mb-2" placeholder="VD: Sprint tháng 1, Quy trình onboarding…"
          value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
        <p className="mb-4 text-xs text-ink-faint">Trang mới chỉ mình bạn thấy. Bấm “Chia sẻ” trong trang để thêm người.</p>
        {error && <p className="mb-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className="btn-ghost" onClick={onClose}>Huỷ</button>
          <button className="btn-primary" disabled={saving}>{saving ? "Đang tạo…" : "Tạo trang"}</button>
        </div>
      </form>
    </Modal>
  );
}
