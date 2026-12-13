import { NextResponse } from "next/server";
import { createClient, createServiceClient } from "@/lib/supabase/server";

async function requireAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from("profiles").select("role").eq("id", user.id).single();
  return data?.role === "admin" ? user : null;
}

// Admin tạo tài khoản cho nhân viên (email + mật khẩu tạm)
export async function POST(req: Request) {
  if (!(await requireAdmin())) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
  const { email, password, full_name, role } = await req.json();
  if (!email || !password || String(password).length < 8)
    return NextResponse.json({ error: "Cần email và mật khẩu tối thiểu 8 ký tự" }, { status: 400 });
  if (!["admin", "manager", "member"].includes(role))
    return NextResponse.json({ error: "Vai trò không hợp lệ" }, { status: 400 });

  const admin = createServiceClient();
  const { data, error } = await admin.auth.admin.createUser({
    email, password, email_confirm: true, user_metadata: { full_name },
  });
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });

  await admin.from("profiles").update({ role, full_name: full_name || email.split("@")[0] }).eq("id", data.user.id);
  return NextResponse.json({ id: data.user.id });
}

// Admin xoá tài khoản
export async function DELETE(req: Request) {
  const me = await requireAdmin();
  if (!me) return NextResponse.json({ error: "Không có quyền" }, { status: 403 });
  const { id } = await req.json();
  if (id === me.id) return NextResponse.json({ error: "Không thể tự xoá chính mình" }, { status: 400 });
  const { error } = await createServiceClient().auth.admin.deleteUser(id);
  if (error) return NextResponse.json({ error: error.message }, { status: 400 });
  return NextResponse.json({ ok: true });
}
