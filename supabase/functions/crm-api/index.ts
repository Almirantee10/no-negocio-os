// API central do No Negócio CRM: recebe eventos comerciais de páginas de vendas, sistemas e aplicativos.
// Autenticação: cabeçalho x-api-key (chave por integração; só o hash fica guardado). Use SEMPRE no servidor do projeto integrado.
//   POST .../crm-api/v1/ping     testa a chave
//   POST .../crm-api/v1/eventos  envia um evento (id_evento único evita duplicidade em reenvios)
import postgres from 'npm:postgres@3.4.4';

const sql = postgres(Deno.env.get('SUPABASE_DB_URL')!, { max: 1, prepare: false, idle_timeout: 20 });
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, x-api-key', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...CORS, 'Content-Type': 'application/json' } });
class Erro extends Error { constructor(public msg: string, public status = 400, public integId?: string) { super(msg); } }

const EVENTOS = ['cadastro_interessado', 'atualizacao_cliente', 'interesse_produto', 'oportunidade_criada', 'clique_whatsapp', 'clique_grupo', 'inicio_cadastro', 'inicio_contratacao',
  'venda_confirmada', 'pagamento_confirmado', 'assinatura_ativada', 'assinatura_vencida', 'assinatura_cancelada', 'assinatura_reativada'];
const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const num = (v: unknown) => { const n = Number(v); return Number.isFinite(n) && n >= 0 && n < 1e9 ? Math.round(n * 100) / 100 : null; };
const dataIso = (v: unknown) => { if (!v) return null; const d = new Date(String(v)); return isNaN(+d) ? null : d.toISOString(); };
async function sha(t: string) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); }
function foneNorm(v: unknown): string {
  let d = String(v ?? '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.length === 10 || d.length === 11) d = '55' + d;
  if (!/^55[1-9][1-9]9[0-9]{8}$/.test(d)) throw new Erro('cliente.whatsapp inválido. Envie com DDD, por exemplo 63999990000.', 422);
  return d;
}
function utmDe(v: unknown) {
  const o: Record<string, string> = {};
  if (v && typeof v === 'object') for (const k of ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'fbclid', 'ref']) { const x = str((v as Record<string, unknown>)[k], 200); if (x) o[k] = x; }
  return o;
}

type Integ = { id: string; nome: string; produto_id: string; dominio: string | null; produto_slug: string; produto_nome: string; produto_ativo: boolean };
async function autenticar(req: Request): Promise<Integ> {
  const chave = (req.headers.get('x-api-key') ?? '').trim();
  if (!/^nnk_[0-9a-f]{40}$/.test(chave)) throw new Erro('Chave de API ausente ou inválida.', 401);
  const [i] = await sql`select i.id, i.nome, i.produto_id, i.dominio, i.ativo, i.chave_revogada_em, p.slug produto_slug, p.nome produto_nome, p.ativo produto_ativo
    from crm.integracoes i join crm.produtos p on p.id = i.produto_id where i.chave_hash = ${await sha(chave)}`;
  if (!i || i.chave_revogada_em) throw new Erro('Chave de API ausente ou inválida.', 401);
  if (!i.ativo) throw new Erro('Integração desativada.', 403, i.id);
  if (!i.produto_ativo) throw new Erro('Produto inativo.', 403, i.id);
  const origin = req.headers.get('origin');   // chamadas de servidor não enviam Origin; se vier de um navegador, precisa ser do domínio cadastrado
  if (origin && i.dominio) { let h = ''; try { h = new URL(origin).hostname; } catch { /* inválido */ } if (h !== i.dominio && !h.endsWith('.' + i.dominio)) throw new Erro('Domínio de origem não autorizado para esta integração.', 403, i.id); }
  const j = new Date(); j.setMinutes(0, 0, 0);
  const [r] = await sql`insert into crm.limites(chave,janela) values (${'k:' + i.id},${j.toISOString()}) on conflict (chave,janela) do update set qtd = crm.limites.qtd + 1 returning qtd`;
  if (r.qtd > 1500) throw new Erro('Limite de requisições por hora excedido.', 429);
  return i as unknown as Integ;
}

