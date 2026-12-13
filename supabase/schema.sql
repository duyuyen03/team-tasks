-- =====================================================================
--  Team Tasks — schema + phân quyền (Row Level Security) cho Supabase
--  Chạy toàn bộ file này một lần trong Supabase > SQL Editor.
-- =====================================================================
--
--  Vai trò toàn hệ thống (profiles.role):
--    admin   : thấy và sửa mọi thứ, quản lý người dùng
--    manager : được tạo trang mới
--    member  : chỉ thấy những trang được chia sẻ
--
--  Quyền trên từng trang (page_members.permission):
--    edit : "Quản lý trang" — sửa trang, thấy MỌI task, giao task cho người khác
--    view : "Thành viên"    — chỉ thấy task giao cho mình / do mình tạo
--           (trừ khi trang bật task_visibility = 'all')
--
--  Người tạo trang tự động có quyền edit.
--  Mọi giới hạn trên đều được database chặn, giao diện chỉ hiển thị theo.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------
-- Bảng
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  email       text not null,
  full_name   text not null default '',
  role        text not null default 'member' check (role in ('admin','manager','member')),
  created_at  timestamptz not null default now()
);

create table if not exists public.pages (
  id               uuid primary key default gen_random_uuid(),
  title            text not null default 'Trang mới',
  icon             text not null default '📄',
  type             text not null check (type in ('tasks','doc','report')),
  content          text not null default '',              -- dùng cho trang tài liệu (markdown)
  config           jsonb not null default '{}'::jsonb,    -- trang báo cáo: {"source_page_ids": [...]}
  task_visibility  text not null default 'own' check (task_visibility in ('own','all')),
  created_by       uuid not null default auth.uid() references public.profiles(id),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table if not exists public.page_members (
  page_id     uuid not null references public.pages(id) on delete cascade,
  user_id     uuid not null references public.profiles(id) on delete cascade,
  permission  text not null default 'view' check (permission in ('view','edit')),
  added_at    timestamptz not null default now(),
  primary key (page_id, user_id)
);

create table if not exists public.tasks (
  id           uuid primary key default gen_random_uuid(),
  page_id      uuid not null references public.pages(id) on delete cascade,
  title        text not null,
  description  text not null default '',
  status       text not null default 'todo' check (status in ('todo','in_progress','review','done')),
  priority     text not null default 'medium' check (priority in ('low','medium','high','urgent')),
  assignee_id  uuid references public.profiles(id) on delete set null,
  due_date     date,
  position     double precision not null default extract(epoch from now()),
  created_by   uuid not null default auth.uid() references public.profiles(id),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index if not exists tasks_page_idx      on public.tasks(page_id);
create index if not exists tasks_assignee_idx  on public.tasks(assignee_id);
create index if not exists page_members_user_idx on public.page_members(user_id);

-- ---------------------------------------------------------------------
-- Hàm kiểm tra quyền (security definer để tránh đệ quy RLS)
-- ---------------------------------------------------------------------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false)
$$;

-- Quyền của một user bất kỳ trên một trang: 'edit' | 'view' | null
create or replace function public.page_permission_of(p_page uuid, p_user uuid) returns text
language sql stable security definer set search_path = public as $$
  select case
    when exists (select 1 from public.profiles where id = p_user and role = 'admin') then 'edit'
    when exists (select 1 from public.pages where id = p_page and created_by = p_user) then 'edit'
    else (select permission from public.page_members where page_id = p_page and user_id = p_user)
  end
$$;

create or replace function public.page_permission(p_page uuid) returns text
language sql stable security definer set search_path = public as $$
  select public.page_permission_of(p_page, auth.uid())
$$;

create or replace function public.can_view_page(p_page uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.page_permission(p_page) is not null
$$;

create or replace function public.can_edit_page(p_page uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.page_permission(p_page) = 'edit'
$$;

-- Có được thấy TẤT CẢ task trong trang không
create or replace function public.can_see_all_tasks(p_page uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.page_permission(p_page) = 'edit'
      or (public.page_permission(p_page) = 'view'
          and exists (select 1 from public.pages where id = p_page and task_visibility = 'all'))
$$;

-- ---------------------------------------------------------------------
-- Trigger
-- ---------------------------------------------------------------------

-- Tạo profile khi có user mới. User đầu tiên thành admin.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name, role)
  values (
    new.id,
    coalesce(new.email, ''),
    coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email,''), '@', 1)),
    case when exists (select 1 from public.profiles) then 'member' else 'admin' end
  );
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Chỉ admin được đổi vai trò / email trong profiles
create or replace function public.guard_profile_update() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- auth.uid() null = chạy từ SQL Editor hoặc server (service role): cho phép
  if auth.uid() is not null and not public.is_admin() then
    if new.role is distinct from old.role or new.email is distinct from old.email then
      raise exception 'Chỉ admin mới được đổi vai trò';
    end if;
  end if;
  -- không cho admin tự hạ quyền của chính mình nếu là admin cuối cùng
  if old.role = 'admin' and new.role <> 'admin'
     and (select count(*) from public.profiles where role = 'admin') <= 1 then
    raise exception 'Phải còn ít nhất một admin';
  end if;
  return new;
end $$;

drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_update();

-- Người tạo trang tự động là thành viên quyền edit
create or replace function public.add_page_creator() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.page_members (page_id, user_id, permission)
  values (new.id, new.created_by, 'edit')
  on conflict (page_id, user_id) do update set permission = 'edit';
  return new;
end $$;

