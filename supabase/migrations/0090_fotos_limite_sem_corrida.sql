-- Serializa as inserções de foto por O.S.: duas requisições simultâneas não conseguem ultrapassar o limite do plano.
create or replace function core.os_midias_limite()
returns trigger language plpgsql security definer set search_path = '' as $$
declare lim int;
begin
  if new.tipo <> 'foto' then return new; end if;
  perform pg_advisory_xact_lock(hashtextextended('os_fotos:' || new.os_id::text, 0));
  lim := core.os_limite_fotos(new.os_id);
  if core.os_total_fotos(new.os_id) >= lim then
    raise exception 'LOS81: Limite de % fotos por O.S. atingido. Remova uma foto ou contrate o plano MASTER (20 fotos por O.S.).', lim;
  end if;
  return new;
end $$;
