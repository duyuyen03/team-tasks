"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { Page, PageMember, Permission, Profile } from "@/lib/types";
import Avatar from "./Avatar";
import ShareDialog from "./ShareDialog";
import TaskBoard from "./TaskBoard";
import DocPage from "./DocPage";
import ReportPage from "./ReportPage";

export interface PageCtx {
  page: Page;
  members: PageMember[];
  profiles: Profile[];
  me: Profile;
  permission: Permission;
  taskPages: Pick<Page, "id" | "title" | "icon">[];
}

export default function PageView(props: PageCtx) {
  const router = useRouter();
  const { page, members, profiles, permission } = props;
  const canEdit = permission === "edit";
  const [title, setTitle] = useState(page.title);
  const [icon, setIcon] = useState(page.icon);
  const [sharing, setSharing] = useState(false);

  async function saveHeader(next: { title?: string; icon?: string }) {
    if (!canEdit) return;
    await createClient().from("pages").update(next).eq("id", page.id);
    router.refresh();
  }

  const byId = new Map(profiles.map((p) => [p.id, p]));
  const shown = members.slice(0, 5);

  return (
    <div className="mx-auto max-w-[1400px] px-8 py-8">
      <header className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          <input
            aria-label="Biểu tượng trang"
            className="w-12 rounded-md bg-transparent text-center text-3xl outline-none hover:bg-stone-100 disabled:hover:bg-transparent"
            value={icon}
            disabled={!canEdit}
            maxLength={4}
            onChange={(e) => setIcon(e.target.value)}
            onBlur={() => icon !== page.icon && saveHeader({ icon: icon || "📄" })}
          />
          <input
            aria-label="Tên trang"
            className="min-w-0 flex-1 rounded-md bg-transparent px-1 text-2xl font-semibold outline-none hover:bg-stone-100 focus:bg-white disabled:hover:bg-transparent"
            value={title}
            disabled={!canEdit}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title !== page.title && saveHeader({ title: title.trim() })}
            onKeyDown={(e) => e.key === "Enter" && (e.target as HTMLInputElement).blur()}
          />
        </div>
        <div className="flex items-center gap-3">
          <div className="flex -space-x-1.5">
            {shown.map((m) => (
              <span key={m.user_id} className="rounded-full ring-2 ring-paper">
                <Avatar profile={byId.get(m.user_id)} size={26} />
              </span>
            ))}
            {members.length > shown.length && (
              <span className="flex h-[26px] w-[26px] items-center justify-center rounded-full bg-stone-200 text-[10px] ring-2 ring-paper">
                +{members.length - shown.length}
              </span>
            )}
          </div>
          <button className="btn border border-line bg-white hover:bg-stone-50" onClick={() => setSharing(true)}>
            🔐 {canEdit ? "Chia sẻ" : "Thành viên"}
          </button>
        </div>
      </header>

      {page.type === "tasks" && <TaskBoard {...props} />}
      {page.type === "doc" && <DocPage {...props} />}
      {page.type === "report" && <ReportPage {...props} />}

      <ShareDialog open={sharing} onClose={() => setSharing(false)} {...props} />
    </div>
  );
}
