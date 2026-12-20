-- Personen-Register: einmalig im Supabase SQL Editor ausführen.
-- person_colors ist zugleich das Register: Name + Farbe bleiben
-- erhalten, auch wenn alle Einträge einer Person gelöscht werden.
-- Nur delete_person entfernt einen Namen aktiv aus dem Register.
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

create or replace function delete_person(p_code text, p_name text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  perform check_code(p_code);
  delete from person_colors
  where lower(regexp_replace(trim(name), '\s+', ' ', 'g'))
      = lower(regexp_replace(trim(p_name), '\s+', ' ', 'g'));
end $$;

grant execute on function list_colors(text) to anon;
grant execute on function set_color(text,text,text) to anon;
grant execute on function delete_person(text,text) to anon;
