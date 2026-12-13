import { createClient } from "@/lib/supabase/server";
import PageView from "@/components/PageView";
import type { Page, PageMember, Permission, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function PageRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  const [{ data: page }, { data: members }, { data: profiles }, { data: me }, { data: perm }, { data: taskPages }] =
    await Promise.all([
      supabase.from("pages").select("*").eq("id", id).maybeSingle(),
      supabase.from("page_members").select("page_id,user_id,permission").eq("page_id", id),
      supabase.from("profiles").select("id,email,full_name,role").order("full_name"),
      supabase.from("profiles").select("id,email,full_name,role").eq("id", user!.id).single(),
      supabase.rpc("page_permission", { p_page: id }),
      supabase.from("pages").select("id,title,icon").eq("type", "tasks").order("created_at"),
    ]);

  // RLS trả về null khi không có quyền — không lộ cả việc trang có tồn tại hay không.
  if (!page) {
    return (
      <div className="mx-auto max-w-xl px-8 py-24 text-center">
        <div className="mb-3 text-4xl">🔒</div>
        <h1 className="text-lg font-semibold">Bạn không có quyền xem trang này</h1>
        <p className="mt-2 text-sm text-ink-soft">Nhờ người quản lý trang chia sẻ cho bạn nếu cần.</p>
      </div>
    );
  }

  return (
    <PageView
      key={page.id}
      page={page as Page}
      members={(members ?? []) as PageMember[]}
      profiles={(profiles ?? []) as Profile[]}
      me={me as Profile}
      permission={(perm ?? "view") as Permission}
      taskPages={(taskPages ?? []) as Pick<Page, "id" | "title" | "icon">[]}
    />
  );
}
