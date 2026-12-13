-- =====================================================================
--  Bản cập nhật 002: Bảng kiểu Notion với cột tuỳ chỉnh
--  Chạy file này MỘT LẦN trong Supabase > SQL Editor (an toàn khi chạy lại).
-- =====================================================================

-- Danh sách cột tuỳ chỉnh của mỗi trang: [{id, name, type, options}]
alter table public.pages add column if not exists columns jsonb not null default '[]'::jsonb;

-- Giá trị các cột tuỳ chỉnh của từng task: {"<id cột>": giá trị}
alter table public.tasks add column if not exists props jsonb not null default '{}'::jsonb;

-- Ghi một ô mà không đè các ô khác (tránh mất dữ liệu khi 2 người sửa cùng lúc).
-- security invoker: vẫn áp dụng đầy đủ RLS + trigger kiểm tra quyền của bảng tasks.
create or replace function public.set_task_prop(p_task uuid, p_key text, p_value jsonb)
returns void language sql security invoker set search_path = public as $$
  update public.tasks
     set props = case when p_value is null or p_value = 'null'::jsonb
                      then props - p_key
                      else props || jsonb_build_object(p_key, p_value) end
   where id = p_task
$$;


revoke execute on function public.set_task_prop(uuid, text, jsonb) from public, anon;
grant execute on function public.set_task_prop(uuid, text, jsonb) to authenticated;
