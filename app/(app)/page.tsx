import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { PRIORITIES, STATUSES, formatDate, isOverdue, todayStr, type Task } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function MyTasks() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const [{ data: tasks }, { data: pages }, { data: me }] = await Promise.all([
    supabase.from("tasks").select("*").eq("assignee_id", user!.id).neq("status", "done").order("due_date", { nullsFirst: false }),
    supabase.from("pages").select("id,title,icon"),
    supabase.from("profiles").select("full_name").eq("id", user!.id).single(),
  ]);
  const list = (tasks ?? []) as Task[];
  const pageName = new Map((pages ?? []).map((p) => [p.id, `${p.icon} ${p.title}`]));
  const today = todayStr();

  const groups = [
    { label: "Trễ hạn", items: list.filter(isOverdue), cls: "text-red-800" },
    { label: "Hôm nay", items: list.filter((t) => t.due_date === today), cls: "" },
    { label: "Sắp tới", items: list.filter((t) => t.due_date && t.due_date > today), cls: "" },
    { label: "Không có hạn", items: list.filter((t) => !t.due_date), cls: "text-ink-soft" },
  ];

  return (
    <div className="mx-auto max-w-4xl px-8 py-10">
      <h1 className="text-2xl font-semibold">Chào {me?.full_name || "bạn"} 👋</h1>
      <p className="mt-1 text-sm text-ink-soft">
        {list.length ? `Bạn có ${list.length} task chưa xong trên các trang.` : "Bạn không còn task nào đang mở. 🎉"}
      </p>

      <div className="mt-8 space-y-8">
        {groups.filter((g) => g.items.length).map((g) => (
          <section key={g.label}>
            <h2 className={`mb-2 text-sm font-semibold ${g.cls}`}>{g.label} · {g.items.length}</h2>
            <ul className="card divide-y divide-line">
              {g.items.map((t) => {
                const s = STATUSES.find((x) => x.key === t.status)!;
                const pr = PRIORITIES.find((x) => x.key === t.priority)!;
                return (
                  <li key={t.id}>
                    <Link href={`/p/${t.page_id}`} className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-stone-50">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${s.dot}`} title={s.label} />
                      <span className="flex-1 font-medium">{t.title}</span>
                      <span className={`chip ${pr.cls}`}>{pr.label}</span>
                      <span className="hidden w-40 truncate text-xs text-ink-faint md:block">{pageName.get(t.page_id)}</span>
                      <span className="w-20 text-right text-xs text-ink-soft">{formatDate(t.due_date)}</span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
