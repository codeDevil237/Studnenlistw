-- Soll-Schichtplan: einmalig im Supabase SQL Editor ausführen (nach admin.sql).
create table if not exists plan_windows (
  weekday int primary key check (weekday between 0 and 6), -- 0=Montag ... 6=Sonntag
  start_time time not null,
  end_time time not null,
  min_persons int not null default 1 check (min_persons between 1 and 20)
);
alter table plan_windows enable row level security;
revoke all on plan_windows from anon, authenticated;

create or replace function admin_list_plan(p_admin text) returns setof plan_windows
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not admin_check(p_admin) then raise exception 'falscher Master-Code'; end if;
  return query select * from plan_windows order by weekday;
end $$;

create or replace function admin_set_plan(p_admin text, p_weekday int, p_start time, p_end time, p_min int)
returns void language plpgsql security definer set search_path = public, extensions as $$
begin
  if not admin_check(p_admin) then raise exception 'falscher Master-Code'; end if;
  insert into plan_windows (weekday,start_time,end_time,min_persons)
  values (p_weekday,p_start,p_end,p_min)
  on conflict (weekday) do update set start_time=excluded.start_time,
    end_time=excluded.end_time, min_persons=excluded.min_persons;
end $$;

create or replace function admin_delete_plan(p_admin text, p_weekday int) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not admin_check(p_admin) then raise exception 'falscher Master-Code'; end if;
  delete from plan_windows where weekday=p_weekday;
end $$;

grant execute on function admin_list_plan(text) to anon;
grant execute on function admin_set_plan(text,int,time,time,int) to anon;
grant execute on function admin_delete_plan(text,int) to anon;
