-- Personenfarben für alle Geräte speichern: einmalig im Supabase SQL Editor ausführen.
create table if not exists person_colors (
  name text primary key,
  color text not null check (color ~ '^#[0-9a-fA-F]{6}$')
);
alter table person_colors enable row level security;
revoke all on person_colors from anon, authenticated;

create or replace function list_colors(p_code text) returns setof person_colors
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  return query select * from person_colors;
end $$;

create or replace function set_color(p_code text, p_name text, p_color text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  insert into person_colors (name,color) values (trim(p_name),p_color)
  on conflict (name) do update set color=excluded.color;
end $$;

grant execute on function list_colors(text) to anon;
grant execute on function set_color(text,text,text) to anon;
