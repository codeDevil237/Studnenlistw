-- Chef-Wochenplan als eigene Einträge (kind='plan') neben den Ist-Stunden.
-- Einmalig im Supabase SQL Editor ausführen.
alter table entries add column if not exists kind text not null default 'ist'
  check (kind in ('ist','plan'));

drop function if exists list_entries(text,date,date);
create or replace function list_entries(p_code text, p_from date, p_to date)
returns table(id uuid, name text, work_date date, start_time time, end_time time,
              note text, is_demo boolean, kind text, created_at timestamptz, updated_at timestamptz)
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  return query select e.id,e.name,e.work_date,e.start_time,e.end_time,e.note,e.is_demo,e.kind,
                      e.created_at,e.updated_at
               from entries e
               where e.work_date >= p_from and e.work_date < p_to
               order by e.work_date, e.start_time;
end $$;

drop function if exists upsert_entry(text,uuid,text,date,time,time,text,boolean);
create or replace function upsert_entry(p_code text, p_id uuid, p_name text, p_date date,
  p_start time, p_end time, p_note text, p_demo boolean, p_kind text default 'ist')
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  insert into entries (id,name,work_date,start_time,end_time,note,is_demo,kind,updated_at)
  values (p_id,trim(p_name),p_date,p_start,p_end,coalesce(p_note,''),coalesce(p_demo,false),
          coalesce(p_kind,'ist'),now())
  on conflict (id) do update set name=excluded.name, work_date=excluded.work_date,
    start_time=excluded.start_time, end_time=excluded.end_time, note=excluded.note,
    is_demo=excluded.is_demo, kind=excluded.kind, updated_at=now();
end $$;

grant execute on function list_entries(text,date,date) to anon;
grant execute on function upsert_entry(text,uuid,text,date,time,time,text,boolean,text) to anon;
