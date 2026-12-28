-- 0093 — Categorias principais do segmento Prestadores de Serviços Urbanos.
-- Reaproveita a estrutura da assistência interna (categorias_equipamento → tipos_equipamento → marcas → modelos; tipos_atendimento → servicos_catalogo),
-- separando por segmento. Não altera nenhum registro existente (todos continuam 'interna').

alter table public.categorias_equipamento
  add column if not exists segmento text not null default 'interna',
  add column if not exists icone text,
  add column if not exists cor text,
  add column if not exists descricao text,
  add column if not exists personalizada boolean not null default false;
alter table public.categorias_equipamento drop constraint if exists categorias_equipamento_segmento_ck;
alter table public.categorias_equipamento add constraint categorias_equipamento_segmento_ck check (segmento in ('interna', 'urbano'));

alter table public.empresas add column if not exists cadastros_urbano_em timestamptz;
-- Produtos/peças/materiais: um único cadastro com vínculo a várias categorias principais (vazio = sem categoria, como antes).
alter table public.produtos add column if not exists categorias_ids uuid[] not null default '{}';
-- Categoria principal e equipamento/instalação da O.S. urbana (a categoria fica travada depois de criada).
alter table public.ordens_servico
  add column if not exists categoria_equipamento_id uuid references public.categorias_equipamento(id),
  add column if not exists tipo_equipamento_id uuid references public.tipos_equipamento(id),
  add column if not exists equip_marca text,
  add column if not exists equip_modelo text;
create index if not exists ordens_servico_categoria_eq_idx on public.ordens_servico (empresa_id, categoria_equipamento_id) where categoria_equipamento_id is not null;

-- Pelo menos uma categoria ativa POR SEGMENTO.
create or replace function core.categoria_minimo_ativa() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and old.ativo and not new.ativo then
    if not exists (select 1 from public.categorias_equipamento c where c.empresa_id = new.empresa_id and c.segmento = new.segmento and c.ativo and c.id <> new.id) then
      raise exception 'Mantenha pelo menos uma categoria principal ativa.' using errcode = 'LOS61';
    end if;
  end if;
  if tg_op = 'DELETE' and old.ativo and exists (select 1 from public.empresas e where e.id = old.empresa_id) then
    if not exists (select 1 from public.categorias_equipamento c where c.empresa_id = old.empresa_id and c.segmento = old.segmento and c.ativo and c.id <> old.id) then
      raise exception 'Mantenha pelo menos uma categoria principal ativa.' using errcode = 'LOS61';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;

-- O.S. urbana: categoria da empresa (segmento urbano, ativa na abertura), travada depois; equipamento, atendimento e serviço compatíveis (também no backend).
create or replace function core.os_urbano_vinculos() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_seg text; v_ativo boolean; v_cat uuid;
begin
  if tg_op = 'UPDATE' and old.categoria_equipamento_id is not null and new.categoria_equipamento_id is distinct from old.categoria_equipamento_id then
    raise exception 'A categoria principal da O.S. não pode ser alterada depois de criada.' using errcode = 'LOS64';
  end if;
  if new.categoria_equipamento_id is null or new.tipo_negocio is distinct from 'urbano' then return new; end if;
  v_cat := new.categoria_equipamento_id;
  select c.segmento, c.ativo into v_seg, v_ativo from public.categorias_equipamento c where c.id = v_cat and c.empresa_id = new.empresa_id;
  if v_seg is null or v_seg <> 'urbano' then raise exception 'Categoria principal inválida para esta empresa.' using errcode = 'LOS65'; end if;
  if tg_op = 'INSERT' and not v_ativo then raise exception 'A categoria principal está desativada.' using errcode = 'LOS66'; end if;
  if tg_op = 'INSERT' or new.tipo_equipamento_id is distinct from old.tipo_equipamento_id or new.tipo_id is distinct from old.tipo_id or new.servico_id is distinct from old.servico_id then
    if new.tipo_equipamento_id is not null and not exists (select 1 from public.tipos_equipamento t where t.id = new.tipo_equipamento_id and t.empresa_id = new.empresa_id and t.categoria_id = v_cat) then
      raise exception 'O equipamento ou instalação não pertence à categoria principal selecionada.' using errcode = 'LOS67';
    end if;
    if new.tipo_id is not null and not exists (select 1 from public.tipos_atendimento a where a.id = new.tipo_id and a.empresa_id = new.empresa_id and a.categorias_ids @> array[v_cat] and (new.tipo_equipamento_id is null or a.tipos_equipamento_ids @> array[new.tipo_equipamento_id])) then
      raise exception 'O tipo de atendimento não é compatível com a categoria e o equipamento selecionados.' using errcode = 'LOS62';
    end if;
    if new.servico_id is not null and not exists (select 1 from public.servicos_catalogo s where s.id = new.servico_id and s.empresa_id = new.empresa_id and s.categorias_ids @> array[v_cat] and (new.tipo_equipamento_id is null or s.tipos_equipamento_ids @> array[new.tipo_equipamento_id]) and (new.tipo_id is null or s.tipos_ids @> array[new.tipo_id])) then
      raise exception 'O serviço específico não é compatível com a categoria, o equipamento e o tipo de atendimento selecionados.' using errcode = 'LOS63';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists t_os_urbano_vinculos on public.ordens_servico;
