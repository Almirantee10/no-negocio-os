// No Negócio CRM (central): ações administrativas multi-produto. Exige JWT de usuário ativo de crm.usuarios.
// Permissões e escopo (produtos liberados / só as próprias negociações) são validados AQUI, no servidor.
import postgres from 'npm:postgres@3.4.4';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false, idle_timeout: 20 });
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Erro extends Error { constructor(public msg: string, public status = 400) { super(msg); } }
const PERMS = ['ver', 'editar', 'atender', 'movimentar', 'exportar', 'relatorios', 'usuarios', 'financeiro', 'marketing', 'integracoes', 'produtos', 'lancamentos'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const OS = '5a9e3c1e-0b1f-4f7a-9c2e-6d0f5b8a1001';
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const uid = (v: unknown) => (typeof v === 'string' && UUID.test(v) ? v : '');
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null; };
const dataIso = (v: unknown) => { if (!v) return null; const d = new Date(String(v)); return isNaN(+d) ? null : d.toISOString(); };
const urlOk = (v: unknown) => { const s = str(v, 500); if (!s) return null; if (!/^https:\/\/[^\s]+$/i.test(s) && !/^\/[A-Za-z0-9_./-]+$/.test(s)) throw new Erro('Use um endereço começando com https://'); return s; };
async function sha(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }

type Adm = { user_id: string; nome: string; papel: string; permissoes: string[]; produtos: string[]; so_proprias: boolean };
async function admin(req: Request, perm?: string | string[]): Promise<Adm> {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) throw new Erro('Não autorizado', 401);
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { Authorization: auth, apikey: ANON || SRK } });
  if (!r.ok) throw new Erro('Sessão inválida', 401);
  const u = await r.json();
  const [m] = await sql`select user_id, nome, papel, permissoes, ativo, produtos, so_proprias from crm.usuarios where user_id = ${u.id}`;
  if (!m || !m.ativo) throw new Erro('Sem acesso ao CRM', 403);
  const adm = m.papel === 'admin';
  const permissoes: string[] = adm ? PERMS : m.permissoes;
  const exigidas = perm ? (Array.isArray(perm) ? perm : [perm]) : [];
  if (exigidas.length && !exigidas.some((p) => permissoes.includes(p))) throw new Erro('Você não tem permissão para esta ação', 403);
  return { user_id: m.user_id, nome: m.nome, papel: m.papel, permissoes, produtos: adm ? [] : m.produtos, so_proprias: adm ? false : m.so_proprias };
}
const audit = (a: Adm, acao: string, entidade: string, id: string | null, antes: unknown, depois: unknown) =>
  sql`insert into crm.auditoria(usuario_id,usuario_nome,acao,entidade,entidade_id,antes,depois) values (${a.user_id},${a.nome},${acao},${entidade},${id},${antes ? sql.json(antes as never) : null},${depois ? sql.json(depois as never) : null})`;

// Produtos que o usuário pode ver (opcionalmente restritos a um produto pedido).
async function escopo(a: Adm, pedido: unknown): Promise<string[]> {
  const todos = (await sql`select id from crm.produtos`).map((p) => p.id as string);
  const liberados = a.produtos.length ? todos.filter((t) => a.produtos.includes(t)) : todos;
  const p = uid(pedido);
  if (p) { if (!liberados.includes(p)) throw new Erro('Sem acesso a este produto.', 403); return [p]; }
  return liberados;
}
const pode = (a: Adm, p: string) => a.permissoes.includes(p);

