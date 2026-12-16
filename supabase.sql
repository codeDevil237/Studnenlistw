-- Stundenliste: einmalig im Supabase SQL Editor ausführen.
-- WICHTIG: Vor dem Ausführen unten DEIN-GRUPPEN-CODE durch euren eigenen Code ersetzen.
create extension if not exists pgcrypto;

create table if not exists app_config (id int primary key check (id=1), code_hash text not null);
insert into app_config (id, code_hash)
values (1, crypt('DEIN-GRUPPEN-CODE', gen_salt('bf')))
on conflict (id) do update set code_hash = excluded.code_hash;

create table if not exists entries (
  id uuid primary key,
  name text not null check (char_length(name) between 1 and 40),
  work_date date not null,
  start_time time not null,
  end_time time not null,
  note text not null default '' check (char_length(note) <= 80),
  is_demo boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists entries_date_idx on entries(work_date);

alter table app_config enable row level security;
alter table entries enable row level security;
-- Keine Policies: direkter Zugriff ist gesperrt, nur die Funktionen unten (mit Gruppen-Code) dürfen ran.

create or replace function check_code(p_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not exists (select 1 from app_config where id=1 and code_hash = crypt(p_code, code_hash)) then
    raise exception 'falscher Gruppen-Code';
  end if;
end $$;

create or replace function list_entries(p_code text, p_from date, p_to date)
returns setof entries language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  return query select * from entries where work_date >= p_from and work_date < p_to order by work_date, start_time;
end $$;

create or replace function upsert_entry(p_code text, p_id uuid, p_name text, p_date date,
  p_start time, p_end time, p_note text, p_demo boolean)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  insert into entries (id,name,work_date,start_time,end_time,note,is_demo)
  values (p_id,trim(p_name),p_date,p_start,p_end,coalesce(p_note,''),coalesce(p_demo,false))
  on conflict (id) do update set name=excluded.name, work_date=excluded.work_date,
    start_time=excluded.start_time, end_time=excluded.end_time, note=excluded.note,
    is_demo=excluded.is_demo, updated_at=now();
end $$;

create or replace function delete_entry(p_code text, p_id uuid)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin perform check_code(p_code); delete from entries where id=p_id; end $$;

create or replace function delete_demo(p_code text)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin perform check_code(p_code); delete from entries where is_demo; end $$;

revoke all on app_config, entries from anon, authenticated;
grant execute on function list_entries(text,date,date) to anon;
grant execute on function upsert_entry(text,uuid,text,date,time,time,text,boolean) to anon;
grant execute on function delete_entry(text,uuid) to anon;
grant execute on function delete_demo(text) to anon;