create trigger t_os_urbano_vinculos before insert or update on public.ordens_servico for each row execute function core.os_urbano_vinculos();

-- Semente única por empresa (aditiva; nunca restaura o que a empresa excluiu/desativou; nunca altera categorias de outro segmento).
create or replace function public.cadastros_semear_urbano(p_empresa uuid, p_dados jsonb, p_ativas text[]) returns void language plpgsql security definer set search_path = 'public' as $$
declare c jsonb; x jsonb; cid uuid; tid uuid; bid uuid; i int; j int; k int; nm text; todos uuid[]; novos uuid[]; ids uuid[]; ac uuid; v timestamptz; seg text; ord0 int; catsv uuid; itens jsonb;
begin
  if not core.tem_permissao(p_empresa, 'config.editar') then raise exception 'Sem permissão' using errcode = '42501'; end if;
  select cadastros_urbano_em into v from public.empresas where id = p_empresa for update;
  if v is not null then return; end if;
  select coalesce(max(ordem), 0) into ord0 from public.categorias_equipamento where empresa_id = p_empresa;
  select id into catsv from public.categorias_servico where empresa_id = p_empresa order by ordem limit 1;
  i := 0;
  for c in select * from jsonb_array_elements(p_dados->'categorias') loop
    i := i + 1; cid := null; seg := null;
    select id, segmento into cid, seg from public.categorias_equipamento where empresa_id = p_empresa and lower(btrim(nome)) = lower(btrim(c->>'nome'));
    if cid is null then
      insert into public.categorias_equipamento(empresa_id, nome, ordem, ativo, segmento, icone, cor, descricao) values (p_empresa, c->>'nome', ord0 + i, (c->>'nome') = any(coalesce(p_ativas, '{}')), 'urbano', c->>'icone', c->>'cor', c->>'descricao') returning id into cid;
    elsif seg <> 'urbano' then continue; -- nome já usado por categoria de outro segmento: não mistura
    else update public.categorias_equipamento set icone = coalesce(icone, c->>'icone'), cor = coalesce(cor, c->>'cor'), descricao = coalesce(descricao, c->>'descricao') where id = cid; end if;
    j := 0;
    for x in select * from jsonb_array_elements(c->'tipos') loop
      j := j + 1; nm := x #>> '{}'; tid := null;
      select id into tid from public.tipos_equipamento where empresa_id = p_empresa and lower(btrim(nome)) = lower(btrim(nm));
      if tid is null then insert into public.tipos_equipamento(empresa_id, nome, ordem, categoria_id) values (p_empresa, nm, 100 + j, cid); end if;
    end loop;
    select coalesce(array_agg(id), '{}') into todos from public.tipos_equipamento where empresa_id = p_empresa and categoria_id = cid;
    j := 0;
    for x in select * from jsonb_array_elements(c->'marcas') loop
      j := j + 1; bid := null;
      if x->'tipos' is null or jsonb_typeof(x->'tipos') <> 'array' then novos := todos;
      else select coalesce(array_agg(t.id), '{}') into novos from public.tipos_equipamento t where t.empresa_id = p_empresa and t.categoria_id = cid and lower(btrim(t.nome)) in (select lower(btrim(z)) from jsonb_array_elements_text(x->'tipos') z); end if;
      select id into bid from public.marcas_equipamento where empresa_id = p_empresa and categoria_id = cid and lower(btrim(nome)) = lower(btrim(x->>'nome'));
      if bid is null then insert into public.marcas_equipamento(empresa_id, categoria_id, nome, ordem, tipos_ids) values (p_empresa, cid, x->>'nome', 100 + j, novos);
      else update public.marcas_equipamento set tipos_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(tipos_ids || novos) z) where id = bid; end if;
    end loop;
    j := 0;
    for x in select * from jsonb_array_elements(c->'atendimentos') loop
      j := j + 1; ac := null; nm := x #>> '{}';
      select id into ac from public.tipos_atendimento where empresa_id = p_empresa and lower(btrim(nome)) = lower(btrim(nm));
      if ac is null then insert into public.tipos_atendimento(empresa_id, nome, ordem, segmentos, categorias_ids, tipos_equipamento_ids) values (p_empresa, nm, 100 + j, array['urbano'], array[cid], todos);
      else update public.tipos_atendimento set segmentos = case when 'urbano' = any(coalesce(segmentos, '{}')) then segmentos else coalesce(segmentos, '{}') || array['urbano'] end,
        categorias_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(categorias_ids, '{}') || cid) z),
        tipos_equipamento_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(tipos_equipamento_ids, '{}') || todos) z) where id = ac; end if;
    end loop;
    j := 0;
    for x in select * from jsonb_array_elements(c->'servicos') loop
      j := j + 1; ac := null;
      if x->'tipos' is null or jsonb_typeof(x->'tipos') <> 'array' then novos := todos;
      else select coalesce(array_agg(t.id), '{}') into novos from public.tipos_equipamento t where t.empresa_id = p_empresa and t.categoria_id = cid and lower(btrim(t.nome)) in (select lower(btrim(z)) from jsonb_array_elements_text(x->'tipos') z); end if;
      select coalesce(array_agg(a.id), '{}') into ids from public.tipos_atendimento a where a.empresa_id = p_empresa and lower(btrim(a.nome)) in (select lower(btrim(z)) from jsonb_array_elements_text(x->'atend') z);
      select id into ac from public.servicos_catalogo where empresa_id = p_empresa and lower(btrim(nome)) = lower(btrim(x->>'nome')) order by ordem limit 1;
      if ac is null then
        insert into public.servicos_catalogo(empresa_id, categoria_id, nome, tipos_ids, tipos_equipamento_ids, categorias_ids, unidade, valor_padrao, segmentos, ordem) values (p_empresa, catsv, x->>'nome', ids, novos, array[cid], 'servico', 0, array['urbano'], 100 + j);
      else update public.servicos_catalogo set
        tipos_equipamento_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(tipos_equipamento_ids, '{}') || novos) z),
        tipos_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(tipos_ids, '{}') || ids) z),
        categorias_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(categorias_ids, '{}') || cid) z),
        segmentos = case when 'urbano' = any(coalesce(segmentos, '{}')) then segmentos else coalesce(segmentos, '{}') || array['urbano'] end where id = ac; end if;
    end loop;
    for x in select * from jsonb_array_elements(coalesce(c->'produtos', '[]'::jsonb)) loop
      nm := x #>> '{}'; ac := null;
      select id into ac from public.produtos where empresa_id = p_empresa and lower(btrim(descricao)) = lower(btrim(nm)) order by criado_em limit 1;
      if ac is null then insert into public.produtos(empresa_id, descricao, tipo, categorias_ids) values (p_empresa, nm, 'produto', array[cid]);
      else update public.produtos set categorias_ids = (select coalesce(array_agg(distinct z), '{}') from unnest(coalesce(categorias_ids, '{}') || cid) z) where id = ac; end if;
    end loop;
    itens := c->'checklist';
    if itens is not null and jsonb_typeof(itens) = 'array' then
      insert into public.checklist_modelos(empresa_id, finalidade, tipo_equipamento, itens) select p_empresa, 'qualidade', t.nome, itens from public.tipos_equipamento t where t.empresa_id = p_empresa and t.categoria_id = cid on conflict do nothing;
    end if;
  end loop;
  update public.empresas set cadastros_urbano_em = now() where id = p_empresa;
end $$;
revoke all on function public.cadastros_semear_urbano(uuid, jsonb, text[]) from public, anon;
grant execute on function public.cadastros_semear_urbano(uuid, jsonb, text[]) to authenticated, service_role;

-- Cadastro rápido na O.S.: um equipamento/instalação novo já nasce vinculado aos atendimentos e serviços da categoria (RLS do próprio usuário).
create or replace function public.vincular_tipo_equipamento(p_tipo uuid) returns void language plpgsql security invoker set search_path = 'public' as $$
declare v_cat uuid;
begin
  select categoria_id into v_cat from public.tipos_equipamento where id = p_tipo;
  if v_cat is null then return; end if;
  update public.tipos_atendimento set tipos_equipamento_ids = tipos_equipamento_ids || p_tipo where categorias_ids @> array[v_cat] and not (tipos_equipamento_ids @> array[p_tipo]);
  update public.servicos_catalogo set tipos_equipamento_ids = tipos_equipamento_ids || p_tipo where categorias_ids @> array[v_cat] and not (tipos_equipamento_ids @> array[p_tipo]);
end $$;
revoke all on function public.vincular_tipo_equipamento(uuid) from public, anon;
grant execute on function public.vincular_tipo_equipamento(uuid) to authenticated, service_role;
