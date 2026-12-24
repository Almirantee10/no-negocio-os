// CRM da página de vendas. Tudo passa por aqui: o schema `crm` não é exposto pela API REST.
// Rotas públicas (visitante): visita, evento, cadastrar, atualizar, descadastrar, excluir_meus_dados.
// Rotas administrativas: exigem JWT de um usuário ativo em crm.usuarios e a permissão da ação (validado aqui, no servidor).
import postgres from 'npm:postgres@3.4.4';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false, idle_timeout: 20 });
const URL_ = Deno.env.get('SUPABASE_URL')!;
const SRK = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const ANON = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
const POLITICA = '2026-12';
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Erro extends Error { constructor(public msg: string, public status = 400) { super(msg); } }

const STATUS = ['novo', 'aguardando_contato', 'contato_realizado', 'interessado', 'no_grupo', 'aguardando_lancamento', 'em_negociacao', 'assinatura_realizada', 'sem_interesse'];
const PERMS = ['ver', 'editar', 'atender', 'movimentar', 'exportar', 'relatorios', 'usuarios'];
const VAGAS_TOTAL = 50;
const EVENTOS = ['abriu_janela', 'fechou_janela', 'clique_grupo', 'clique_sistema', 'clique_whatsapp', 'plano_pro', 'plano_master', 'clique_contratar', 'cadastro_visto'];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
function foneNorm(v: unknown): string {
  let d = String(v ?? '').replace(/\D/g, '');
  d = d.replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  if (!/^55[1-9][1-9]9[0-9]{8}$/.test(d)) throw new Erro('Informe um WhatsApp válido com DDD, por exemplo (63) 99999-0000.');
  return d;
}
async function sha(t: string) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}
const novoToken = () => [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
function utmDe(v: unknown) {
  const o: Record<string, string> = {};
  if (v && typeof v === 'object') for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'ref']) { const x = str((v as Record<string, unknown>)[k], 200); if (x) o[k] = x; }
  return o;
}
async function limite(chave: string, max: number) {
  const j = new Date(); j.setMinutes(0, 0, 0);
  const [r] = await sql`insert into crm.limites(chave,janela) values (${chave},${j.toISOString()}) on conflict (chave,janela) do update set qtd = crm.limites.qtd + 1 returning qtd`;
  if (r.qtd > max) throw new Erro('Muitas tentativas. Aguarde um pouco e tente novamente.', 429);
}

type Adm = { user_id: string; nome: string; papel: string; permissoes: string[] };
async function admin(req: Request, perm?: string): Promise<Adm> {
  const auth = req.headers.get('authorization') ?? '';
  if (!auth.startsWith('Bearer ')) throw new Erro('Não autorizado', 401);
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { Authorization: auth, apikey: ANON || SRK } });
  if (!r.ok) throw new Erro('Sessão inválida', 401);
  const u = await r.json();
  const [m] = await sql`select user_id, nome, papel, permissoes, ativo from crm.usuarios where user_id = ${u.id}`;
  if (!m || !m.ativo) throw new Erro('Sem acesso ao CRM', 403);
  const permissoes: string[] = m.papel === 'admin' ? PERMS : m.permissoes;
  if (perm && !permissoes.includes(perm)) throw new Erro('Você não tem permissão para esta ação', 403);
  return { user_id: m.user_id, nome: m.nome, papel: m.papel, permissoes };
}
const audit = (a: Adm, acao: string, entidade: string, id: string | null, antes: unknown, depois: unknown) =>
  sql`insert into crm.auditoria(usuario_id,usuario_nome,acao,entidade,entidade_id,antes,depois) values (${a.user_id},${a.nome},${acao},${entidade},${id},${antes ? sql.json(antes as never) : null},${depois ? sql.json(depois as never) : null})`;

