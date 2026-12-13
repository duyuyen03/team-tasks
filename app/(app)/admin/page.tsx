import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import AdminUsers from "@/components/AdminUsers";
import type { Profile } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const { data: me } = await supabase.from("profiles").select("role").eq("id", user!.id).single();
  if (me?.role !== "admin") redirect("/");
  const { data: profiles } = await supabase.from("profiles").select("id,email,full_name,role").order("created_at");
  return <AdminUsers profiles={(profiles ?? []) as Profile[]} meId={user!.id} />;
}
