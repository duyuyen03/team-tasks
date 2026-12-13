-- Chỉ dùng để kiểm thử trên Postgres thường. KHÔNG chạy file này trên Supabase.
\set ON_ERROR_STOP 0
-- users: admin(1), manager(2), staff A(3), staff B(4), outsider(5)
insert into auth.users(id,email) values
 ('00000000-0000-0000-0000-000000000001','admin@x.vn'),
 ('00000000-0000-0000-0000-000000000002','manager@x.vn'),
 ('00000000-0000-0000-0000-000000000003','an@x.vn'),
 ('00000000-0000-0000-0000-000000000004','binh@x.vn'),
 ('00000000-0000-0000-0000-000000000005','khac@x.vn');
select email, role from public.profiles order by email;
update public.profiles set role='manager' where email='manager@x.vn';  -- chạy như superuser (không có auth.uid)

-- manager tạo trang
set role authenticated;
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
insert into public.pages(id,title,type) values ('10000000-0000-0000-0000-000000000001','Sprint','tasks');
insert into public.page_members(page_id,user_id,permission) values
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000003','view'),
 ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000004','view');
insert into public.tasks(page_id,title,assignee_id) values
 ('10000000-0000-0000-0000-000000000001','Task của An','00000000-0000-0000-0000-000000000003'),
 ('10000000-0000-0000-0000-000000000001','Task của Bình','00000000-0000-0000-0000-000000000004'),
 ('10000000-0000-0000-0000-000000000001','Task chưa giao',null);
\echo '--- TEST: giao cho người ngoài trang (phải LỖI)'
insert into public.tasks(page_id,title,assignee_id) values ('10000000-0000-0000-0000-000000000001','x','00000000-0000-0000-0000-000000000005');
\echo '--- Manager thấy (mong đợi 3):'
select count(*) from public.tasks;

set request.jwt.claim.sub='00000000-0000-0000-0000-000000000003';
\echo '--- An thấy (mong đợi chỉ Task của An):'
select title from public.tasks;
\echo '--- An tạo task cho Bình (phải LỖI)'
insert into public.tasks(page_id,title,assignee_id) values ('10000000-0000-0000-0000-000000000001','hack','00000000-0000-0000-0000-000000000004');
\echo '--- An tạo task cho mình (OK)'
insert into public.tasks(page_id,title,assignee_id) values ('10000000-0000-0000-0000-000000000001','An tự tạo','00000000-0000-0000-0000-000000000003');
\echo '--- An đổi status task mình (OK, 1 dòng)'
update public.tasks set status='done' where title='Task của An' returning title,status;
\echo '--- An đổi người được giao (phải LỖI)'
update public.tasks set assignee_id='00000000-0000-0000-0000-000000000004' where title='Task của An';
\echo '--- An sửa task Bình (0 dòng)'
update public.tasks set status='done' where title='Task của Bình';
\echo '--- An xoá task (0 dòng)'
delete from public.tasks;
\echo '--- An tự cấp quyền edit (phải LỖI / 0 dòng)'
update public.page_members set permission='edit' where user_id='00000000-0000-0000-0000-000000000003';
insert into public.page_members values ('10000000-0000-0000-0000-000000000001','00000000-0000-0000-0000-000000000005','view');
\echo '--- An tự lên admin (phải LỖI)'
update public.profiles set role='admin' where id='00000000-0000-0000-0000-000000000003';
\echo '--- An tạo trang (phải LỖI)'
insert into public.pages(title,type) values ('x','doc');

set request.jwt.claim.sub='00000000-0000-0000-0000-000000000005';
\echo '--- Người ngoài thấy trang/task (mong đợi 0/0):'
select (select count(*) from public.pages) pages, (select count(*) from public.tasks) tasks;

set request.jwt.claim.sub='00000000-0000-0000-0000-000000000001';
\echo '--- Admin thấy (mong đợi 4 task):'
select count(*) from public.tasks;

\echo '--- Manager bật task_visibility=all -> Bình thấy 4'
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000002';
update public.pages set task_visibility='all';
set request.jwt.claim.sub='00000000-0000-0000-0000-000000000004';
select count(*) from public.tasks;
\echo '--- anon thấy (phải LỖI quyền)'
reset role; set role anon; select count(*) from public.tasks;
