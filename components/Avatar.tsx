import type { Profile } from "@/lib/types";

const COLORS = ["bg-emerald-700", "bg-sky-700", "bg-amber-700", "bg-rose-700", "bg-violet-700", "bg-teal-700", "bg-orange-700"];

export default function Avatar({ profile, size = 22 }: { profile?: Profile | null; size?: number }) {
  if (!profile) {
    return (
      <span className="inline-flex shrink-0 items-center justify-center rounded-full border border-dashed border-ink-faint text-[10px] text-ink-faint"
        style={{ width: size, height: size }} title="Chưa giao">?</span>
    );
  }
  const name = profile.full_name || profile.email;
  const initials = name.split(/\s+/).filter(Boolean).slice(-2).map((w) => w[0]).join("").toUpperCase();
  let h = 0;
  for (const c of profile.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${COLORS[h % COLORS.length]}`}
      style={{ width: size, height: size, fontSize: size * 0.42 }}
      title={name}
    >
      {initials}
    </span>
  );
}