// ---------- Visitante ----------
async function contatoPorToken(token: unknown) {
  const t = str(token, 100);
  if (t.length < 32) return null;
  const [c] = await sql`select * from crm.contatos where token_hash = ${await sha(t)} and solicitou_exclusao_em is null`;
  return c ?? null;
}
async function pub(acao: string, b: Record<string, unknown>, ip: string) {
  const vid = typeof b.vid === 'string' && UUID.test(b.vid) ? b.vid : null;
  switch (acao) {
    case 'visita': {
      await limite(`v:${ip}`, 200);
      const utm = utmDe(b.utm); const origem = str(b.origem, 120) || utm.utm_source || null;
      const c = await contatoPorToken(b.token);
      if (vid) {
        await sql`insert into crm.visitantes(id,utm,origem,ip_hash,contato_id) values (${vid},${sql.json(utm)},${origem},${ip},${c?.id ?? null})
          on conflict (id) do update set ultima_visita_em = now(), visitas = crm.visitantes.visitas + 1, contato_id = coalesce(${c?.id ?? null}, crm.visitantes.contato_id)`;
        await sql`insert into crm.eventos(visitante_id,contato_id,tipo,detalhes) select ${vid},${c?.id ?? null},'visita',${sql.json({ origem })} where not exists (select 1 from crm.eventos where visitante_id=${vid} and tipo='visita' and criado_em > now() - interval '30 minutes')`;
      }
      if (c) {
        await sql`update crm.contatos set ultima_visita_em = now() where id = ${c.id}`;
        return { reconhecido: true, primeiro_nome: c.nome.split(' ')[0], grupo_clicado: !!c.clique_grupo_em };
      }
      return { reconhecido: false };
    }
    case 'evento': {
      await limite(`e:${ip}`, 400);
      const tipo = str(b.tipo, 40); if (!EVENTOS.includes(tipo)) throw new Erro('Evento inválido');
      const c = await contatoPorToken(b.token);
      const det = { local: str((b.detalhes as Record<string, unknown>)?.local, 60) || undefined, plano: str((b.detalhes as Record<string, unknown>)?.plano, 10) || undefined };
      await sql`insert into crm.eventos(visitante_id,contato_id,tipo,detalhes) values (${vid},${c?.id ?? null},${tipo},${sql.json(det)})`;
      if (c) {
        if (tipo === 'clique_grupo') await sql`update crm.contatos set clique_grupo_em = now(), cliques_grupo = cliques_grupo + 1, atualizado_em = now() where id = ${c.id}`;
        if (tipo === 'clique_sistema' || tipo === 'clique_contratar') await sql`update crm.contatos set clique_sistema_em = now(), atualizado_em = now() where id = ${c.id}`;
        if (tipo === 'clique_whatsapp') await sql`update crm.contatos set clique_whatsapp_em = now(), atualizado_em = now() where id = ${c.id}`;
        if (tipo === 'plano_pro' || tipo === 'plano_master') await sql`update crm.contatos set plano_interesse = ${tipo.slice(6)}, atualizado_em = now() where id = ${c.id}`;
      }
      return { ok: true };
    }
    case 'vagas': {
      await limite(`vg:${ip}`, 120);
      // Vaga ocupada = empresa que contratou E teve o pagamento confirmado (contratada_em só é gravado pelo webhook do Asaas).
      const [v] = await sql`select count(*)::int n from public.assinaturas where contratada_em is not null and status not in ('cortesia','liberada_manual')`;
      return { total: VAGAS_TOTAL, ocupadas: v.n, completa: v.n >= VAGAS_TOTAL };
    }
    case 'lista_espera': {
      await limite(`w:${ip}`, 20);
      const c = await contatoPorToken(b.token); if (!c) throw new Erro('Cadastro não encontrado.', 404);
      await sql`update crm.contatos set lista_espera_em = coalesce(lista_espera_em, now()), atualizado_em = now() where id = ${c.id}`;
      if (!c.lista_espera_em) await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome) values (${c.id},'sistema','Entrou na lista de espera da próxima abertura de vagas.','Sistema')`;
      return { ok: true };
    }
    case 'cadastrar': {
      if (str(b.empresa_site, 100)) return { ok: true, token: novoToken(), nome: 'Visitante' }; // honeypot: finge sucesso, não grava
      if (Number(b.t) < 1500) throw new Erro('Não foi possível concluir. Tente novamente.', 400); // preenchido rápido demais = robô
      await limite(`c:${ip}`, 6);
      const nome = str(b.nome, 120).replace(/\s+/g, ' ');
      if (nome.length < 2 || !/\p{L}/u.test(nome)) throw new Erro('Informe seu nome.');
      const fone = foneNorm(b.whatsapp);
      if (b.consentimento !== true) throw new Erro('Para receber nossas novidades, é necessário autorizar o contato.');
      const utm = utmDe(b.utm); const origem = str(b.origem, 120) || utm.utm_source || 'direto';
      const campanha = utm.utm_campaign ?? null;
      let plano: string | null = null;
      if (vid) { const [p] = await sql`select tipo from crm.eventos where visitante_id=${vid} and tipo in ('plano_pro','plano_master') order by criado_em desc limit 1`; plano = p ? p.tipo.slice(6) : null; }
      const [vis] = vid ? await sql`select primeira_visita_em, ultima_visita_em from crm.visitantes where id=${vid}` : [];
      const token = novoToken(); const th = await sha(token);
      const [c] = await sql`insert into crm.contatos(nome,whatsapp,origem,campanha,utm,plano_interesse,consentimento_comercial,consentimento_em,politica_versao,token_hash,visitante_id,primeira_visita_em,ultima_visita_em,status)
        values (${nome},${fone},${origem},${campanha},${sql.json(utm)},${plano},true,now(),${POLITICA},${th},${vid},${vis?.primeira_visita_em ?? null},now(),'novo')
        on conflict (whatsapp) do update set token_hash = ${th}, ultima_visita_em = now(), consentimento_comercial = true, consentimento_em = coalesce(crm.contatos.consentimento_em, now()),
          descadastrado_em = null, atualizado_em = now(), plano_interesse = coalesce(crm.contatos.plano_interesse, ${plano}),
          visitante_id = coalesce(crm.contatos.visitante_id, ${vid})
        returning id, nome, (xmax = 0) as novo`;
      if (vid) await sql`update crm.visitantes set contato_id = ${c.id} where id = ${vid}`;
      await sql`insert into crm.eventos(visitante_id,contato_id,tipo,detalhes) values (${vid},${c.id},${c.novo ? 'cadastro' : 'recadastro'},${sql.json({ origem })})`;
      if (c.novo) await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome) values (${c.id},'sistema',${'Cadastro realizado na página de vendas (origem: ' + origem + ').'},'Sistema')`;
      return { ok: true, token, nome: c.nome, novo: c.novo };
    }
    case 'atualizar': {
      await limite(`a:${ip}`, 20);
      const c = await contatoPorToken(b.token); if (!c) throw new Erro('Cadastro não encontrado neste aparelho.', 404);
      const nome = str(b.nome, 120) || c.nome; const fone = b.whatsapp ? foneNorm(b.whatsapp) : c.whatsapp;
      if (fone !== c.whatsapp) { const [d] = await sql`select 1 from crm.contatos where whatsapp=${fone}`; if (d) throw new Erro('Este WhatsApp já está cadastrado.'); }
      await sql`update crm.contatos set nome=${nome}, whatsapp=${fone}, atualizado_em=now() where id=${c.id}`;
      await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome) values (${c.id},'sistema','O próprio contato atualizou seus dados.','Sistema')`;
      return { ok: true, nome };
    }
    case 'descadastrar': {
      const c = await contatoPorToken(b.token); if (!c) throw new Erro('Cadastro não encontrado neste aparelho.', 404);
      await sql`update crm.contatos set descadastrado_em=now(), consentimento_comercial=false, atualizado_em=now() where id=${c.id}`;
      await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome) values (${c.id},'sistema','Contato pediu para não receber mais mensagens.','Sistema')`;
      return { ok: true };
    }
    case 'excluir_meus_dados': {
      const c = await contatoPorToken(b.token); if (!c) throw new Erro('Cadastro não encontrado neste aparelho.', 404);
      await sql`delete from crm.contatos where id=${c.id}`;
      await sql`insert into crm.auditoria(usuario_nome,acao,entidade,entidade_id) values ('Titular (LGPD)','exclusao_pelo_titular','contato',${c.id})`;
      return { ok: true };
    }
  }
  throw new Erro('Ação inválida', 404);
}

