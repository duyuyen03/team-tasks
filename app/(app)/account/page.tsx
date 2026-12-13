"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function AccountPage() {
  const router = useRouter();
  const supabase = createClient();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [pw, setPw] = useState("");
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setEmail(user.email ?? "");
      const { data } = await supabase.from("profiles").select("full_name").eq("id", user.id).single();
      setName(data?.full_name ?? "");
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function saveName(e: React.FormEvent) {
    e.preventDefault();
    const { data: { user } } = await supabase.auth.getUser();
    const { error } = await supabase.from("profiles").update({ full_name: name }).eq("id", user!.id);
    setMsg(error ? error.message : "Đã lưu tên.");
    router.refresh();
  }

  async function savePw(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pw });
    setMsg(error ? error.message : "Đã đổi mật khẩu.");
    setPw("");
  }

  return (
    <div className="mx-auto max-w-md px-8 py-10">
      <h1 className="mb-6 text-2xl font-semibold">Tài khoản</h1>
      <form onSubmit={saveName} className="card mb-4 space-y-3 p-5">
        <div><label className="label">Email</label><input className="input" value={email} disabled /></div>
        <div><label className="label">Họ tên</label><input className="input" value={name} onChange={(e) => setName(e.target.value)} /></div>
        <button className="btn-primary">Lưu</button>
      </form>
      <form onSubmit={savePw} className="card space-y-3 p-5">
        <div><label className="label">Mật khẩu mới (≥ 8 ký tự)</label>
          <input type="password" className="input" value={pw} minLength={8} onChange={(e) => setPw(e.target.value)} required /></div>
        <button className="btn-primary">Đổi mật khẩu</button>
      </form>
      {msg && <p className="mt-4 text-sm text-ink-soft">{msg}</p>}
    </div>
  );
}
