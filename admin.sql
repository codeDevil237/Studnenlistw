-- Master-/Admin-Code einrichten: einmalig im Supabase SQL Editor ausführen.
-- WICHTIG: MASTER-CODE unten durch deinen eigenen geheimen Code ersetzen.
-- Er ist getrennt vom Gruppen-Code und nur für dich / ausgewählte Personen.
alter table app_config add column if not exists admin_hash text;
update app_config set admin_hash = crypt('MASTER-CODE', gen_salt('bf')) where id = 1;

create or replace function admin_check(p_admin text) returns boolean
language plpgsql security definer set search_path = public, extensions as $$
begin
  return exists (select 1 from app_config where id=1 and admin_hash is not null
                 and admin_hash = crypt(p_admin, admin_hash));
end $$;

-- Gruppen-Code mit Master-Code ändern, falls er mal in falsche Hände gerät.
create or replace function admin_set_group_code(p_admin text, p_new_code text) returns void
language plpgsql security definer set search_path = public, extensions as $$
begin
  if not admin_check(p_admin) then raise exception 'falscher Master-Code'; end if;
  if char_length(trim(p_new_code)) < 4 then raise exception 'Code zu kurz'; end if;
  update app_config set code_hash = crypt(trim(p_new_code), gen_salt('bf')) where id = 1;
end $$;

grant execute on function admin_check(text) to anon;
grant execute on function admin_set_group_code(text,text) to anon;
