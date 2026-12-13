"use client";

import { useEffect, useRef, useState } from "react";
import { displayName, optionColor, type Column, type Profile } from "@/lib/types";
import Avatar from "./Avatar";

/**
 * Một ô giá trị cho cột tuỳ chỉnh. Tự giữ bản nháp khi đang gõ và chỉ lưu khi
 * rời ô / nhấn Enter, để không ghi database sau mỗi phím.
 */
export default function PropEditor({
  col, value, people, disabled, onSave, compact,
}: {
  col: Column;
  value: unknown;
  people: Profile[];
  disabled?: boolean;
  onSave: (v: unknown) => void;
  compact?: boolean; // dùng trong ô của bảng
}) {
  const base = compact
    ? "w-full bg-transparent px-2 py-1.5 text-sm outline-none focus:bg-white focus:ring-2 focus:ring-accent/20 rounded disabled:cursor-default"
    : "input";

  switch (col.type) {
    case "checkbox":
      return (
        <div className={compact ? "flex h-full items-center justify-center" : ""}>
          <input type="checkbox" className="h-4 w-4 accent-[#2f5d50]" checked={value === true}
            disabled={disabled} onChange={(e) => onSave(e.target.checked)} aria-label={col.name} />
        </div>
      );

    case "select": {
      const v = typeof value === "string" ? value : "";
      return (
        <div className={`relative ${compact ? "px-2 py-1.5" : "input py-1.5"} min-h-[32px]`}>
          {v ? <span className={`chip ${optionColor(col, v)}`}>{v}</span> : <span className="text-sm text-ink-faint">{compact ? "" : "Chọn…"}</span>}
          <select className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" value={v} disabled={disabled}
            onChange={(e) => onSave(e.target.value || null)} aria-label={col.name}>
            <option value="">—</option>
            {(col.options ?? []).map((o) => <option key={o} value={o}>{o}</option>)}
          </select>
        </div>
      );
    }

    case "multi":
      return <MultiSelect col={col} value={Array.isArray(value) ? (value as string[]) : []} disabled={disabled} onSave={onSave} compact={compact} />;

    case "person": {
      const v = typeof value === "string" ? value : "";
      const p = people.find((x) => x.id === v);
      return (
        <div className={`relative ${compact ? "px-2 py-1.5" : "input py-1.5"} min-h-[32px]`}>
          {p ? <span className="flex items-center gap-1.5 text-sm"><Avatar profile={p} size={20} />{displayName(p)}</span>
            : <span className="text-sm text-ink-faint">{compact ? "" : "Chọn người…"}</span>}
          <select className="absolute inset-0 cursor-pointer opacity-0 disabled:cursor-default" value={v} disabled={disabled}
            onChange={(e) => onSave(e.target.value || null)} aria-label={col.name}>
            <option value="">—</option>
            {people.map((x) => <option key={x.id} value={x.id}>{displayName(x)}</option>)}
          </select>
        </div>
      );
    }

    case "date":
      return (
        <input type="date" className={base} value={typeof value === "string" ? value : ""} disabled={disabled}
          onChange={(e) => onSave(e.target.value || null)} aria-label={col.name} />
      );

    default:
      return <TextLike col={col} value={value} disabled={disabled} onSave={onSave} className={base} compact={compact} />;
  }
}

function TextLike({
  col, value, disabled, onSave, className, compact,
}: { col: Column; value: unknown; disabled?: boolean; onSave: (v: unknown) => void; className: string; compact?: boolean }) {
  // Số theo kiểu Việt Nam: dấu chấm phân cách hàng nghìn, dấu phẩy là thập phân
  const initial = value == null ? "" : col.type === "number" ? String(value).replace(".", ",") : String(value);
  const [draft, setDraft] = useState(initial);
  const focused = useRef(false);
  const cancelled = useRef(false);

  // Cập nhật khi người khác sửa, trừ lúc mình đang gõ
  useEffect(() => {
    if (!focused.current) setDraft(initial);
  }, [initial]);

  function commit() {
    focused.current = false;
    if (cancelled.current) { cancelled.current = false; setDraft(initial); return; }
    if (draft === initial) return;
    if (col.type === "number") {
      onSave(parseNum(draft));
    } else {
      onSave(draft.trim() === "" ? null : draft);
    }
  }

  const isLink = col.type === "url" && /^https:\/\//.test(initial);
  const [editing, setEditing] = useState(false);
  const isNum = col.type === "number";
  // Số hiển thị có dấu phân cách hàng nghìn khi không sửa: 15.000.000
  const parsed = isNum ? parseNum(draft) : null;
  const shown = isNum && !editing && parsed !== null ? parsed.toLocaleString("vi-VN") : draft;
  return (
    <div className="flex items-center">
      <input
        type="text"
        inputMode={isNum ? "decimal" : undefined}
        className={`${className} ${col.type === "number" && compact ? "text-right tabular-nums" : ""} ${isLink && compact ? "text-accent underline" : ""}`}
        value={shown}
        disabled={disabled}
        placeholder={compact ? "" : col.type === "url" ? "https://…" : ""}
        onFocus={() => { focused.current = true; setEditing(true); }}
        onChange={(e) => setDraft(isNum ? e.target.value.replace(/[^\d.,-]/g, "") : e.target.value)}
        onBlur={() => { setEditing(false); commit(); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") (e.target as HTMLInputElement).blur();
          if (e.key === "Escape") { cancelled.current = true; (e.target as HTMLInputElement).blur(); }
        }}
        aria-label={col.name}
      />
      {isLink && (
        <a href={initial} target="_blank" rel="noopener noreferrer" className="shrink-0 px-1.5 text-xs text-ink-faint hover:text-accent" title="Mở link">↗</a>
      )}
    </div>
  );
}

function parseNum(s: string): number | null {
  if (s.trim() === "") return null;
  const n = Number(s.trim().replace(/\./g, "").replace(/\s/g, "").replace(",", "."));
  return Number.isNaN(n) ? null : n;
}

function MultiSelect({
  col, value, disabled, onSave, compact,
}: { col: Column; value: string[]; disabled?: boolean; onSave: (v: unknown) => void; compact?: boolean }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, [open]);

  const toggle = (o: string) => {
    const next = value.includes(o) ? value.filter((x) => x !== o) : [...value, o];
    onSave(next.length ? next : null);
  };

  return (
    <div ref={ref} className="relative">
      <button type="button" disabled={disabled} onClick={() => setOpen((v) => !v)}
        className={`flex min-h-[32px] w-full flex-wrap items-center gap-1 text-left ${compact ? "px-2 py-1.5" : "input py-1.5"} disabled:cursor-default`}>
        {value.length === 0 && <span className="text-sm text-ink-faint">{compact ? "" : "Chọn…"}</span>}
        {value.map((v) => <span key={v} className={`chip ${optionColor(col, v)}`}>{v}</span>)}
      </button>
      {open && (
        <div className="absolute left-0 top-full z-20 mt-1 min-w-[180px] rounded-md border border-line bg-white p-1 shadow-lg">
          {(col.options ?? []).length === 0 && <div className="px-2 py-1.5 text-xs text-ink-faint">Chưa có lựa chọn. Sửa cột để thêm.</div>}
          {(col.options ?? []).map((o) => (
            <label key={o} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1.5 text-sm hover:bg-stone-50">
              <input type="checkbox" checked={value.includes(o)} onChange={() => toggle(o)} />
              <span className={`chip ${optionColor(col, o)}`}>{o}</span>
            </label>
          ))}
        </div>
      )}
    </div>
  );
}