// deno-lint-ignore no-explicit-any
type Tx = any;
async function primeiraEtapa(tx: Tx, produto: string) {
  const [e] = await tx`select e.chave from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${produto} and e.tipo = 'aberta' order by e.ordem limit 1`;
  return e?.chave ?? 'novo';
}
async function cliente(tx: Tx, i: Integ, b: Record<string, unknown>, criar: boolean) {
  const c = (b.cliente ?? {}) as Record<string, unknown>;
  const fone = foneNorm(c.whatsapp);
  const nome = str(c.nome, 120).replace(/\s+/g, ' ');
  const utm = utmDe(b.utm);
  const campos = { email: str(c.email, 160).toLowerCase() || null, empresa: str(c.empresa, 160) || null, cidade: str(c.cidade, 80) || null, uf: str(c.uf, 2).toUpperCase() || null, cpf: str(c.cpf_cnpj, 20).replace(/\D/g, '') || null };
  if (campos.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(campos.email)) throw new Erro('cliente.email inválido.', 422);
  const [ex] = await tx`select id, nome from crm.contatos where whatsapp = ${fone}`;
  if (ex) {
    await tx`update crm.contatos set email = coalesce(email, ${campos.email}), empresa = coalesce(empresa, ${campos.empresa}), cidade = coalesce(cidade, ${campos.cidade}), uf = coalesce(uf, ${campos.uf}), cpf_cnpj = coalesce(cpf_cnpj, ${campos.cpf}), atualizado_em = now() where id = ${ex.id}`;
    // Identidade divergente: nunca sobrescreve nem funde automaticamente; apenas registra para revisão humana.
    if (nome && nome.toLowerCase() !== String(ex.nome).toLowerCase()) await tx`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome,produto_id) values (${ex.id},'sistema',${`A integração "${i.nome}" informou o nome "${nome}", diferente do cadastro "${ex.nome}". O cadastro original foi mantido; revise se for outra pessoa.`},'Sistema',${i.produto_id})`;
    return { id: ex.id as string, novo: false, campos };
  }
  if (!criar) throw new Erro('Cliente não encontrado. Envie antes um evento de cadastro com nome e whatsapp.', 404);
  if (nome.length < 2 || !/\p{L}/u.test(nome)) throw new Erro('cliente.nome é obrigatório para novos clientes.', 422);
  const consent = b.consentimento === true;
  const origem = str(b.origem, 120) || utm.utm_source || i.nome;
  const [n] = await tx`insert into crm.contatos(nome,whatsapp,origem,campanha,utm,consentimento_comercial,consentimento_em,politica_versao,status,email,empresa,cidade,uf,cpf_cnpj,produto_origem_id)
    values (${nome},${fone},${origem},${utm.utm_campaign ?? null},${tx.json(utm)},${consent},${consent ? tx`now()` : null},${consent ? 'api:' + i.produto_slug : null},'novo',${campos.email},${campos.empresa},${campos.cidade},${campos.uf},${campos.cpf},${i.produto_id}) returning id`;
  await tx`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome,produto_id) values (${n.id},'sistema',${`Cadastro recebido pela integração "${i.nome}" (${i.produto_nome}).`},'Sistema',${i.produto_id})`;
  return { id: n.id as string, novo: true, campos };
}
async function oportunidade(tx: Tx, i: Integ, contato: string, b: Record<string, unknown>) {
  const plano = str(b.plano, 40).toLowerCase() || null; const valor = b.valor === undefined ? null : num(b.valor);
  const utm = utmDe(b.utm); const origem = str(b.origem, 120) || utm.utm_source || i.nome;
  const etapa = await primeiraEtapa(tx, i.produto_id);
  const [o] = await tx`insert into crm.oportunidades(contato_id,produto_id,etapa,plano_codigo,valor,origem,campanha,utm) values (${contato},${i.produto_id},${etapa},${plano},${valor},${origem},${utm.utm_campaign ?? null},${tx.json(utm)})
    on conflict (contato_id,produto_id) do update set plano_codigo = coalesce(${plano}, crm.oportunidades.plano_codigo), valor = coalesce(${valor}, crm.oportunidades.valor), atualizado_em = now()
    returning id, etapa, (xmax = 0) as nova`;
  return o as { id: string; etapa: string; nova: boolean };
}
// Avança a etapa sem nunca retroceder (cliques e inícios de contratação não viram venda).
async function avancar(tx: Tx, i: Integ, opp: { id: string; etapa: string }, alvo: { chave?: string; tipo?: string }) {
  const et = await tx`select e.chave, e.tipo, e.ordem from crm.etapas e join crm.funis f on f.id = e.funil_id where f.produto_id = ${i.produto_id} order by e.ordem`;
  const atual = et.find((e) => e.chave === opp.etapa); const dest = alvo.tipo ? et.find((e) => e.tipo === alvo.tipo) : et.find((e) => e.chave === alvo.chave);
  if (!dest || dest.chave === opp.etapa) return;
  if (atual?.tipo === 'ganha') return;
  if (dest.tipo !== 'ganha' && atual && atual.ordem >= dest.ordem) return;
  await tx`update crm.oportunidades set etapa = ${dest.chave}, ordem = extract(epoch from now()), atualizado_em = now() where id = ${opp.id}`;
  await tx`insert into crm.interacoes(contato_id,tipo,texto,usuario_nome,produto_id,oportunidade_id) select contato_id,'status',${`Etapa alterada automaticamente pela integração "${i.nome}": ${opp.etapa} → ${dest.chave}`},'Sistema',${i.produto_id},${opp.id} from crm.oportunidades where id = ${opp.id}`;
}
async function assinatura(tx: Tx, i: Integ, contato: string, ev: string, b: Record<string, unknown>) {
  const a = (b.assinatura ?? {}) as Record<string, unknown>; const ref = str(a.id, 120); if (!ref) throw new Erro('assinatura.id é obrigatório.', 422);
  const [ex] = await tx`select id from crm.assinaturas where produto_id = ${i.produto_id} and ref_externa = ${ref}`;
  const valor = a.valor === undefined ? null : num(a.valor);
  if (!ex && valor === null) throw new Erro('assinatura.valor é obrigatório para uma assinatura nova.', 422);
  const per = a.periodicidade === 'anual' ? 'anual' : 'mensal';
  const st = ev === 'assinatura_vencida' ? 'vencida' : ev === 'assinatura_cancelada' ? 'cancelada' : 'ativa';
  const venc = dataIso(a.vencimento_em);
  const [r] = await tx`insert into crm.assinaturas(contato_id,produto_id,plano_codigo,valor,periodicidade,status,inicio_em,vencimento_em,cancelada_em,ref_externa)
    values (${contato},${i.produto_id},${str(a.plano, 40).toLowerCase() || str(b.plano, 40).toLowerCase() || null},${valor ?? 0},${per},${st},${dataIso(a.inicio_em) ?? new Date().toISOString()},${venc},${st === 'cancelada' ? new Date().toISOString() : null},${ref})
    on conflict (produto_id,ref_externa) do update set status = ${st}, valor = coalesce(${valor}, crm.assinaturas.valor), vencimento_em = coalesce(${venc}, crm.assinaturas.vencimento_em),
      plano_codigo = coalesce(${str(a.plano, 40).toLowerCase() || null}, crm.assinaturas.plano_codigo), cancelada_em = ${st === 'cancelada' ? new Date().toISOString() : null}, atualizado_em = now()
    returning id`;
  return r.id as string;
}

