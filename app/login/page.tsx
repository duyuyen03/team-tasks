"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) {
      setLoading(false);
      setError("Thiếu NEXT_PUBLIC_SUPABASE_URL hoặc NEXT_PUBLIC_SUPABASE_ANON_KEY trong .env.local (nhớ khởi động lại npm run dev).");
      return;
    }
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      setLoading(false);
      if (error) {
        const msg = error.message || "";
        if (/invalid login credentials/i.test(msg)) setError("Sai email hoặc mật khẩu.");
        else if (/email not confirmed/i.test(msg)) setError("Email chưa được xác nhận. Trong Supabase, tạo lại user và tick “Auto Confirm User”.");
        else if (/invalid api key|no api key/i.test(msg)) setError("Khoá Supabase không đúng. Kiểm tra NEXT_PUBLIC_SUPABASE_ANON_KEY trong .env.local.");
        else setError(`Lỗi từ Supabase: ${msg}`);
        return;
      }
    } catch (err) {
      setLoading(false);
      setError(`Không kết nối được Supabase (${String(err)}). Kiểm tra NEXT_PUBLIC_SUPABASE_URL trong .env.local.`);
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="flex min-h-full items-center justify-center p-6">
      <form onSubmit={onSubmit} className="card w-full max-w-sm p-8 shadow-sm">
        <div className="mb-6">
          <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-lg bg-accent text-lg text-white">✓</div>
          <h1 className="text-xl font-semibold">Đăng nhập Team Tasks</h1>
          <p className="mt-1 text-sm text-ink-soft">Tài khoản do admin của team cấp.</p>
        </div>
        <label className="label" htmlFor="email">Email</label>
        <input id="email" type="email" required className="input mb-4" value={email}
          onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
        <label className="label" htmlFor="password">Mật khẩu</label>
        <input id="password" type="password" required className="input mb-5" value={password}
          onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        {error && <p className="mb-4 text-sm text-red-700">{error}</p>}
        <button className="btn-primary w-full justify-center py-2" disabled={loading}>
          {loading ? "Đang đăng nhập…" : "Đăng nhập"}
        </button>
      </form>
    </main>
  );
}