async function adm(acao: string, b: Record<string, unknown>, req: Request) {
  const id = uid(b.id);
  switch (acao) {
    case 'eu': {
      const a = await admin(req);
      const prods = await sql`select id, slug, nome, logo_url, ativo from crm.produtos order by criado_em`;
      return { ...a, produtos_lista: a.produtos.length ? prods.filter((p) => a.produtos.includes(p.id)) : prods };
    }

    // ---------- Produtos ----------
    case 'produtos': {
      const a = await admin(req); const ids = await escopo(a, null);
      const prods = await sql`select p.*, (select count(*)::int from crm.oportunidades o where o.produto_id = p.id) negociacoes,
        (select count(*)::int from crm.integracoes i where i.produto_id = p.id) integracoes,
        coalesce((select json_agg(pl order by pl.ordem) from crm.planos pl where pl.produto_id = p.id), '[]') planos
        from crm.produtos p where p.id = any(${ids}::uuid[]) order by p.criado_em`;
      const resp = await sql`select user_id, nome from crm.usuarios where ativo order by nome`;
      return { produtos: prods, responsaveis: resp };
    }
    case 'produto_salvar': {
      const a = await admin(req, 'produtos');
      const nome = str(b.nome, 120); if (nome.length < 2) throw new Erro('Informe o nome do produto.');
      const slug = str(b.slug, 48).toLowerCase();
      const modelos = ['assinatura_mensal', 'assinatura_anual', 'venda_avulsa', 'desenvolvimento_personalizado', 'prestacao_servicos', 'valor_negociavel'];
      const modelo = modelos.includes(str(b.modelo, 40)) ? str(b.modelo, 40) : 'assinatura_mensal';
      const logo = str(b.logo_url, 200000);
      if (logo && !/^https:\/\//i.test(logo) && !/^\/[A-Za-z0-9_./-]+$/.test(logo) && !/^data:image\/(png|jpeg|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/.test(logo)) throw new Erro('Logomarca inválida. Envie uma imagem PNG, JPG, WEBP ou SVG.');
      const resp = uid(b.responsavel_id) || null; const zap = str(b.whatsapp, 20).replace(/\D/g, '') || null;
      const planos = (Array.isArray(b.planos) ? b.planos : []).slice(0, 12) as Record<string, unknown>[];
      for (const p of planos) {
        if (!/^[a-z0-9_-]{1,40}$/.test(str(p.codigo, 40))) throw new Erro('Código do plano inválido (use letras minúsculas, números, - ou _).');
        if (str(p.nome, 80).length < 1) throw new Erro('Informe o nome de cada plano.');
        if (p.valor !== '' && p.valor !== null && p.valor !== undefined && num(p.valor) === null) throw new Erro('Valor de plano inválido.');
      }
      const campos = { nome, logo: logo || null, descricao: str(b.descricao, 2000) || null, categoria: str(b.categoria, 80) || null, vendas: urlOk(b.url_vendas), sistema: urlOk(b.url_sistema), grupo: urlOk(b.grupo_url), lanc: dataIso(b.lancamento_em), ativo: b.ativo !== false };
      let pid = id;
      if (pid) {
        const [antes] = await sql`select nome, ativo, modelo from crm.produtos where id = ${pid}`; if (!antes) throw new Erro('Produto não encontrado', 404);
        await sql`update crm.produtos set nome=${campos.nome}, logo_url=${campos.logo}, descricao=${campos.descricao}, categoria=${campos.categoria}, url_vendas=${campos.vendas}, url_sistema=${campos.sistema},
          modelo=${modelo}, ativo=${campos.ativo}, lancamento_em=${campos.lanc}, responsavel_id=${resp}, whatsapp=${zap}, grupo_url=${campos.grupo}, config=${sql.json((b.config && typeof b.config === 'object' ? b.config : {}) as never)}, atualizado_em=now() where id=${pid}`;
        await audit(a, 'editar', 'produto', pid, antes, { nome, ativo: campos.ativo });
      } else {
        if (!/^[a-z0-9][a-z0-9-]{1,48}$/.test(slug)) throw new Erro('Identificador exclusivo inválido (use letras minúsculas, números e hífen).');
        const [ex] = await sql`select 1 from crm.produtos where slug = ${slug}`; if (ex) throw new Erro('Já existe um produto com este identificador.');
        const [n] = await sql`insert into crm.produtos(slug,nome,logo_url,descricao,categoria,url_vendas,url_sistema,modelo,ativo,lancamento_em,responsavel_id,whatsapp,grupo_url,config)
          values (${slug},${nome},${campos.logo},${campos.descricao},${campos.categoria},${campos.vendas},${campos.sistema},${modelo},${campos.ativo},${campos.lanc},${resp},${zap},${campos.grupo},${sql.json((b.config && typeof b.config === 'object' ? b.config : {}) as never)}) returning id`;
        pid = n.id; await sql`select crm.criar_funil_padrao(${pid}, ${campos.lanc !== null})`;
        await audit(a, 'criar', 'produto', pid, null, { nome, slug });
      }
      const mantidos = planos.map((p) => str(p.codigo, 40));
      await sql`delete from crm.planos where produto_id = ${pid} and not (codigo = any(${mantidos}::text[])) and not exists (select 1 from crm.oportunidades o where o.produto_id = ${pid} and o.plano_codigo = codigo) and not exists (select 1 from crm.assinaturas s where s.produto_id = ${pid} and s.plano_codigo = codigo)`;
      let ord = 0;
      for (const p of planos) {
        const per = ['mensal', 'anual', 'unico', 'negociavel'].includes(str(p.periodicidade, 20)) ? str(p.periodicidade, 20) : 'mensal';
        const val = p.valor === '' || p.valor === null || p.valor === undefined ? null : num(p.valor);
        await sql`insert into crm.planos(produto_id,codigo,nome,valor,periodicidade,ativo,ordem) values (${pid},${str(p.codigo, 40)},${str(p.nome, 80)},${val},${per},${p.ativo !== false},${ord++})
          on conflict (produto_id,codigo) do update set nome=excluded.nome, valor=excluded.valor, periodicidade=excluded.periodicidade, ativo=excluded.ativo, ordem=excluded.ordem`;
      }
      return { ok: true, id: pid };
    }

    // ---------- Funis ----------
    case 'funil': {
      const a = await admin(req, 'ver'); const [p] = await escopo(a, b.produto_id);
      const etapas = await sql`select e.id, e.chave, e.nome, e.tipo, e.marca, e.cor, e.ordem, (select count(*)::int from crm.oportunidades o where o.produto_id = f.produto_id and o.etapa = e.chave) qtd
        from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${p} order by e.ordem`;
      return { etapas };
    }
    case 'etapa_salvar': {
      const a = await admin(req, 'produtos'); const [p] = await escopo(a, b.produto_id);
      const nome = str(b.nome, 60); if (nome.length < 2) throw new Erro('Informe o nome da etapa.');
      const tipo = ['aberta', 'ganha', 'perdida'].includes(str(b.tipo, 10)) ? str(b.tipo, 10) : 'aberta';
      const cor = /^#[0-9a-f]{6}$/i.test(str(b.cor, 7)) ? str(b.cor, 7) : '#e5e7eb';
      const [f] = await sql`select id from crm.funis where produto_id = ${p}`;
      if (id) { await sql`update crm.etapas set nome=${nome}, cor=${cor} where id=${id} and funil_id=${f.id}`; await audit(a, 'editar', 'etapa', id, null, { nome }); }
      else {
        let chave = nome.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 36) || 'etapa';
        const [ex] = await sql`select 1 from crm.etapas where funil_id=${f.id} and chave=${chave}`; if (ex) chave = chave + '_' + Math.random().toString(36).slice(2, 5);
        const [m] = await sql`select coalesce(max(ordem),0)+10 o from crm.etapas where funil_id=${f.id}`;
        await sql`insert into crm.etapas(funil_id,chave,nome,tipo,cor,ordem) values (${f.id},${chave},${nome},${tipo},${cor},${m.o})`; await audit(a, 'criar', 'etapa', null, null, { nome, chave });
      }
      return { ok: true };
    }
    case 'etapa_excluir': {
      const a = await admin(req, 'produtos'); if (!id) throw new Erro('Etapa inválida');
      const [e] = await sql`select e.chave, e.funil_id, f.produto_id from crm.etapas e join crm.funis f on f.id = e.funil_id where e.id = ${id}`; if (!e) throw new Erro('Etapa não encontrada', 404);
      await escopo(a, e.produto_id);
      if (e.produto_id === OS && ['novo', 'aguardando_contato', 'contato_realizado', 'interessado', 'no_grupo', 'aguardando_lancamento', 'em_negociacao', 'assinatura_realizada', 'sem_interesse'].includes(e.chave)) throw new Erro('Esta etapa original do NO NEGÓCIO O.S. é preservada e não pode ser excluída.');
      const [q] = await sql`select count(*)::int n from crm.oportunidades where produto_id = ${e.produto_id} and etapa = ${e.chave}`;
      if (q.n > 0) throw new Erro(`Existem ${q.n} negociação(ões) nesta etapa. Mova-as antes de excluir.`);
      await sql`delete from crm.etapas where id = ${id}`; await audit(a, 'excluir', 'etapa', id, e, null); return { ok: true };
    }
    case 'etapas_ordenar': {
      const a = await admin(req, 'produtos'); const [p] = await escopo(a, b.produto_id);
      const ids = (Array.isArray(b.ids) ? b.ids : []).filter((x) => typeof x === 'string' && UUID.test(x as string)) as string[];
      let o = 10; for (const e of ids) { await sql`update crm.etapas set ordem=${o} where id=${e} and funil_id=(select id from crm.funis where produto_id=${p})`; o += 10; }
      await audit(a, 'ordenar', 'etapa', null, null, { produto: p }); return { ok: true };
    }

    // ---------- Visão geral ----------
    case 'visao': {
      const a = await admin(req, ['relatorios', 'ver']); const ids = await escopo(a, b.produto_id); const so = a.so_proprias; const u = a.user_id;
      await sql`select crm.sync_os()`;
      const dias = Math.min(365, Math.max(7, Number(b.dias) || 30));
      const [t] = await sql`with op as (select o.*, e.tipo etipo from crm.oportunidades o left join crm.funis f on f.produto_id = o.produto_id left join crm.etapas e on e.funil_id = f.id and e.chave = o.etapa
          where o.produto_id = any(${ids}::uuid[]) and (not ${so} or o.responsavel_id = ${u}))
        select (select count(*)::int from crm.produtos where ativo and id = any(${ids}::uuid[])) produtos_ativos,
          (select count(distinct contato_id)::int from op) clientes,
          (select count(*)::int from op where criado_em >= now() - make_interval(days => ${dias})) novos,
          (select count(*)::int from op where etipo = 'aberta') abertas,
          (select count(*)::int from op where etapa in ('novo','aguardando_contato')) aguardando,
          (select count(*)::int from op where etipo = 'ganha') vendas,
          (select count(*)::int from op) total_opps,
          (select count(*)::int from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status = 'ativa') assinantes,
          (select count(*)::int from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status = 'vencida') vencidas,
          (select count(*)::int from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status = 'cancelada') canceladas,
          (select coalesce(sum(case when periodicidade='anual' then valor/12 else valor end),0)::float from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status = 'ativa') mrr,
          (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='recebido' and tipo <> 'recorrente' and pago_em >= now() - make_interval(days => ${dias})) receita_avulsa,
          (select coalesce(avg(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='recebido') ticket,
          (select count(*)::int from crm.tarefas t where t.concluida_em is null and (t.produto_id = any(${ids}::uuid[]) or t.produto_id is null)) tarefas_pendentes,
          (select count(*)::int from crm.tarefas t where t.concluida_em is null and t.vencimento < now() and (t.produto_id = any(${ids}::uuid[]) or t.produto_id is null)) tarefas_atrasadas`;
      const porProduto = await sql`select p.id, p.nome, count(o.id)::int negociacoes, count(*) filter (where e.tipo='ganha')::int vendas
        from crm.produtos p left join crm.oportunidades o on o.produto_id = p.id and (not ${so} or o.responsavel_id = ${u}) left join crm.funis f on f.produto_id = p.id left join crm.etapas e on e.funil_id = f.id and e.chave = o.etapa
        where p.id = any(${ids}::uuid[]) group by p.id, p.nome order by p.criado_em`;
      const porOrigem = await sql`select coalesce(nullif(origem,''),'direto') origem, count(*)::int n from crm.oportunidades o where produto_id = any(${ids}::uuid[]) and (not ${so} or responsavel_id = ${u}) group by 1 order by 2 desc limit 8`;
      const evolucao = await sql`select to_char(d, 'DD/MM') dia, (select count(*)::int from crm.oportunidades o where o.produto_id = any(${ids}::uuid[]) and (o.criado_em at time zone 'America/Sao_Paulo')::date = d) cadastros,
          (select count(*)::int from crm.pagamentos pg where pg.produto_id = any(${ids}::uuid[]) and pg.status='recebido' and (pg.pago_em at time zone 'America/Sao_Paulo')::date = d) vendas
        from generate_series(((now() at time zone 'America/Sao_Paulo')::date - ${Math.min(dias, 30) - 1}::int), (now() at time zone 'America/Sao_Paulo')::date, interval '1 day') d`;
      const receita = await sql`select to_char(date_trunc('month', pago_em at time zone 'America/Sao_Paulo'), 'MM/YYYY') mes, sum(valor)::float total from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status = 'recebido' and pago_em >= now() - interval '12 months' group by 1, date_trunc('month', pago_em at time zone 'America/Sao_Paulo') order by date_trunc('month', pago_em at time zone 'America/Sao_Paulo')`;
      return { totais: { ...t, conversao: t.total_opps ? Math.round((t.vendas / t.total_opps) * 1000) / 10 : 0 }, por_produto: porProduto, por_origem: porOrigem, evolucao, receita };
    }

    // ---------- Negociações ----------
    case 'kanban': {
      const a = await admin(req, 'ver'); const ids = await escopo(a, b.produto_id); const [p] = ids.length === 1 ? ids : [null];
      if (!p) throw new Erro('Escolha um produto para ver o funil.');
      const etapas = await sql`select e.chave, e.nome, e.tipo, e.cor, e.ordem from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${p} order by e.ordem`;
      const resp = uid(b.responsavel_id) || null; const camp = str(b.campanha, 120) || null; const dias = Number(b.dias) > 0 ? Number(b.dias) : null;
      const cards = await sql`select o.id, o.etapa, o.plano_codigo plano, o.valor::float valor, o.ordem, o.responsavel_id, o.ultimo_contato_em, o.campanha, o.origem, o.criado_em,
          c.id contato_id, c.nome, c.whatsapp, c.consentimento_comercial, u.nome responsavel,
          (select titulo || '|' || vencimento::text from crm.tarefas t where t.contato_id = c.id and t.concluida_em is null order by vencimento nulls last limit 1) proxima
        from crm.oportunidades o join crm.contatos c on c.id = o.contato_id left join crm.usuarios u on u.user_id = o.responsavel_id
        where o.produto_id = ${p} and (not ${a.so_proprias} or o.responsavel_id = ${a.user_id}) and (${resp}::uuid is null or o.responsavel_id = ${resp}) and (${camp}::text is null or o.campanha = ${camp})
          and (${dias}::int is null or o.criado_em >= now() - make_interval(days => ${dias})) order by o.ordem desc limit 1000`;
      const campanhas = await sql`select distinct campanha from crm.oportunidades where produto_id = ${p} and campanha is not null order by 1`;
      const resps = await sql`select user_id, nome from crm.usuarios where ativo order by nome`;
      return { etapas, cards, campanhas: campanhas.map((c) => c.campanha), responsaveis: resps };
    }
    case 'oportunidade_mover': {
      const a = await admin(req, 'movimentar'); if (!id) throw new Erro('Negociação inválida');
      const etapa = str(b.etapa, 40);
      const [o] = await sql`select o.id, o.produto_id, o.etapa, o.contato_id, o.responsavel_id from crm.oportunidades o where o.id = ${id}`; if (!o) throw new Erro('Negociação não encontrada', 404);
      await escopo(a, o.produto_id); if (a.so_proprias && o.responsavel_id !== a.user_id) throw new Erro('Você só movimenta as suas negociações.', 403);
      const [e] = await sql`select e.chave from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${o.produto_id} and e.chave = ${etapa}`; if (!e) throw new Erro('Etapa inválida para este produto.');
      const ordem = Number(b.ordem) || Date.now() / 1000;
      await sql`update crm.oportunidades set etapa=${etapa}, ordem=${ordem}, atualizado_em=now() where id=${id}`;
      if (o.etapa !== etapa) {
        await sql`insert into crm.interacoes(contato_id,usuario_id,usuario_nome,tipo,texto,produto_id,oportunidade_id) values (${o.contato_id},${a.user_id},${a.nome},'status',${`Etapa: ${o.etapa} → ${etapa}`},${o.produto_id},${id})`;
        await audit(a, 'mover', 'oportunidade', id, { etapa: o.etapa }, { etapa });
      }
      return { ok: true };
    }
    case 'oportunidade_editar': {
      const a = await admin(req, 'editar'); if (!id) throw new Erro('Negociação inválida');
      const [o] = await sql`select produto_id, plano_codigo, valor, responsavel_id from crm.oportunidades where id=${id}`; if (!o) throw new Erro('Negociação não encontrada', 404); await escopo(a, o.produto_id);
      const valor = b.valor === '' || b.valor === null || b.valor === undefined ? null : num(b.valor); if (b.valor !== '' && b.valor != null && valor === null) throw new Erro('Valor inválido.');
      const resp = uid(b.responsavel_id) || null;
      await sql`update crm.oportunidades set valor=${valor}, plano_codigo=${str(b.plano, 40) || null}, responsavel_id=${resp}, atualizado_em=now() where id=${id}`;
      await audit(a, 'editar', 'oportunidade', id, o, { valor, plano: b.plano, responsavel_id: resp }); return { ok: true };
    }
    case 'oportunidade_criar': {
      const a = await admin(req, 'editar'); const cid = uid(b.contato_id); if (!cid || !uid(b.produto_id)) throw new Erro('Escolha cliente e produto.'); const [p] = await escopo(a, b.produto_id);
      const [et] = await sql`select e.chave from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${p} and e.tipo='aberta' order by e.ordem limit 1`;
      const [ex] = await sql`select id from crm.oportunidades where contato_id=${cid} and produto_id=${p}`; if (ex) throw new Erro('Este cliente já possui uma negociação neste produto.');
      const [n] = await sql`insert into crm.oportunidades(contato_id,produto_id,etapa,responsavel_id,origem) values (${cid},${p},${et?.chave ?? 'novo'},${a.user_id},'manual') returning id`;
      await audit(a, 'criar', 'oportunidade', n.id, null, { contato: cid, produto: p }); return { ok: true, id: n.id };
    }
    case 'negociacoes': {
      const a = await admin(req, 'ver'); const ids = await escopo(a, b.produto_id); const q = str(b.q, 80);
      const itens = await sql`select o.id, o.etapa, e.nome etapa_nome, e.tipo, o.plano_codigo plano, o.valor::float valor, o.atualizado_em, o.ultimo_contato_em, c.id contato_id, c.nome, c.whatsapp, p.nome produto, u.nome responsavel
        from crm.oportunidades o join crm.contatos c on c.id=o.contato_id join crm.produtos p on p.id=o.produto_id left join crm.usuarios u on u.user_id=o.responsavel_id
        left join crm.funis f on f.produto_id=o.produto_id left join crm.etapas e on e.funil_id=f.id and e.chave=o.etapa
        where o.produto_id = any(${ids}::uuid[]) and (not ${a.so_proprias} or o.responsavel_id = ${a.user_id}) and (${q} = '' or c.nome ilike ${'%' + q + '%'} or c.whatsapp like ${'%' + q.replace(/\D/g, '') + '%'})
        order by o.atualizado_em desc limit 500`;
      return { itens };
    }

    // ---------- Clientes (base única) ----------
    case 'clientes': {
      const a = await admin(req, 'ver'); const ids = await escopo(a, b.produto_id); const q = str(b.q, 80); const digitos = q.replace(/\D/g, '');
      const itens = await sql`select c.id, c.nome, c.whatsapp, c.email, c.empresa, c.cidade, c.uf, c.cadastrado_em, c.consentimento_comercial, c.descadastrado_em,
          (select max(i.criado_em) from crm.interacoes i where i.contato_id=c.id) ultima_interacao,
          (select string_agg(p.nome || ' (' || coalesce(e.nome, o.etapa) || ')', ' · ') from crm.oportunidades o join crm.produtos p on p.id=o.produto_id left join crm.funis f on f.produto_id=o.produto_id left join crm.etapas e on e.funil_id=f.id and e.chave=o.etapa where o.contato_id=c.id and o.produto_id = any(${ids}::uuid[])) produtos
        from crm.contatos c where exists (select 1 from crm.oportunidades o where o.contato_id=c.id and o.produto_id = any(${ids}::uuid[]) and (not ${a.so_proprias} or o.responsavel_id = ${a.user_id}))
          and (${q} = '' or c.nome ilike ${'%' + q + '%'} or (${digitos} <> '' and c.whatsapp like ${'%' + digitos + '%'}) or c.email ilike ${'%' + q + '%'}) order by c.cadastrado_em desc limit 500`;
      return { itens };
    }
    case 'cliente_ficha': {
      const a = await admin(req, 'ver'); if (!id) throw new Erro('Cliente inválido'); const ids = await escopo(a, null);
      const [c] = await sql`select id,nome,whatsapp,email,cpf_cnpj,empresa,cidade,uf,observacoes,origem,campanha,cadastrado_em,consentimento_comercial,consentimento_em,descadastrado_em from crm.contatos where id=${id}`; if (!c) throw new Erro('Cliente não encontrado', 404);
      const opps = await sql`select o.id, o.etapa, o.plano_codigo plano, o.valor::float valor, p.id produto_id, p.nome produto, o.criado_em from crm.oportunidades o join crm.produtos p on p.id=o.produto_id where o.contato_id=${id} and o.produto_id = any(${ids}::uuid[]) order by o.criado_em`;
      if (!opps.length) throw new Erro('Sem acesso a este cliente.', 403);
      const assin = await sql`select s.id, p.nome produto, s.plano_codigo plano, s.valor::float valor, s.status, s.vencimento_em from crm.assinaturas s join crm.produtos p on p.id=s.produto_id where s.contato_id=${id} and s.produto_id = any(${ids}::uuid[])`;
      const tarefas = await sql`select id, titulo, vencimento, concluida_em from crm.tarefas where contato_id=${id} order by vencimento desc nulls last limit 30`;
      const hist = await sql`select tipo, texto, usuario_nome, criado_em from crm.interacoes where contato_id=${id} order by criado_em desc limit 60`;
      return { cliente: c, negociacoes: opps, assinaturas: assin, tarefas, historico: hist };
    }
    case 'cliente_editar': {
      const a = await admin(req, 'editar'); if (!id) throw new Erro('Cliente inválido'); await escopo(a, null);
      const email = str(b.email, 160).toLowerCase(); if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Erro('E-mail inválido.');
      const uf = str(b.uf, 2).toUpperCase(); if (uf && !/^[A-Z]{2}$/.test(uf)) throw new Erro('UF inválida.');
      const doc = str(b.cpf_cnpj, 20).replace(/\D/g, ''); if (doc && ![11, 14].includes(doc.length)) throw new Erro('CPF/CNPJ inválido.');
      const [antes] = await sql`select email,cpf_cnpj,empresa,cidade,uf,observacoes from crm.contatos where id=${id}`; if (!antes) throw new Erro('Cliente não encontrado', 404);
      await sql`update crm.contatos set email=${email || null}, cpf_cnpj=${doc || null}, empresa=${str(b.empresa, 160) || null}, cidade=${str(b.cidade, 80) || null}, uf=${uf || null}, observacoes=${str(b.observacoes, 4000) || null}, atualizado_em=now() where id=${id}`;
      await audit(a, 'editar', 'cliente', id, antes, { email, empresa: b.empresa }); return { ok: true };
    }

    // ---------- Tarefas e agenda ----------
    case 'agenda': {
      const a = await admin(req, 'ver'); const ids = await escopo(a, b.produto_id); const resp = uid(b.responsavel_id) || null;
      const itens = await sql`select t.id, t.titulo, t.descricao, t.vencimento, t.concluida_em, t.prioridade, c.id contato_id, c.nome cliente, p.nome produto, u.nome responsavel
        from crm.tarefas t left join crm.contatos c on c.id=t.contato_id left join crm.produtos p on p.id=t.produto_id left join crm.usuarios u on u.user_id=t.responsavel_id
        where (t.produto_id = any(${ids}::uuid[]) or t.produto_id is null) and (${resp}::uuid is null or t.responsavel_id=${resp}) and (t.concluida_em is null or t.concluida_em > now() - interval '7 days')
        order by t.concluida_em nulls first, t.vencimento nulls last limit 400`;
      const resps = await sql`select user_id, nome from crm.usuarios where ativo order by nome`;
      return { itens, responsaveis: resps };
    }
    case 'tarefa_criar': {
      const a = await admin(req, 'atender'); const cid = uid(b.contato_id); const titulo = str(b.titulo, 160); if (!cid || titulo.length < 2) throw new Erro('Informe cliente e título.');
      const [p] = await escopo(a, b.produto_id); const venc = dataIso(b.vencimento); const prio = ['baixa', 'media', 'alta'].includes(str(b.prioridade, 6)) ? str(b.prioridade, 6) : 'media';
      const [opp] = await sql`select id from crm.oportunidades where contato_id=${cid} and produto_id=${p}`;
      const [n] = await sql`insert into crm.tarefas(contato_id,titulo,descricao,vencimento,responsavel_id,criado_por,produto_id,oportunidade_id,prioridade) values (${cid},${titulo},${str(b.descricao, 1000) || null},${venc},${uid(b.responsavel_id) || a.user_id},${a.user_id},${p},${opp?.id ?? null},${prio}) returning id`;
      await audit(a, 'criar', 'tarefa', n.id, null, { titulo }); return { ok: true };
    }
    case 'tarefa_concluir': {
      const a = await admin(req, 'atender'); if (!id) throw new Erro('Tarefa inválida');
      await sql`update crm.tarefas set concluida_em = now() where id=${id} and concluida_em is null`; await audit(a, 'concluir', 'tarefa', id, null, null); return { ok: true };
    }

    // ---------- Lançamentos ----------
    case 'lancamentos': {
      const a = await admin(req, 'ver'); const ids = await escopo(a, b.produto_id);
      const itens = await sql`select l.*, p.nome produto,
          (select count(*)::int from crm.oportunidades o where o.produto_id=l.produto_id) interessados,
          (select count(*)::int from crm.oportunidades o where o.produto_id=l.produto_id and o.lista_espera_em is not null) lista_espera,
          (select count(*)::int from crm.oportunidades o join crm.funis f on f.produto_id=o.produto_id join crm.etapas e on e.funil_id=f.id and e.chave=o.etapa where o.produto_id=l.produto_id and e.marca='grupo_confirmado') participantes,
          (select count(distinct x.contato_id)::int from (select contato_id from crm.assinaturas s where s.produto_id=l.produto_id union select contato_id from crm.pagamentos g where g.produto_id=l.produto_id and g.status='recebido' and g.contato_id is not null) x) vendas
        from crm.lancamentos l join crm.produtos p on p.id=l.produto_id where l.produto_id = any(${ids}::uuid[]) order by l.data_hora desc nulls last`;
      return { itens };
    }
    case 'lancamento_salvar': {
      const a = await admin(req, 'lancamentos'); const [p] = await escopo(a, b.produto_id); const nome = str(b.nome, 120); if (nome.length < 2) throw new Erro('Informe o nome do lançamento.');
      const vagas = Math.max(0, Math.min(100000, Math.floor(Number(b.vagas) || 0))); const st = ['planejado', 'aberto', 'encerrado', 'cancelado'].includes(str(b.status, 12)) ? str(b.status, 12) : 'planejado';
      if (id) { await sql`update crm.lancamentos set nome=${nome}, data_hora=${dataIso(b.data_hora)}, vagas=${vagas}, grupo_url=${urlOk(b.grupo_url)}, status=${st} where id=${id} and produto_id=${p}`; }
      else await sql`insert into crm.lancamentos(produto_id,nome,data_hora,vagas,grupo_url,status) values (${p},${nome},${dataIso(b.data_hora)},${vagas},${urlOk(b.grupo_url)},${st})`;
      await audit(a, id ? 'editar' : 'criar', 'lancamento', id || null, null, { nome, vagas, st }); return { ok: true };
    }

    // ---------- Assinaturas e financeiro ----------
    case 'assinaturas': {
      const a = await admin(req, 'financeiro'); const ids = await escopo(a, b.produto_id); await sql`select crm.sync_os()`;
      const itens = await sql`select s.id, c.nome, c.whatsapp, p.nome produto, s.plano_codigo plano, s.valor::float valor, s.periodicidade, s.status, s.inicio_em, s.vencimento_em, s.cancelada_em
        from crm.assinaturas s join crm.contatos c on c.id=s.contato_id join crm.produtos p on p.id=s.produto_id where s.produto_id = any(${ids}::uuid[]) order by s.inicio_em desc limit 500`;
      return { itens };
    }
    case 'financeiro': {
      const a = await admin(req, 'financeiro'); const ids = await escopo(a, b.produto_id); await sql`select crm.sync_os()`;
      const [t] = await sql`select
        (select coalesce(sum(case when periodicidade='anual' then valor/12 else valor end),0)::float from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status='ativa') mrr,
        (select coalesce(sum(case when periodicidade='anual' then valor else valor*12 end),0)::float from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status='ativa') arr,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='recebido' and tipo='avulso') avulsas,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='recebido' and tipo='servico') servicos,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='recebido') recebido,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='pendente') pendente,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='vencido') vencido,
        (select coalesce(sum(valor),0)::float from crm.pagamentos where produto_id = any(${ids}::uuid[]) and status='estornado') estornos,
        (select count(*)::int from crm.assinaturas where produto_id = any(${ids}::uuid[]) and status='cancelada') cancelamentos`;
      const porProduto = await sql`select p.nome, coalesce(sum(g.valor) filter (where g.status='recebido'),0)::float recebido,
          (select coalesce(sum(case when s.periodicidade='anual' then s.valor/12 else s.valor end),0)::float from crm.assinaturas s where s.produto_id=p.id and s.status='ativa') mrr
        from crm.produtos p left join crm.pagamentos g on g.produto_id=p.id where p.id = any(${ids}::uuid[]) group by p.id, p.nome order by p.criado_em`;
      const pagamentos = await sql`select g.id, c.nome, p.nome produto, g.tipo, g.valor::float valor, g.status, g.vencimento, g.pago_em from crm.pagamentos g left join crm.contatos c on c.id=g.contato_id join crm.produtos p on p.id=g.produto_id where g.produto_id = any(${ids}::uuid[]) order by coalesce(g.pago_em, g.criado_em) desc limit 200`;
      return { totais: t, por_produto: porProduto, pagamentos };
    }

    // ---------- Marketing ----------
    case 'marketing': {
      const a = await admin(req, 'marketing'); const ids = await escopo(a, b.produto_id);
      const camp = await sql`select p.nome produto, coalesce(nullif(o.campanha,''),'(sem campanha)') campanha, coalesce(nullif(o.origem,''),'direto') origem, o.utm->>'utm_medium' meio,
          count(*)::int cadastros, count(*) filter (where e.tipo='ganha')::int conversoes,
          (select coalesce(sum(g.valor),0)::float from crm.pagamentos g where g.produto_id=o.produto_id and g.status='recebido' and g.contato_id = any(array_agg(o.contato_id))) receita,
          (select coalesce(sum(i.valor),0)::float from crm.investimentos i where i.produto_id=o.produto_id and i.campanha=o.campanha) investimento
        from crm.oportunidades o join crm.produtos p on p.id=o.produto_id left join crm.funis f on f.produto_id=o.produto_id left join crm.etapas e on e.funil_id=f.id and e.chave=o.etapa
        where o.produto_id = any(${ids}::uuid[]) group by p.nome, o.produto_id, o.campanha, o.origem, o.utm->>'utm_medium' order by 5 desc limit 100`;
      const cliques = await sql`select tipo, count(*)::int n from crm.eventos where produto_id = any(${ids}::uuid[]) and tipo like 'clique%' group by 1 order by 2 desc`;
      const invest = await sql`select i.id, p.nome produto, i.campanha, i.valor::float valor, i.inicio, i.fim, i.observacao from crm.investimentos i join crm.produtos p on p.id=i.produto_id where i.produto_id = any(${ids}::uuid[]) order by i.criado_em desc limit 100`;
      return { campanhas: camp.map((c) => ({ ...c, custo_por_interessado: c.investimento && c.cadastros ? c.investimento / c.cadastros : null, cac: c.investimento && c.conversoes ? c.investimento / c.conversoes : null, roi: c.investimento ? (c.receita - c.investimento) / c.investimento : null })), cliques, investimentos: invest };
    }
    case 'investimento_salvar': {
      const a = await admin(req, 'marketing'); const [p] = await escopo(a, b.produto_id); const camp = str(b.campanha, 120); const v = num(b.valor);
      if (!camp || v === null) throw new Erro('Informe a campanha e um valor válido.');
      await sql`insert into crm.investimentos(produto_id,campanha,valor,inicio,fim,observacao,criado_por) values (${p},${camp},${v},${str(b.inicio, 10) || null},${str(b.fim, 10) || null},${str(b.observacao, 300) || null},${a.user_id})`;
      await audit(a, 'criar', 'investimento', null, null, { camp, v }); return { ok: true };
    }

    // ---------- Integrações ----------
    case 'integracoes': {
      const a = await admin(req, 'integracoes'); const ids = await escopo(a, b.produto_id);
      const itens = await sql`select i.id, i.slug, i.nome, i.dominio, i.tipo, i.descricao, i.ativo, i.interna, i.chave_prefixo, i.chave_gerada_em, i.chave_revogada_em, i.ultimo_uso_em, p.id produto_id, p.nome produto, p.slug produto_slug,
          (select count(*)::int from crm.integracao_log l where l.integracao_id=i.id and l.status='erro' and l.criado_em > now() - interval '7 days') erros_7d
        from crm.integracoes i join crm.produtos p on p.id=i.produto_id where i.produto_id = any(${ids}::uuid[]) order by i.criado_em`;
      return { itens, api: `${URL_}/functions/v1/crm-api/v1` };
    }
    case 'integracao_salvar': {
      const a = await admin(req, 'integracoes'); const [p] = await escopo(a, b.produto_id); const nome = str(b.nome, 120); if (nome.length < 2) throw new Erro('Informe o nome da integração.');
      const dom = str(b.dominio, 120).toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, ''); if (dom && !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(dom)) throw new Erro('Domínio de origem inválido (ex.: meusite.com.br).');
      const tipo = ['pagina_vendas', 'sistema', 'aplicativo', 'outro'].includes(str(b.tipo, 20)) ? str(b.tipo, 20) : 'pagina_vendas';
      if (id) { await sql`update crm.integracoes set nome=${nome}, dominio=${dom || null}, tipo=${tipo}, descricao=${str(b.descricao, 500) || null} where id=${id} and produto_id=${p}`; await audit(a, 'editar', 'integracao', id, null, { nome }); return { ok: true }; }
      const [pr] = await sql`select slug from crm.produtos where id=${p}`;
      const slug = `${pr.slug}-${Math.random().toString(36).slice(2, 7)}`.slice(0, 60);
      const [n] = await sql`insert into crm.integracoes(slug,nome,produto_id,dominio,tipo,descricao,ativo) values (${slug},${nome},${p},${dom || null},${tipo},${str(b.descricao, 500) || null},${b.ativo !== false}) returning id`;
      await audit(a, 'criar', 'integracao', n.id, null, { nome, produto: p }); return { ok: true, id: n.id };
    }
    case 'integracao_chave': {   // gera ou troca a chave; o valor é mostrado UMA vez e só o hash é guardado
      const a = await admin(req, 'integracoes'); if (!id) throw new Erro('Integração inválida');
      const [i] = await sql`select produto_id, interna from crm.integracoes where id=${id}`; if (!i) throw new Erro('Integração não encontrada', 404); await escopo(a, i.produto_id);
      if (i.interna) throw new Erro('Integração interna: não usa chave de API.');
      const chave = 'nnk_' + [...crypto.getRandomValues(new Uint8Array(20))].map((x) => x.toString(16).padStart(2, '0')).join('');
      await sql`update crm.integracoes set chave_hash=${await sha(chave)}, chave_prefixo=${chave.slice(0, 8) + '…' + chave.slice(-4)}, chave_gerada_em=now(), chave_revogada_em=null where id=${id}`;
      await audit(a, 'gerar_chave', 'integracao', id, null, null); return { chave };
    }
    case 'integracao_revogar': {
      const a = await admin(req, 'integracoes'); if (!id) throw new Erro('Integração inválida');
      const [i] = await sql`select produto_id from crm.integracoes where id=${id}`; if (!i) throw new Erro('Integração não encontrada', 404); await escopo(a, i.produto_id);
      await sql`update crm.integracoes set chave_revogada_em=now() where id=${id}`; await audit(a, 'revogar_chave', 'integracao', id, null, null); return { ok: true };
    }
    case 'integracao_ativar': {
      const a = await admin(req, 'integracoes'); if (!id) throw new Erro('Integração inválida');
      const [i] = await sql`select produto_id, interna from crm.integracoes where id=${id}`; if (!i) throw new Erro('Integração não encontrada', 404); await escopo(a, i.produto_id);
      if (i.interna && b.ativo === false) throw new Error('A integração interna da página de vendas não pode ser desativada.');
      await sql`update crm.integracoes set ativo=${b.ativo === true} where id=${id}`; await audit(a, b.ativo === true ? 'ativar' : 'desativar', 'integracao', id, null, null); return { ok: true };
    }
    case 'integracao_testar': {   // testa a chave de fora para dentro (sem Origin de navegador); só confirma se a chave pertence a ESTA integração
      const a = await admin(req, 'integracoes'); if (!id) throw new Erro('Integração inválida');
      const [i] = await sql`select i.produto_id, i.nome, p.slug from crm.integracoes i join crm.produtos p on p.id=i.produto_id where i.id=${id}`; if (!i) throw new Erro('Integração não encontrada', 404); await escopo(a, i.produto_id);
      const chave = str(b.chave, 80); if (!/^nnk_[0-9a-f]{40}$/.test(chave)) return { ok: false, erro: 'Formato de chave inválido.' };
      const r = await fetch(`${URL_}/functions/v1/crm-api/v1/ping`, { method: 'POST', headers: { 'x-api-key': chave, 'Content-Type': 'application/json' }, body: '{}' });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, erro: j.erro ?? 'Falha na conexão.' };
      if (j.integracao !== i.nome || j.produto?.slug !== i.slug) return { ok: false, erro: 'Esta chave pertence a outra integração.' };
      return { ok: true, produto: j.produto };
    }
    case 'integracao_log': {
      const a = await admin(req, 'integracoes'); if (!id) throw new Erro('Integração inválida');
      const [i] = await sql`select produto_id from crm.integracoes where id=${id}`; if (!i) throw new Erro('Integração não encontrada', 404); await escopo(a, i.produto_id);
      return { itens: await sql`select evento, status, erro, id_externo, criado_em from crm.integracao_log where integracao_id=${id} order by criado_em desc limit 100` };
    }

    // ---------- Relatórios ----------
    case 'relatorio': {
      const a = await admin(req, 'relatorios'); const ids = await escopo(a, b.produto_id); const tipo = str(b.tipo, 20);
      if (b.csv === true) await admin(req, 'exportar');
      let linhas: Record<string, unknown>[] = [];
      if (tipo === 'clientes') linhas = await sql`select c.nome, c.whatsapp, c.email, c.empresa, c.cidade, c.uf, c.cadastrado_em, p.nome produto, o.etapa, o.plano_codigo plano, o.valor::float valor, o.origem, o.campanha from crm.contatos c join crm.oportunidades o on o.contato_id=c.id join crm.produtos p on p.id=o.produto_id where o.produto_id = any(${ids}::uuid[]) and c.descadastrado_em is null order by c.cadastrado_em desc limit 5000`;
      else if (tipo === 'vendas') linhas = await sql`select p.nome produto, c.nome cliente, g.tipo, g.valor::float valor, g.status, g.pago_em from crm.pagamentos g join crm.produtos p on p.id=g.produto_id left join crm.contatos c on c.id=g.contato_id where g.produto_id = any(${ids}::uuid[]) order by g.criado_em desc limit 5000`;
      else if (tipo === 'assinaturas') linhas = await sql`select p.nome produto, c.nome cliente, s.plano_codigo plano, s.valor::float valor, s.status, s.inicio_em, s.vencimento_em from crm.assinaturas s join crm.produtos p on p.id=s.produto_id join crm.contatos c on c.id=s.contato_id where s.produto_id = any(${ids}::uuid[]) order by s.inicio_em desc limit 5000`;
      else throw new Erro('Tipo de relatório inválido.');
      if (b.csv === true) await audit(a, 'exportar', 'relatorio', null, null, { tipo, linhas: linhas.length });
      return { linhas };
    }

    // ---------- Equipe ----------
    case 'equipe': {
      await admin(req, 'usuarios');
      return { usuarios: await sql`select user_id,nome,email,papel,permissoes,ativo,criado_em,produtos,so_proprias from crm.usuarios order by criado_em`, produtos: await sql`select id, nome from crm.produtos order by criado_em`, perms: PERMS };
    }
    case 'equipe_criar': {
      const a = await admin(req, 'usuarios');
      const email = str(b.email, 200).toLowerCase(); const nome = str(b.nome, 120); const senha = typeof b.senha === 'string' ? b.senha : '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Erro('E-mail inválido.'); if (nome.length < 2) throw new Erro('Informe o nome.'); if (senha.length < 10) throw new Erro('A senha precisa ter ao menos 10 caracteres.');
      const perms = (Array.isArray(b.permissoes) ? b.permissoes : []).filter((p) => PERMS.includes(p as string)) as string[]; if (!perms.includes('ver')) perms.unshift('ver');
      const prods = (Array.isArray(b.produtos) ? b.produtos : []).filter((x) => typeof x === 'string' && UUID.test(x as string)) as string[];
      const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: { Authorization: `Bearer ${SRK}`, apikey: SRK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { crm: true } }) });
      const u = await r.json();
      if (!r.ok) throw new Erro(/already|registered|exists/i.test(JSON.stringify(u)) ? 'Este e-mail já possui uma conta. Use outro e-mail para o acesso ao CRM.' : 'Não foi possível criar o usuário.');
      await sql`insert into crm.usuarios(user_id,nome,email,papel,permissoes,criada_pelo_crm,criado_por,produtos,so_proprias) values (${u.id},${nome},${email},'atendente',${perms},true,${a.user_id},${prods},${b.so_proprias === true})`;
      await audit(a, 'criar', 'usuario', u.id, null, { email, nome, permissoes: perms, produtos: prods }); return { ok: true };
    }
    case 'equipe_editar': {
      const a = await admin(req, 'usuarios'); const alvo = uid(b.user_id); if (!alvo) throw new Erro('Usuário inválido');
      const [antes] = await sql`select nome,papel,permissoes,ativo,produtos,so_proprias from crm.usuarios where user_id=${alvo}`; if (!antes) throw new Erro('Usuário não encontrado', 404);
      if (antes.papel === 'admin' && b.ativo === false) throw new Erro('O administrador principal não pode ser desativado.');
      const perms = Array.isArray(b.permissoes) ? (b.permissoes.filter((p) => PERMS.includes(p as string)) as string[]) : antes.permissoes;
      const prods = Array.isArray(b.produtos) ? (b.produtos.filter((x) => typeof x === 'string' && UUID.test(x as string)) as string[]) : antes.produtos;
      const ativo = b.ativo === undefined ? antes.ativo : b.ativo === true; const so = b.so_proprias === undefined ? antes.so_proprias : b.so_proprias === true;
      await sql`update crm.usuarios set permissoes=${perms}, ativo=${ativo}, produtos=${prods}, so_proprias=${so} where user_id=${alvo}`;
      await audit(a, 'editar', 'usuario', alvo, antes, { permissoes: perms, ativo, produtos: prods, so_proprias: so }); return { ok: true };
    }
    case 'config': {
      const a = await admin(req, 'usuarios');
      const [r] = await sql`select (select count(*)::int from crm.contatos) contatos, (select count(*)::int from crm.oportunidades) negociacoes, (select count(*)::int from crm.produtos) produtos, (select count(*)::int from crm.integracoes) integracoes,
        (select string_agg(distinct table_schema, ', ') from information_schema.tables where table_schema like 'crm_bkp_%') backups`;
      return { ...r, politica: 'Dados de clientes são usados apenas para o produto em que o consentimento foi dado. Pedidos de exclusão e descadastro são respeitados.', usuario: a.nome };
    }
  }
  throw new Erro('Ação inválida', 404);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método inválido' }, 405);
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    return json(await adm(str(b.acao, 40), b, req));
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.msg }, e.status);
    if (e instanceof Error && e.message && !(e as { code?: string }).code) return json({ erro: e.message }, 400);
    console.error('crm-central', e);
    return json({ erro: 'Erro interno. Tente novamente.' }, 500);
  }
});
