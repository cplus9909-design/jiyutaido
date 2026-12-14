-- =========================================================
-- جيوتايدو — قاعدة بيانات Supabase (المرحلة الثانية)
-- تسجيل أونلاين بموافقة الإدارة + صلاحيات متعددة + رسائل التواصل
-- =========================================================

-- 1) الأدوار
create type app_role as enum ('super_admin','president','secretary','federation_admin','technical','referee_committee','media','club_admin','viewer');

create table profiles (
  id uuid primary key references auth.users on delete cascade,
  full_name text,
  role app_role not null default 'viewer',
  club_id uuid,
  created_at timestamptz default now()
);

create or replace function my_role() returns app_role language sql stable security definer set search_path=public as
$$ select role from profiles where id = auth.uid() $$;
create or replace function is_staff() returns boolean language sql stable security definer set search_path=public as
$$ select coalesce(my_role() in ('super_admin','president','secretary','federation_admin'), false) $$;

-- إنشاء ملف تعريف تلقائياً لكل مستخدم جديد
create or replace function handle_new_user() returns trigger language plpgsql security definer set search_path=public as
$$ begin insert into profiles(id, full_name) values (new.id, new.raw_user_meta_data->>'full_name'); return new; end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function handle_new_user();

-- 2) الأندية
create table clubs (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  governorate text, address text, head_coach text, phone text,
  status text not null default 'قيد التحقق' check (status in ('معتمد','قيد التحقق','موقوف')),
  created_at timestamptz default now()
);
alter table profiles add constraint profiles_club_fk foreign key (club_id) references clubs(id);

-- 3) طلبات التسجيل الأونلاين (لاعب / نادي / مدرب / حكم)
create table applications (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('player','club','coach','referee','renewal')),
  status text not null default 'pending' check (status in ('pending','approved','rejected','needs_docs')),
  full_name text not null, full_name_en text,
  dob date, gender text, governorate text, phone text, email text,
  club_id uuid references clubs(id), club_name text,
  belt_color text, belt_rank text, weight text,
  photo_path text, documents jsonb default '[]',
  notes text, admin_note text,
  submitted_by uuid references auth.users,
  reviewed_by uuid references auth.users, reviewed_at timestamptz,
  created_at timestamptz default now()
);
create index on applications(status, kind);

-- 4) اللاعبون الرسميون (بعد الموافقة)
create sequence member_seq;
create table players (
  id uuid primary key default gen_random_uuid(),
  member_id text unique not null default ('IJF-' || extract(year from now())::int || '-' || lpad(nextval('member_seq')::text, 4, '0')),
  full_name text not null, full_name_en text,
  dob date, gender text, governorate text,
  club_id uuid references clubs(id), coach text,
  belt_color text, belt_rank text, weight text, age_category text,
  national_team boolean default false,
  membership_status text default 'فعّالة', membership_expiry date,
  photo_path text,
  application_id uuid references applications(id),
  created_at timestamptz default now(),
  unique (full_name, dob)               -- منع التسجيل المكرر
);

-- 5) رسائل التواصل
create table contact_messages (
  id bigint generated always as identity primary key,
  name text not null, email text not null, phone text, subject text, message text not null,
  handled boolean default false, created_at timestamptz default now()
);

-- 6) سجل التدقيق
create table audit_logs (
  id bigint generated always as identity primary key,
  actor uuid default auth.uid(), action text, entity text, entity_id text, details jsonb,
  created_at timestamptz default now()
);

-- موافقة على طلب لاعب: تنشئ اللاعب وتسجل العملية
create or replace function approve_player(app_id uuid, expiry date default (now() + interval '1 year')::date)
returns players language plpgsql security definer set search_path=public as $$
declare a applications; p players;
begin
  if not is_staff() then raise exception 'غير مصرح'; end if;
  select * into a from applications where id = app_id and kind = 'player' and status = 'pending' for update;
  if not found then raise exception 'الطلب غير موجود أو تمت معالجته'; end if;
  insert into players(full_name, full_name_en, dob, gender, governorate, club_id, belt_color, belt_rank, weight, photo_path, membership_expiry, application_id)
  values (a.full_name, a.full_name_en, a.dob, a.gender, a.governorate, a.club_id, a.belt_color, a.belt_rank, a.weight, a.photo_path, expiry, a.id)
  returning * into p;
  update applications set status='approved', reviewed_by=auth.uid(), reviewed_at=now() where id = app_id;
  insert into audit_logs(action, entity, entity_id) values ('approve', 'player', p.member_id);
  return p;
end $$;

-- 7) الحماية (Row Level Security)
alter table profiles enable row level security;
alter table clubs enable row level security;
alter table applications enable row level security;
alter table players enable row level security;
alter table contact_messages enable row level security;
alter table audit_logs enable row level security;

create policy "own profile" on profiles for select using (id = auth.uid() or is_staff());
create policy "staff manage profiles" on profiles for all using (my_role() = 'super_admin');

create policy "public clubs" on clubs for select using (status = 'معتمد' or is_staff());
create policy "staff clubs" on clubs for all using (is_staff());

-- أي زائر يقدّم طلباً؛ لا أحد يقرأه إلا الإدارة أو إدارة النادي المعني
create policy "anyone apply" on applications for insert with check (status = 'pending');
create policy "staff read apps" on applications for select using (is_staff() or (my_role()='club_admin' and club_id = (select club_id from profiles where id=auth.uid())));
create policy "staff update apps" on applications for update using (is_staff());

-- اللاعبون: الإدارة تدير الكل، مدير النادي يقرأ لاعبي ناديه فقط
create policy "staff players" on players for all using (is_staff() or my_role()='technical');
create policy "club reads own" on players for select using (my_role()='club_admin' and club_id = (select club_id from profiles where id=auth.uid()));

-- التحقق العام من العضوية: بيانات غير حساسة فقط عبر view
create view public_member_check with (security_invoker = false) as
  select member_id, full_name, belt_color, belt_rank, membership_status, membership_expiry,
         (select name from clubs c where c.id = players.club_id) as club
  from players;
grant select on public_member_check to anon, authenticated;

create policy "anyone contact" on contact_messages for insert with check (true);
create policy "staff contact" on contact_messages for select using (is_staff() or my_role()='media');
create policy "staff contact upd" on contact_messages for update using (is_staff());

create policy "staff audit" on audit_logs for select using (my_role() in ('super_admin','president'));
create policy "write audit" on audit_logs for insert with check (auth.uid() is not null);

-- 8) تخزين الملفات: صور الطلبات والوثائق خاصة
insert into storage.buckets (id, name, public) values ('applications','applications', false) on conflict do nothing;
create policy "upload application files" on storage.objects for insert with check (bucket_id = 'applications');
create policy "staff read application files" on storage.objects for select using (bucket_id = 'applications' and is_staff());

-- بعد إنشاء حسابك من صفحة الدخول، اجعل نفسك المدير العام:
-- update profiles set role = 'super_admin' where id = (select id from auth.users where email = 'YOUR_EMAIL');
