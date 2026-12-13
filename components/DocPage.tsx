"use client";

import { useEffect, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { createClient } from "@/lib/supabase/client";
import type { PageCtx } from "./PageView";

export default function DocPage({ page, permission }: PageCtx) {
  const canEdit = permission === "edit";
  const [content, setContent] = useState(page.content);
  const [saved, setSaved] = useState(page.content);
  const [editing, setEditing] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const dirty = content !== saved;

  async function save() {
    setStatus("Đang lưu…");
    const { error } = await createClient().from("pages").update({ content }).eq("id", page.id);
    if (error) return setStatus("Lỗi: " + error.message);
    setSaved(content);
    setStatus("Đã lưu");
    setTimeout(() => setStatus(null), 1500);
  }

  // Ctrl/Cmd + S để lưu; cảnh báo khi rời trang chưa lưu
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "s" && editing) {
        e.preventDefault();
        save();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault(); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  });

  return (
    <div className="mx-auto max-w-3xl">
      {canEdit && (
        <div className="mb-3 flex items-center justify-end gap-2">
          {status && <span className="text-xs text-ink-faint">{status}</span>}
          {editing ? (
            <>
              <button className="btn-ghost" onClick={() => setEditing(false)}>Xem trước</button>
              <button className="btn-primary" onClick={save} disabled={!dirty}>Lưu</button>
            </>
          ) : (
            <button className="btn-ghost border border-line bg-white" onClick={() => setEditing(true)}>✏️ Sửa</button>
          )}
        </div>
      )}

      {editing ? (
        <textarea
          className="input min-h-[60vh] font-mono text-[13px] leading-6"
          value={content}
          onChange={(e) => setContent(e.target.value)}
          placeholder={"# Tiêu đề\n\nViết nội dung bằng Markdown…\n\n- [ ] việc cần làm\n- [x] việc đã xong"}
          autoFocus
        />
      ) : (
        <article className="card prose-doc min-h-[40vh] px-10 py-8">
          {content.trim() ? (
            <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
          ) : (
            <p className="text-ink-faint">{canEdit ? "Trang trống. Bấm “Sửa” để viết nội dung." : "Trang này chưa có nội dung."}</p>
          )}
        </article>
      )}
    </div>
  );
}