async function evento(i: Integ, b: Record<string, unknown>) {
  const ev = str(b.evento, 40); if (!EVENTOS.includes(ev)) throw new Erro(`evento inválido. Eventos aceitos: ${EVENTOS.join(', ')}.`, 422);
  const idExt = str(b.id_evento, 120); if (idExt.length < 8) throw new Erro('id_evento é obrigatório (mínimo 8 caracteres) e deve ser único por evento.', 422);
  const [dup] = await sql`select 1 from crm.integracao_log where integracao_id = ${i.id} and id_externo = ${idExt} and status = 'ok'`;
  if (dup) return { ok: true, duplicado: true };
  const resumo = { evento: ev, produto: i.produto_slug };
  try {
    const resposta = await sql.begin(async (tx) => {
      const c = await cliente(tx, i, b, !['atualizacao_cliente'].includes(ev));
      const out: Record<string, unknown> = { cliente_novo: c.novo };
      const precisaOpp = ev !== 'atualizacao_cliente';
      const o = precisaOpp ? await oportunidade(tx, i, c.id, b) : null;
      if (o) out.oportunidade_nova = o.nova || c.novo;
      const det = { integracao: i.nome, plano: str(b.plano, 40) || undefined, id_evento: idExt };
      await tx`insert into crm.eventos(contato_id,tipo,detalhes,produto_id) values (${c.id},${ev},${tx.json(det)},${i.produto_id})`;
      if (ev === 'clique_grupo') { await tx`update crm.contatos set clique_grupo_em = now(), cliques_grupo = cliques_grupo + 1 where id = ${c.id}`; if (o) await avancar(tx, i, o, { chave: 'convidado_grupo' }); }
      if (ev === 'clique_whatsapp') await tx`update crm.contatos set clique_whatsapp_em = now() where id = ${c.id}`;
      if (ev === 'inicio_contratacao' && o) await avancar(tx, i, o, { chave: 'em_negociacao' });
      if (ev === 'venda_confirmada' && o) {
        const v = (b.venda ?? {}) as Record<string, unknown>; const ref = str(v.id, 120) || idExt; const valor = num(v.valor ?? b.valor);
        if (valor === null) throw new Erro('venda.valor é obrigatório.', 422);
        const tipo = v.tipo === 'servico' ? 'servico' : 'avulso';
        await tx`insert into crm.pagamentos(contato_id,produto_id,tipo,valor,status,ref_externa) values (${c.id},${i.produto_id},${tipo},${valor},'pendente',${ref}) on conflict (produto_id,ref_externa) do nothing`;
        await tx`update crm.oportunidades set valor = ${valor} where id = ${o.id}`;
        await avancar(tx, i, o, { tipo: 'ganha' });
      }
      if (ev === 'pagamento_confirmado' && o) {
        const p = (b.pagamento ?? {}) as Record<string, unknown>; const ref = str(p.id, 120); const valor = num(p.valor);
        if (!ref || valor === null) throw new Erro('pagamento.id e pagamento.valor são obrigatórios.', 422);
        const [as] = p.assinatura_id ? await tx`select id from crm.assinaturas where produto_id = ${i.produto_id} and ref_externa = ${str(p.assinatura_id, 120)}` : [];
        const tipo = as ? 'recorrente' : p.tipo === 'servico' ? 'servico' : 'avulso';
        await tx`insert into crm.pagamentos(contato_id,produto_id,assinatura_id,tipo,valor,status,pago_em,ref_externa) values (${c.id},${i.produto_id},${as?.id ?? null},${tipo},${valor},'recebido',${dataIso(p.pago_em) ?? new Date().toISOString()},${ref})
          on conflict (produto_id,ref_externa) do update set status = 'recebido', valor = ${valor}, pago_em = coalesce(${dataIso(p.pago_em)}, crm.pagamentos.pago_em)`;
        await avancar(tx, i, o, { tipo: 'ganha' });
      }
      if (ev.startsWith('assinatura_') && o) {
        out.assinatura_id = await assinatura(tx, i, c.id, ev, b);
        if (ev !== 'assinatura_cancelada' && ev !== 'assinatura_vencida') await avancar(tx, i, o, { tipo: 'ganha' });
      }
      await tx`insert into crm.integracao_log(integracao_id,id_externo,evento,status,payload) values (${i.id},${idExt},${ev},'ok',${tx.json(resumo)})`;
      return out;
    });
    await sql`update crm.integracoes set ultimo_uso_em = now() where id = ${i.id}`;
    return { ok: true, ...resposta };
  } catch (e) {
    const code = (e as { code?: string }).code;
    if (code === '23505') return { ok: true, duplicado: true };   // reenvio simultâneo do mesmo id_evento
    const msg = e instanceof Erro ? e.msg : 'erro interno';
    await sql`insert into crm.integracao_log(integracao_id,id_externo,evento,status,erro,payload) values (${i.id},${idExt},${ev},'erro',${msg},${sql.json(resumo)})`.catch(() => {});
    throw e;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return json({ erro: 'Use POST.' }, 405);
  let i: Integ | null = null;
  try {
    i = await autenticar(req);
    const b = await req.json().catch(() => null) as Record<string, unknown> | null;
    if (new URL(req.url).pathname.endsWith('/ping')) {
      await sql`update crm.integracoes set ultimo_uso_em = now() where id = ${i.id}`;
      await sql`insert into crm.integracao_log(integracao_id,evento,status) values (${i.id},'ping','ok')`;
      return json({ ok: true, produto: { slug: i.produto_slug, nome: i.produto_nome }, integracao: i.nome });
    }
    if (!b || typeof b !== 'object') throw new Erro('Corpo JSON inválido.');
    return json(await evento(i, b));
  } catch (e) {
    if (e instanceof Erro) {
      if (e.integId) await sql`insert into crm.integracao_log(integracao_id,evento,status,erro) values (${e.integId},'acesso','recusado',${e.msg})`.catch(() => {});
      return json({ erro: e.msg }, e.status);
    }
    console.error('crm-api', e);
    return json({ erro: 'Erro interno. Tente novamente.' }, 500);
  }
});