drop trigger if exists pages_add_creator on public.pages;
create trigger pages_add_creator after insert on public.pages
  for each row execute function public.add_page_creator();

create or replace function public.touch_updated_at() returns trigger
language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists pages_touch on public.pages;
create trigger pages_touch before update on public.pages
  for each row execute function public.touch_updated_at();

-- Không cho đổi người tạo / loại trang sau khi tạo
create or replace function public.guard_page_update() returns trigger
language plpgsql as $$
begin
  if new.created_by is distinct from old.created_by or new.type is distinct from old.type then
    raise exception 'Không thể đổi người tạo hoặc loại trang';
  end if;
  return new;
end $$;

drop trigger if exists pages_guard on public.pages;
create trigger pages_guard before update on public.pages
  for each row execute function public.guard_page_update();

-- Kiểm soát task:
--  * trang phải là loại 'tasks'
--  * người được giao phải có quyền xem trang
--  * thành viên (view) chỉ được tạo task cho chính mình,
--    và khi sửa chỉ được đổi status / description / position
create or replace function public.guard_task() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  editor boolean := public.can_edit_page(new.page_id);
begin
  if (select type from public.pages where id = new.page_id) <> 'tasks' then
    raise exception 'Trang này không phải trang task';
  end if;

  if new.assignee_id is not null
     and public.page_permission_of(new.page_id, new.assignee_id) is null then
    raise exception 'Người được giao chưa có quyền xem trang này';
  end if;

  if tg_op = 'INSERT' then
    new.created_by := auth.uid();
    if not editor and new.assignee_id is distinct from auth.uid() then
      raise exception 'Bạn chỉ được tạo task cho chính mình';
    end if;
  else
    new.created_by := old.created_by;
    new.updated_at := now();
    if new.page_id is distinct from old.page_id then
      raise exception 'Không thể chuyển task sang trang khác';
    end if;
    if not editor and (
         new.title       is distinct from old.title
      or new.priority    is distinct from old.priority
      or new.assignee_id is distinct from old.assignee_id
      or new.due_date    is distinct from old.due_date) then
      raise exception 'Bạn chỉ được cập nhật trạng thái và mô tả';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists tasks_guard on public.tasks;
create trigger tasks_guard before insert or update on public.tasks
  for each row execute function public.guard_task();

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.profiles     enable row level security;
alter table public.pages        enable row level security;
alter table public.page_members enable row level security;
alter table public.tasks        enable row level security;

-- PROFILES: mọi người đăng nhập đều xem được danh bạ team (để chọn người giao việc)
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);

drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (id = auth.uid() or public.is_admin())
  with check (id = auth.uid() or public.is_admin());

-- PAGES
drop policy if exists pages_select on public.pages;
create policy pages_select on public.pages for select to authenticated
  using (public.can_view_page(id));

drop policy if exists pages_insert on public.pages;
create policy pages_insert on public.pages for insert to authenticated
  with check (created_by = auth.uid() and public.my_role() in ('admin','manager'));

drop policy if exists pages_update on public.pages;
create policy pages_update on public.pages for update to authenticated
  using (public.can_edit_page(id)) with check (public.can_edit_page(id));

drop policy if exists pages_delete on public.pages;
create policy pages_delete on public.pages for delete to authenticated
  using (public.is_admin() or created_by = auth.uid());

-- PAGE_MEMBERS: ai thấy trang thì thấy danh sách thành viên; chỉ người quản lý trang được sửa
drop policy if exists pm_select on public.page_members;
create policy pm_select on public.page_members for select to authenticated
  using (public.can_view_page(page_id));

drop policy if exists pm_insert on public.page_members;
create policy pm_insert on public.page_members for insert to authenticated
  with check (public.can_edit_page(page_id));

drop policy if exists pm_update on public.page_members;
create policy pm_update on public.page_members for update to authenticated
  using (public.can_edit_page(page_id)) with check (public.can_edit_page(page_id));

drop policy if exists pm_delete on public.page_members;
create policy pm_delete on public.page_members for delete to authenticated
  using (public.can_edit_page(page_id)
         and user_id <> (select created_by from public.pages where id = page_id));

-- TASKS: điểm mấu chốt — thành viên chỉ thấy task của chính mình
drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated
  using (
    public.can_see_all_tasks(page_id)
    or (public.can_view_page(page_id) and (assignee_id = auth.uid() or created_by = auth.uid()))
  );

drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.can_view_page(page_id));

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (
    public.can_edit_page(page_id)
    or (public.can_view_page(page_id) and (assignee_id = auth.uid() or created_by = auth.uid()))
  )
  with check (public.can_view_page(page_id));

drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.can_edit_page(page_id));

-- ---------------------------------------------------------------------
-- Quyền truy cập bảng cho role "authenticated" (anon không có quyền gì)
-- ---------------------------------------------------------------------
revoke all on public.profiles, public.pages, public.page_members, public.tasks from anon;
grant select, update                 on public.profiles     to authenticated;
grant select, insert, update, delete on public.pages        to authenticated;
grant select, insert, update, delete on public.page_members to authenticated;
grant select, insert, update, delete on public.tasks        to authenticated;

-- Realtime (tuỳ chọn): cập nhật bảng task trực tiếp giữa các máy
do $$ begin
  alter publication supabase_realtime add table public.tasks;
exception when others then null; end $$;

-- ---------------------------------------------------------------------
-- Cột tuỳ chỉnh (bảng kiểu Notion) — giống supabase/migrations/002_table_columns.sql
-- ---------------------------------------------------------------------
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
