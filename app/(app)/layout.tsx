import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import Sidebar from "@/components/Sidebar";
import type { Page, Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: profile }, { data: pages }] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    // RLS tự lọc: chỉ trả về những trang người này được xem
    supabase.from("pages").select("id,title,icon,type").order("created_at"),
  ]);

  return (
    <div className="flex h-full">
      <Sidebar profile={profile as Profile} pages={(pages ?? []) as Pick<Page, "id" | "title" | "icon" | "type">[]} />
      <main className="min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