// ---------- Administração ----------
const COLS = sql`id,nome,whatsapp,status,ordem,origem,campanha,utm,plano_interesse,responsavel_id,observacoes,proximo_contato,cadastrado_em,primeira_visita_em,ultima_visita_em,clique_grupo_em,cliques_grupo,clique_sistema_em,clique_whatsapp_em,grupo_confirmado,assinatura_confirmada,manual,descadastrado_em,consentimento_comercial`;

function filtros(b: Record<string, unknown>) {
  const w = [sql`true`];
  const q = str(b.q, 80); if (q) { const d = q.replace(/\D/g, ''); w.push(d.length >= 3 ? sql`(nome ilike ${'%' + q + '%'} or whatsapp like ${'%' + d + '%'})` : sql`nome ilike ${'%' + q + '%'}`); }
  if (STATUS.includes(str(b.status, 40))) w.push(sql`status = ${str(b.status, 40)}`);
  if (str(b.campanha, 120)) w.push(sql`campanha = ${str(b.campanha, 120)}`);
  if (['pro', 'master'].includes(str(b.plano, 10))) w.push(sql`plano_interesse = ${str(b.plano, 10)}`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str(b.de, 10))) w.push(sql`cadastrado_em >= ${str(b.de, 10)}::date`);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str(b.ate, 10))) w.push(sql`cadastrado_em < (${str(b.ate, 10)}::date + 1)`);
  return w.reduce((a, x) => sql`${a} and ${x}`);
}
function csv(rows: Record<string, unknown>[]) {
  const cab = ['nome', 'whatsapp', 'status', 'origem', 'campanha', 'plano_interesse', 'cadastrado_em', 'ultima_visita_em', 'clique_grupo_em', 'proximo_contato', 'observacoes'];
  const esc = (v: unknown) => { let s = v == null ? '' : v instanceof Date ? v.toISOString() : String(v); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
  return '\ufeff' + [cab.join(';'), ...rows.map((r) => cab.map((k) => esc(r[k])).join(';'))].join('\r\n');
}

async function adm(acao: string, b: Record<string, unknown>, req: Request) {
  const id = typeof b.id === 'string' && UUID.test(b.id) ? b.id : '';
  switch (acao) {
    case 'eu': { const a = await admin(req); return { ...a }; }
    case 'dashboard': {
      await admin(req, 'relatorios');
      const [t] = await sql`select
        (select count(*) from crm.visitantes)::int visitantes,
        (select count(*) from crm.contatos)::int contatos,
        (select count(*) from crm.contatos where cadastrado_em >= (now() at time zone 'America/Sao_Paulo')::date at time zone 'America/Sao_Paulo')::int hoje,
        (select count(*) from crm.contatos where cadastrado_em >= now() - interval '7 days')::int d7,
        (select count(*) from crm.contatos where cadastrado_em >= now() - interval '30 days')::int d30,
        (select count(*) from crm.contatos where clique_grupo_em is not null)::int cliques_grupo,
        (select count(*) from crm.contatos where plano_interesse='pro')::int pro,
        (select count(*) from crm.contatos where plano_interesse='master')::int master,
        (select count(*) from crm.contatos where status in ('novo','aguardando_contato'))::int aguardando,
        (select count(*) from crm.contatos where status='em_negociacao')::int negociacao,
        (select count(*) from crm.contatos where status='assinatura_realizada')::int convertidos,
        (select count(*) from crm.contatos where status in ('no_grupo','aguardando_lancamento','em_negociacao','assinatura_realizada'))::int no_grupo,
        (select count(*) from crm.contatos where lista_espera_em is not null)::int lista_espera,
        (select count(*) from public.assinaturas where contratada_em is not null and status not in ('cortesia','liberada_manual'))::int assinaturas_confirmadas,
        (select count(*) from crm.tarefas where concluida_em is null and vencimento < now())::int tarefas_atrasadas`;
      const serie = await sql`select to_char(d,'YYYY-MM-DD') dia, coalesce(n,0)::int n from generate_series((now() at time zone 'America/Sao_Paulo')::date - 29, (now() at time zone 'America/Sao_Paulo')::date, '1 day') d
        left join (select (cadastrado_em at time zone 'America/Sao_Paulo')::date dia, count(*) n from crm.contatos group by 1) x on x.dia = d::date order by d`;
      const origens = await sql`select coalesce(origem,'direto') origem, count(*)::int n from crm.contatos group by 1 order by n desc limit 8`;
      const porStatus = await sql`select status, count(*)::int n from crm.contatos group by 1`;
      return { totais: { ...t, vagas_total: VAGAS_TOTAL }, serie, origens, porStatus, conversao_visitantes: t.visitantes ? t.contatos / t.visitantes : null, conversao_comercial: t.contatos ? t.convertidos / t.contatos : null };
    }
    case 'listar': {
      await admin(req, 'ver');
      const ord = b.ordem === 'asc' ? sql`asc` : sql`desc`;
      const rows = await sql`select ${COLS} from crm.contatos where ${filtros(b)} order by cadastrado_em ${ord} limit 1000`;
      const dup = await sql`select whatsapp from crm.contatos where right(whatsapp,8) in (select right(whatsapp,8) from crm.contatos group by 1 having count(*) > 1)`;
      const dupNomes = await sql`select lower(nome) n from crm.contatos group by 1 having count(*) > 1`;
      const campanhas = await sql`select distinct campanha from crm.contatos where campanha is not null order by 1`;
      const usuarios = await sql`select user_id, nome from crm.usuarios where ativo order by nome`;
      return { contatos: rows, duplicados: { fones: dup.map((d) => d.whatsapp), nomes: dupNomes.map((d) => d.n) }, campanhas: campanhas.map((c) => c.campanha), usuarios };
    }
    case 'kanban': {
      await admin(req, 'ver');
      return { contatos: await sql`select ${COLS} from crm.contatos where status <> 'sem_interesse' or atualizado_em > now() - interval '60 days' order by ordem desc limit 1500` };
    }
    case 'contato': {
      await admin(req, 'ver'); if (!id) throw new Erro('Contato inválido');
      const [c] = await sql`select ${COLS} from crm.contatos where id=${id}`; if (!c) throw new Erro('Contato não encontrado', 404);
      const interacoes = await sql`select id, tipo, texto, usuario_nome, criado_em from crm.interacoes where contato_id=${id} order by criado_em desc limit 200`;
      const tarefas = await sql`select id,titulo,descricao,vencimento,concluida_em,criado_em from crm.tarefas where contato_id=${id} order by concluida_em nulls first, vencimento nulls last`;
      const eventos = await sql`select tipo, detalhes, criado_em from crm.eventos where contato_id=${id} order by criado_em desc limit 60`;
      return { contato: c, interacoes, tarefas, eventos };
    }
    case 'criar_contato': {
      const a = await admin(req, 'editar');
      const nome = str(b.nome, 120); if (nome.length < 2) throw new Erro('Informe o nome.');
      const fone = foneNorm(b.whatsapp);
      const [d] = await sql`select id,nome from crm.contatos where whatsapp=${fone}`; if (d) throw new Erro(`Já existe um contato com este WhatsApp (${d.nome}).`);
      const plano = ['pro', 'master'].includes(str(b.plano, 10)) ? str(b.plano, 10) : null;
      const [c] = await sql`insert into crm.contatos(nome,whatsapp,origem,plano_interesse,observacoes,manual,responsavel_id,consentimento_comercial) values (${nome},${fone},${str(b.origem, 120) || 'cadastro manual'},${plano},${str(b.observacoes, 4000) || null},true,${a.user_id},false) returning id`;
      await audit(a, 'criar', 'contato', c.id, null, { nome, whatsapp: fone });
      return { id: c.id };
    }
    case 'editar_contato': {
      const a = await admin(req, 'editar'); if (!id) throw new Erro('Contato inválido');
      const [antes] = await sql`select nome,whatsapp,plano_interesse,observacoes,proximo_contato,responsavel_id,grupo_confirmado,assinatura_confirmada from crm.contatos where id=${id}`; if (!antes) throw new Erro('Contato não encontrado', 404);
      const nome = b.nome !== undefined ? str(b.nome, 120) : antes.nome; if (nome.length < 2) throw new Erro('Informe o nome.');
      const fone = b.whatsapp !== undefined ? foneNorm(b.whatsapp) : antes.whatsapp;
      if (fone !== antes.whatsapp) { const [d] = await sql`select 1 from crm.contatos where whatsapp=${fone} and id<>${id}`; if (d) throw new Erro('Este WhatsApp já existe em outro contato.'); }
      const plano = b.plano_interesse === undefined ? antes.plano_interesse : (['pro', 'master'].includes(str(b.plano_interesse, 10)) ? str(b.plano_interesse, 10) : null);
      const obs = b.observacoes === undefined ? antes.observacoes : (str(b.observacoes, 4000) || null);
      const prox = b.proximo_contato === undefined ? antes.proximo_contato : (b.proximo_contato ? new Date(String(b.proximo_contato)) : null);
      if (prox && isNaN(+prox)) throw new Erro('Data inválida');
      const resp = b.responsavel_id === undefined ? antes.responsavel_id : (typeof b.responsavel_id === 'string' && UUID.test(b.responsavel_id) ? b.responsavel_id : null);
      const grupo = b.grupo_confirmado === undefined ? antes.grupo_confirmado : b.grupo_confirmado === true;
      const assin = b.assinatura_confirmada === undefined ? antes.assinatura_confirmada : b.assinatura_confirmada === true;
      await sql`update crm.contatos set nome=${nome},whatsapp=${fone},plano_interesse=${plano},observacoes=${obs},proximo_contato=${prox},responsavel_id=${resp},grupo_confirmado=${grupo},assinatura_confirmada=${assin},atualizado_em=now() where id=${id}`;
      await audit(a, 'editar', 'contato', id, antes, { nome, whatsapp: fone, plano_interesse: plano, observacoes: obs, proximo_contato: prox, responsavel_id: resp, grupo_confirmado: grupo, assinatura_confirmada: assin });
      return { ok: true };
    }
    case 'mover': {
      const a = await admin(req, 'movimentar'); if (!id) throw new Erro('Contato inválido');
      const st = str(b.status, 40); if (!STATUS.includes(st)) throw new Erro('Etapa inválida');
      const [antes] = await sql`select status from crm.contatos where id=${id}`; if (!antes) throw new Erro('Contato não encontrado', 404);
      const ordem = Number.isFinite(Number(b.ordem)) ? Number(b.ordem) : Date.now() / 1000;
      // Entrada no grupo / assinatura só se confirmadas manualmente por quem move o cartão.
      await sql`update crm.contatos set status=${st}, ordem=${ordem}, grupo_confirmado = grupo_confirmado or ${st === 'no_grupo'}, assinatura_confirmada = assinatura_confirmada or ${st === 'assinatura_realizada'}, atualizado_em=now() where id=${id}`;
      if (antes.status !== st) {
        await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_id,usuario_nome) values (${id},'status',${`Etapa alterada: ${antes.status} → ${st}`},${a.user_id},${a.nome})`;
        await audit(a, 'mover', 'contato', id, { status: antes.status }, { status: st });
      }
      return { ok: true };
    }
    case 'excluir': {
      const a = await admin(req, 'editar'); if (a.papel !== 'admin') throw new Erro('Somente administradores excluem registros', 403);
      if (!id) throw new Erro('Contato inválido');
      const [antes] = await sql`select nome,whatsapp from crm.contatos where id=${id}`; if (!antes) throw new Erro('Contato não encontrado', 404);
      await sql`delete from crm.contatos where id=${id}`;
      await audit(a, 'excluir', 'contato', id, antes, null);
      return { ok: true };
    }
    case 'interacao': {
      const a = await admin(req, 'atender'); if (!id) throw new Erro('Contato inválido');
      const texto = str(b.texto, 4000); if (!texto) throw new Erro('Escreva a anotação.');
      const tipo = b.tipo === 'contato' ? 'contato' : 'nota';
      await sql`insert into crm.interacoes(contato_id,tipo,texto,usuario_id,usuario_nome) values (${id},${tipo},${texto},${a.user_id},${a.nome})`;
      await audit(a, 'interacao', 'contato', id, null, { tipo });
      return { ok: true };
    }
    case 'tarefa_criar': {
      const a = await admin(req, 'atender'); if (!id) throw new Erro('Contato inválido');
      const titulo = str(b.titulo, 200); if (titulo.length < 2) throw new Erro('Informe o título da tarefa.');
      const venc = b.vencimento ? new Date(String(b.vencimento)) : null; if (venc && isNaN(+venc)) throw new Erro('Data inválida');
      const [t] = await sql`insert into crm.tarefas(contato_id,titulo,descricao,vencimento,responsavel_id,criado_por) values (${id},${titulo},${str(b.descricao, 1000) || null},${venc},${a.user_id},${a.user_id}) returning id`;
      await audit(a, 'criar', 'tarefa', t.id, null, { titulo, contato_id: id });
      return { id: t.id };
    }
    case 'tarefa_concluir': {
      const a = await admin(req, 'atender'); const tid = typeof b.tarefa_id === 'string' && UUID.test(b.tarefa_id) ? b.tarefa_id : ''; if (!tid) throw new Erro('Tarefa inválida');
      await sql`update crm.tarefas set concluida_em = ${b.concluida === false ? null : sql`now()`} where id=${tid}`;
      await audit(a, b.concluida === false ? 'reabrir' : 'concluir', 'tarefa', tid, null, null);
      return { ok: true };
    }
    case 'tarefas': {
      await admin(req, 'ver');
      return { tarefas: await sql`select t.id,t.titulo,t.vencimento,t.concluida_em,t.contato_id,c.nome contato_nome,c.whatsapp from crm.tarefas t join crm.contatos c on c.id=t.contato_id order by (t.concluida_em is not null), t.vencimento nulls last limit 500` };
    }
    case 'exportar': {
      const a = await admin(req, 'exportar');
      const rows = await sql`select * from crm.contatos where ${filtros(b)} order by cadastrado_em desc limit 20000`;
      await audit(a, 'exportar', 'contato', null, null, { linhas: rows.length });
      return { csv: csv(rows as never) };
    }
    case 'usuarios': {
      await admin(req, 'usuarios');
      return { usuarios: await sql`select user_id,nome,email,papel,permissoes,ativo,criado_em from crm.usuarios order by criado_em` };
    }
    case 'usuario_criar': {
      const a = await admin(req, 'usuarios');
      const email = str(b.email, 200).toLowerCase(); const nome = str(b.nome, 120); const senha = typeof b.senha === 'string' ? b.senha : '';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Erro('E-mail inválido.');
      if (nome.length < 2) throw new Erro('Informe o nome.');
      if (senha.length < 10) throw new Erro('A senha precisa ter ao menos 10 caracteres.');
      const perms = (Array.isArray(b.permissoes) ? b.permissoes : []).filter((p) => PERMS.includes(p as string)) as string[];
      if (!perms.includes('ver')) perms.unshift('ver');
      const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: 'POST', headers: { Authorization: `Bearer ${SRK}`, apikey: SRK, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, password: senha, email_confirm: true, user_metadata: { crm: true } }) });
      const u = await r.json();
      if (!r.ok) throw new Erro(/already|registered|exists/i.test(JSON.stringify(u)) ? 'Este e-mail já possui uma conta. Use outro e-mail para o acesso ao CRM.' : 'Não foi possível criar o usuário.');
      await sql`insert into crm.usuarios(user_id,nome,email,papel,permissoes,criada_pelo_crm,criado_por) values (${u.id},${nome},${email},'atendente',${perms},true,${a.user_id})`;
      await audit(a, 'criar', 'usuario', u.id, null, { email, nome, permissoes: perms });
      return { ok: true };
    }
    case 'usuario_editar': {
      const a = await admin(req, 'usuarios'); const uid = typeof b.user_id === 'string' && UUID.test(b.user_id) ? b.user_id : ''; if (!uid) throw new Erro('Usuário inválido');
      const [antes] = await sql`select nome,papel,permissoes,ativo from crm.usuarios where user_id=${uid}`; if (!antes) throw new Erro('Usuário não encontrado', 404);
      if (antes.papel === 'admin' && uid === a.user_id && b.ativo === false) throw new Erro('Você não pode desativar a si mesmo.');
      const perms = Array.isArray(b.permissoes) ? (b.permissoes.filter((p) => PERMS.includes(p as string)) as string[]) : antes.permissoes;
      const ativo = b.ativo === undefined ? antes.ativo : b.ativo === true;
      const nome = b.nome ? str(b.nome, 120) : antes.nome;
      await sql`update crm.usuarios set permissoes=${perms}, ativo=${ativo}, nome=${nome} where user_id=${uid}`;
      if (typeof b.senha === 'string' && b.senha) {
        if (b.senha.length < 10) throw new Erro('A senha precisa ter ao menos 10 caracteres.');
        await fetch(`${URL_}/auth/v1/admin/users/${uid}`, { method: 'PUT', headers: { Authorization: `Bearer ${SRK}`, apikey: SRK, 'Content-Type': 'application/json' }, body: JSON.stringify({ password: b.senha }) });
      }
      await audit(a, 'editar', 'usuario', uid, antes, { permissoes: perms, ativo, nome });
      return { ok: true };
    }
    case 'auditoria': {
      await admin(req, 'usuarios');
      return { itens: await sql`select usuario_nome,acao,entidade,entidade_id,antes,depois,criado_em from crm.auditoria order by criado_em desc limit 300` };
    }
  }
  throw new Erro('Ação inválida', 404);
}

const PUBLICAS = ['visita', 'evento', 'vagas', 'lista_espera', 'cadastrar', 'atualizar', 'descadastrar', 'excluir_meus_dados'];
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Método inválido' }, 405);
  try {
    const b = await req.json().catch(() => ({})) as Record<string, unknown>;
    const acao = str(b.acao, 40);
    const ip = (await sha('crm|' + (req.headers.get('x-forwarded-for') ?? '').split(',')[0].trim())).slice(0, 24);
    const r = PUBLICAS.includes(acao) ? await pub(acao, b, ip) : await adm(acao, b, req);
    return json(r);
  } catch (e) {
    if (e instanceof Erro) return json({ erro: e.msg }, e.status);
    console.error('crm', e);
    return json({ erro: 'Erro interno. Tente novamente.' }, 500);
  }
});
