-- Assistência interna: "Pronta para retirada" passa a poder ser marcada ANTES de finalizar a O.S. (a retirada em si continua exigindo O.S. concluída).
-- Registra no histórico quem marcou e quando; pronto_por / pronto_em continuam automáticos.
create or replace function core.ret_regras() returns trigger language plpgsql security definer set search_path to '' as $f$
declare v_st text; v_tn text; v_emp uuid; v_res text; v_apr timestamptz;
begin
  select status, tipo_negocio, empresa_id into v_st, v_tn, v_emp from public.ordens_servico where id = new.os_id;
  if v_tn is distinct from 'interna' then raise exception 'Retirada é só da assistência técnica interna.' using errcode = 'LOS40'; end if;
  if new.empresa_id is distinct from v_emp then raise exception 'empresa inválida' using errcode = '42501'; end if;
  if v_st = 'cancelada' then raise exception 'A O.S. está cancelada.' using errcode = 'LOS50'; end if;
  if new.retirado_em is not null and v_st is distinct from 'concluida' then raise exception 'A O.S. precisa estar concluída para registrar a retirada.' using errcode = 'LOS50'; end if;
  if tg_op = 'UPDATE' then
    if old.retirado_em is not null then raise exception 'A retirada já foi registrada e não pode mais mudar.' using errcode = 'LOS51'; end if;
    if new.pronto_em is null and old.pronto_em is not null then raise exception 'Não é possível desfazer o aviso de pronto.' using errcode = 'LOS52'; end if;
  end if;
  if new.pronto_em is not null and (tg_op = 'INSERT' or old.pronto_em is null) then
    select resultado into v_res from public.os_diagnostico where os_id = new.os_id;
    select aprovado_em into v_apr from public.os_qualidade where os_id = new.os_id;
    if v_res is distinct from 'sem_reparo' and v_apr is null then raise exception 'Aprove o checklist de qualidade antes de liberar o aparelho.' using errcode = 'LOS64'; end if;
    new.pronto_por := auth.uid();
    insert into public.os_historico(empresa_id, os_id, de_status, para_status, user_id, nota) values (v_emp, new.os_id, v_st, v_st, auth.uid(), 'Equipamento marcado como pronto para retirada.');
  end if;
  if new.retirado_em is not null then
    if new.pronto_em is null then raise exception 'Marque o aparelho como pronto antes de registrar a retirada.' using errcode = 'LOS53'; end if;
    if length(btrim(coalesce(new.retirado_por_nome,''))) < 2 then raise exception 'Informe quem retirou o aparelho.' using errcode = 'LOS54'; end if;
    if not new.estado_conferido then raise exception 'Confirme que o cliente conferiu o aparelho.' using errcode = 'LOS55'; end if;
  end if;
  new.atualizado_em := now(); new.atualizado_por := auth.uid();
  return new;
end $f$;
