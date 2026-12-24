'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react';

const dt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const dia = (v?: string | null) => (v ? new Date(v).toLocaleDateString('pt-BR') : '—');
const fone = (w: string | null) => (!w ? 'sem WhatsApp' : w.length === 13 ? `(${w.slice(2, 4)}) ${w.slice(4, 9)}-${w.slice(9)}` : w);
const brl = (n: number | null | undefined) => (n == null ? '—' : n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' }));
const paraLocal = (v?: string | null) => { if (!v) return ''; const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };
const MODELOS: [string, string][] = [['assinatura_mensal', 'Assinatura mensal'], ['assinatura_anual', 'Assinatura anual'], ['venda_avulsa', 'Venda avulsa'], ['desenvolvimento_personalizado', 'Desenvolvimento personalizado'], ['prestacao_servicos', 'Prestação de serviços'], ['valor_negociavel', 'Valor negociável']];
export const PERMS_NOVAS: [string, string][] = [['ver', 'Visualizar clientes e negociações'], ['editar', 'Editar cadastros'], ['atender', 'Realizar atendimentos e tarefas'], ['movimentar', 'Movimentar negociações'], ['exportar', 'Exportar informações'], ['relatorios', 'Relatórios'], ['financeiro', 'Financeiro e assinaturas'], ['marketing', 'Marketing'], ['integracoes', 'Integrações'], ['produtos', 'Produtos e funis'], ['lancamentos', 'Lançamentos'], ['usuarios', 'Administração geral (equipe)']];

export function useD(api: any, acao: string, params: object, tick = 0) {
  const [d, setD] = useState<any>(null); const [erro, setErro] = useState(''); const k = JSON.stringify(params);
  useEffect(() => { let vivo = true; setErro(''); api(acao, JSON.parse(k)).then((r: any) => vivo && setD(r)).catch((e: any) => vivo && setErro(e.message)); return () => { vivo = false; }; }, [api, acao, k, tick]);
  return { d, erro };
}
const Carrega = ({ d, erro }: any) => (erro ? <p className="erro">{erro}</p> : !d ? <p className="mut">Carregando…</p> : null);
function Barras({ itens, fmt = (n: number) => String(n) }: { itens: [string, number][]; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...itens.map((i) => i[1]));
  return <div>{itens.map(([l, v]) => <div className="barra" key={l}><span>{l}</span><div><i style={{ width: `${(v / max) * 100}%` }} /></div><b>{fmt(v)}</b></div>)}</div>;
}
function copiar(t: string, aviso: (m: string) => void) { navigator.clipboard?.writeText(t).then(() => aviso('Copiado.'), () => aviso('Não foi possível copiar. Selecione e copie manualmente.')); }
function csv(linhas: any[]) {
  if (!linhas.length) return '';
  const cols = Object.keys(linhas[0]); const esc = (v: any) => { let s = v == null ? '' : String(v); if (/^[=+\-@]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  return '\ufeff' + [cols.join(';'), ...linhas.map((l) => cols.map((c) => esc(l[c])).join(';'))].join('\r\n');
}

// ---------- Visão geral ----------
export function Visao({ api, produto, produtos, tick }: any) {
  const [dias, setDias] = useState(30); const { d, erro } = useD(api, 'visao', { produto_id: produto, dias }, tick);
  if (!d) return <Carrega d={d} erro={erro} />; const t = d.totais;
  const k = (n: string, v: any, s?: string) => <div className="kpi" key={n}><b>{v}</b><span>{n}</span>{s && <small>{s}</small>}</div>;
  return (<><div className="filtros"><label>Período<select value={dias} onChange={(e) => setDias(+e.target.value)}><option value={7}>7 dias</option><option value={30}>30 dias</option><option value={90}>90 dias</option><option value={365}>12 meses</option></select></label></div>
    <div className="kpis">{[k('Produtos ativos', t.produtos_ativos), k('Clientes', t.clientes), k('Novos interessados', t.novos, `últimos ${dias} dias`), k('Negociações abertas', t.abertas), k('Aguardando contato', t.aguardando), k('Vendas realizadas', t.vendas),
      k('Assinantes ativos', t.assinantes), k('Assinaturas vencidas', t.vencidas), k('Assinaturas canceladas', t.canceladas), k('MRR', brl(t.mrr)), k('Receita avulsa', brl(t.receita_avulsa), `últimos ${dias} dias`), k('Taxa de conversão', `${t.conversao}%`), k('Ticket médio', brl(t.ticket)), k('Tarefas pendentes', t.tarefas_pendentes), k('Tarefas atrasadas', t.tarefas_atrasadas)]}</div>
    <div className="graf">
      <section><h3>Cadastros por dia (últimos {Math.min(dias, 30)} dias)</h3><div className="mini-g">{d.evolucao.map((e: any) => <div key={e.dia} title={`${e.dia}: ${e.cadastros} cadastros, ${e.vendas} vendas`}><i style={{ height: `${Math.max(2, e.cadastros * 14)}px` }} /><small>{e.dia.slice(0, 2)}</small></div>)}</div></section>
      <section><h3>Origem dos interessados</h3>{d.por_origem.length ? <Barras itens={d.por_origem.map((o: any) => [o.origem, o.n])} /> : <p className="mut">Sem dados ainda.</p>}</section>
      {produtos.length > 1 && !produto && <section><h3>Negociações por produto</h3><Barras itens={d.por_produto.map((p: any) => [p.nome, p.negociacoes])} /></section>}
      {d.receita.length > 0 && <section><h3>Receita recebida por mês</h3><Barras itens={d.receita.map((r: any) => [r.mes, r.total])} fmt={brl} /></section>}
    </div></>);
}

// ---------- CRM comercial (Kanban por produto) ----------
export function Comercial({ api, produto, pode, aviso, abrirCliente, tick, recarregar }: any) {
  const [f, setF] = useState({ responsavel_id: '', campanha: '', dias: '' }); const { d, erro } = useD(api, 'kanban', { produto_id: produto, ...f }, tick);
  const [arr, setArr] = useState<string | null>(null);
  if (!produto) return <p className="mut">Escolha um produto no filtro do topo para ver o funil comercial.</p>;
  if (!d) return <Carrega d={d} erro={erro} />;
  async function mover(id: string, etapa: string) { try { await api('oportunidade_mover', { id, etapa }); recarregar(); } catch (e: any) { aviso(e.message); } }
  const drop = (etapa: string) => (e: DragEvent) => { e.preventDefault(); const id = e.dataTransfer.getData('text/plain'); setArr(null); if (id) mover(id, etapa); };
  return (<><div className="filtros">
    <label>Responsável<select value={f.responsavel_id} onChange={(e) => setF({ ...f, responsavel_id: e.target.value })}><option value="">Todos</option>{d.responsaveis.map((r: any) => <option key={r.user_id} value={r.user_id}>{r.nome}</option>)}</select></label>
    <label>Campanha<select value={f.campanha} onChange={(e) => setF({ ...f, campanha: e.target.value })}><option value="">Todas</option>{d.campanhas.map((c: string) => <option key={c}>{c}</option>)}</select></label>
    <label>Período<select value={f.dias} onChange={(e) => setF({ ...f, dias: e.target.value })}><option value="">Todo o período</option><option value="7">7 dias</option><option value="30">30 dias</option><option value="90">90 dias</option></select></label></div>
    <div className="kanban">{d.etapas.map((e: any) => { const cs = d.cards.filter((c: any) => c.etapa === e.chave); return (
      <div key={e.chave} className={`col ${arr === e.chave ? 'sobre' : ''}`} onDragOver={(ev) => { ev.preventDefault(); setArr(e.chave); }} onDragLeave={() => setArr(null)} onDrop={drop(e.chave)}>
        <h4 style={{ borderTop: `3px solid ${e.cor}` }}>{e.nome} <span>{cs.length}</span></h4>
        {cs.map((c: any) => { const [tt, tv] = (c.proxima ?? '').split('|'); return (
          <div key={c.id} className="card" draggable={pode('movimentar')} onDragStart={(ev) => ev.dataTransfer.setData('text/plain', c.id)} onClick={() => abrirCliente(c.contato_id)}>
            <b>{c.nome}</b><small>{fone(c.whatsapp)}</small>
            <small>{c.plano ? `Plano ${String(c.plano).toUpperCase()}` : 'Sem plano'}{c.valor != null ? ` · ${brl(c.valor)}` : ''}</small>
            <small>Resp.: {c.responsavel ?? '—'} · Último contato: {dia(c.ultimo_contato_em)}</small>
            {tt && <small>Próx. tarefa: {tt}{tv ? ` (${dia(tv)})` : ''}</small>}
            {pode('movimentar') && <select aria-label="Mover para" value={c.etapa} onClick={(ev) => ev.stopPropagation()} onChange={(ev) => mover(c.id, ev.target.value)}>{d.etapas.map((x: any) => <option key={x.chave} value={x.chave}>{x.nome}</option>)}</select>}
          </div>); })}
      </div>); })}</div></>);
}

export function Negociacoes({ api, produto, abrirCliente, tick }: any) {
  const [q, setQ] = useState(''); const { d, erro } = useD(api, 'negociacoes', { produto_id: produto, q }, tick);
  return (<><div className="filtros"><label>Buscar<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou WhatsApp" /></label></div>
    {!d ? <Carrega d={d} erro={erro} /> : <div className="tabela"><table><thead><tr><th>Cliente</th><th>Produto</th><th>Etapa</th><th>Plano</th><th>Valor</th><th>Responsável</th><th>Atualizado</th></tr></thead><tbody>
      {d.itens.map((i: any) => <tr key={i.id} className="lnk" onClick={() => abrirCliente(i.contato_id)}><td><b>{i.nome}</b><br /><small>{fone(i.whatsapp)}</small></td><td>{i.produto}</td><td>{i.etapa_nome ?? i.etapa}</td><td>{i.plano?.toUpperCase() ?? '—'}</td><td>{brl(i.valor)}</td><td>{i.responsavel ?? '—'}</td><td>{dt(i.atualizado_em)}</td></tr>)}
      {!d.itens.length && <tr><td colSpan={7} className="mut">Nenhuma negociação encontrada.</td></tr>}</tbody></table></div>}</>);
}

// ---------- Clientes ----------
export function Clientes({ api, produto, abrirCliente, tick, pode, novo }: any) {
  const [q, setQ] = useState(''); const { d, erro } = useD(api, 'clientes', { produto_id: produto, q }, tick);
  return (<><div className="filtros"><label>Buscar<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome, WhatsApp ou e-mail" /></label>{pode('editar') && <button className="b1" onClick={novo}>+ Novo cliente</button>}</div>
    {!d ? <Carrega d={d} erro={erro} /> : <div className="tabela"><table><thead><tr><th>Cliente</th><th>Produtos / etapa</th><th>Cidade</th><th>Cadastro</th><th>Última interação</th></tr></thead><tbody>
      {d.itens.map((c: any) => <tr key={c.id} className="lnk" onClick={() => abrirCliente(c.id)}><td><b>{c.nome}</b><br /><small>{fone(c.whatsapp)}{c.email ? ` · ${c.email}` : ''}</small></td><td>{c.produtos ?? '—'}</td><td>{c.cidade ? `${c.cidade}${c.uf ? '/' + c.uf : ''}` : '—'}</td><td>{dia(c.cadastrado_em)}</td><td>{dt(c.ultima_interacao)}</td></tr>)}
      {!d.itens.length && <tr><td colSpan={5} className="mut">Nenhum cliente encontrado.</td></tr>}</tbody></table></div>}</>);
}
export function FichaCentral({ id, api, pode, fechar, aviso, produtos, atendimento }: any) {
  const [tick, setTick] = useState(0); const { d, erro } = useD(api, 'cliente_ficha', { id }, tick); const [f, setF] = useState<any>(null); const [t, setT] = useState({ titulo: '', vencimento: '', produto_id: '', prioridade: 'media' });
  useEffect(() => { if (d) { setF({ email: d.cliente.email ?? '', cpf_cnpj: d.cliente.cpf_cnpj ?? '', empresa: d.cliente.empresa ?? '', cidade: d.cliente.cidade ?? '', uf: d.cliente.uf ?? '', observacoes: d.cliente.observacoes ?? '' }); setT((x) => ({ ...x, produto_id: d.negociacoes[0]?.produto_id ?? '' })); } }, [d]);
  async function salvar(e: FormEvent) { e.preventDefault(); try { await api('cliente_editar', { id, ...f }); aviso('Cliente atualizado.'); setTick((x) => x + 1); } catch (x: any) { aviso(x.message); } }
  async function tarefa(e: FormEvent) { e.preventDefault(); try { await api('tarefa_criar', { contato_id: id, ...t, vencimento: t.vencimento ? new Date(t.vencimento).toISOString() : null }); setT({ ...t, titulo: '' }); aviso('Tarefa criada.'); setTick((x) => x + 1); } catch (x: any) { aviso(x.message); } }
  return (<div className="drawer-fundo" onClick={fechar}><aside className="drawer" onClick={(e) => e.stopPropagation()}><button className="b2 fecha" onClick={fechar}>Fechar</button>
    {!d || !f ? <Carrega d={d} erro={erro} /> : (<>
      <h2>{d.cliente.nome}</h2><p className="mut">{fone(d.cliente.whatsapp)} · cliente desde {dia(d.cliente.cadastrado_em)} · origem: {d.cliente.origem ?? '—'}{d.cliente.campanha ? ` · campanha ${d.cliente.campanha}` : ''}</p>
      <p>{d.cliente.whatsapp ? <a className="b1" href={`https://wa.me/${d.cliente.whatsapp}`} target="_blank" rel="noopener noreferrer">Abrir WhatsApp</a> : null} <button className="b2" onClick={() => atendimento(id)}>Atendimento completo</button></p>
      <p className="mini">Consentimento comercial: {d.cliente.consentimento_comercial ? `sim (${dia(d.cliente.consentimento_em)})` : 'não registrado'}{d.cliente.descadastrado_em ? ' · DESCADASTRADO: não enviar comunicações' : ''}</p>
      <h3>Produtos e negociações</h3><ul className="lista-s">{d.negociacoes.map((n: any) => <li key={n.id}><b>{n.produto}</b> — {n.etapa}{n.plano ? ` · ${n.plano.toUpperCase()}` : ''}{n.valor != null ? ` · ${brl(n.valor)}` : ''}</li>)}</ul>
      {d.assinaturas.length > 0 && <><h3>Assinaturas</h3><ul className="lista-s">{d.assinaturas.map((a: any) => <li key={a.id}>{a.produto} · {a.plano?.toUpperCase()} · {brl(a.valor)} · {a.status}{a.vencimento_em ? ` · vence ${dia(a.vencimento_em)}` : ''}</li>)}</ul></>}
      {pode('editar') && <form className="grid2" onSubmit={salvar}><h3>Dados do cliente</h3>
        <label>E-mail<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label><label>CPF/CNPJ<input value={f.cpf_cnpj} onChange={(e) => setF({ ...f, cpf_cnpj: e.target.value })} /></label>
        <label>Empresa<input value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value })} /></label><label>Cidade<input value={f.cidade} onChange={(e) => setF({ ...f, cidade: e.target.value })} /></label>
        <label>UF<input maxLength={2} value={f.uf} onChange={(e) => setF({ ...f, uf: e.target.value })} /></label><label>Observações<textarea value={f.observacoes} onChange={(e) => setF({ ...f, observacoes: e.target.value })} /></label><button className="b1">Salvar dados</button></form>}
      <h3>Tarefas</h3><ul className="lista-s">{d.tarefas.map((x: any) => <li key={x.id}>{x.concluida_em ? '✓ ' : ''}{x.titulo} {x.vencimento ? `· ${dt(x.vencimento)}` : ''}</li>)}{!d.tarefas.length && <li className="mut">Nenhuma tarefa.</li>}</ul>
      {pode('atender') && <form className="grid2" onSubmit={tarefa}><label>Nova tarefa<input value={t.titulo} onChange={(e) => setT({ ...t, titulo: e.target.value })} required minLength={2} /></label><label>Vencimento<input type="datetime-local" value={t.vencimento} onChange={(e) => setT({ ...t, vencimento: e.target.value })} /></label>
        <label>Produto<select value={t.produto_id} onChange={(e) => setT({ ...t, produto_id: e.target.value })}>{produtos.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label><label>Prioridade<select value={t.prioridade} onChange={(e) => setT({ ...t, prioridade: e.target.value })}><option value="baixa">Baixa</option><option value="media">Média</option><option value="alta">Alta</option></select></label><button className="b2">Criar tarefa</button></form>}
      <h3>Histórico</h3><ul className="lista-s">{d.historico.map((h: any, i: number) => <li key={i}><small>{dt(h.criado_em)} · {h.usuario_nome ?? 'Sistema'}</small><br />{h.texto}</li>)}</ul></>)}
  </aside></div>);
}

// ---------- Agenda ----------
export function Agenda({ api, produto, abrirCliente, aviso, tick, recarregar, pode }: any) {
  const [resp, setResp] = useState(''); const { d, erro } = useD(api, 'agenda', { produto_id: produto, responsavel_id: resp }, tick);
  if (!d) return <Carrega d={d} erro={erro} />; const agora = Date.now(); const fim = new Date(); fim.setHours(23, 59, 59, 999);
  const abertas = d.itens.filter((i: any) => !i.concluida_em); const grupos: [string, any[]][] = [['Atrasadas', abertas.filter((i: any) => i.vencimento && +new Date(i.vencimento) < agora)], ['Hoje', abertas.filter((i: any) => i.vencimento && +new Date(i.vencimento) >= agora && +new Date(i.vencimento) <= +fim)], ['Próximas', abertas.filter((i: any) => i.vencimento && +new Date(i.vencimento) > +fim)], ['Sem data', abertas.filter((i: any) => !i.vencimento)]];
  async function ok(id: string) { try { await api('tarefa_concluir', { id }); recarregar(); } catch (e: any) { aviso(e.message); } }
  return (<><div className="filtros"><label>Responsável<select value={resp} onChange={(e) => setResp(e.target.value)}><option value="">Todos</option>{d.responsaveis.map((r: any) => <option key={r.user_id} value={r.user_id}>{r.nome}</option>)}</select></label></div>
    {grupos.map(([n, it]) => <section key={n} className="bloco"><h3>{n} <span className="mut">({it.length})</span></h3>{it.length ? <div className="tabela"><table><tbody>{it.map((i: any) => <tr key={i.id}><td><b>{i.titulo}</b><br /><small className="lnk" onClick={() => i.contato_id && abrirCliente(i.contato_id)}>{i.cliente ?? '—'} · {i.produto ?? '—'}</small></td><td>{dt(i.vencimento)}</td><td>{i.prioridade}</td><td>{i.responsavel ?? '—'}</td><td>{pode('atender') && <button className="b2" onClick={() => ok(i.id)}>Concluir</button>}</td></tr>)}</tbody></table></div> : <p className="mut">Nada aqui.</p>}</section>)}</>);
}

// ---------- Produtos e serviços ----------
function promptIntegracao(p: any, api: string) {
  return `Você é um engenheiro sênior. Integre o projeto "${p.nome}" ao No Negócio CRM (CRM central) para enviar cadastros e vendas.

PRODUTO NO CRM
- Nome: ${p.nome}
- Identificador exclusivo (slug): ${p.slug}
- Modelo: ${(MODELOS.find((m) => m[0] === p.modelo) ?? ['', p.modelo])[1]}
- Planos: ${(p.planos ?? []).map((x: any) => `${x.codigo}${x.valor != null ? ` (R$ ${x.valor})` : ''}`).join(', ') || 'conforme cadastrado'}

API
- URL base: ${api}
- Autenticação: cabeçalho "x-api-key" com a chave desta integração. A chave é privada: guarde em variável de ambiente do SERVIDOR (CRM_API_KEY), NUNCA no navegador, no repositório ou em NEXT_PUBLIC_*.
- Variáveis de ambiente: CRM_API_URL=${api} · CRM_API_KEY=<chave gerada no painel, mostrada uma única vez> · CRM_PRODUTO=${p.slug}
- POST {CRM_API_URL}/ping testa a chave. POST {CRM_API_URL}/eventos envia um evento.

EVENTOS ACEITOS (campo "evento")
cadastro_interessado, atualizacao_cliente, interesse_produto, oportunidade_criada, clique_whatsapp, clique_grupo, inicio_cadastro, inicio_contratacao, venda_confirmada, pagamento_confirmado, assinatura_ativada, assinatura_vencida, assinatura_cancelada, assinatura_reativada.

CORPO (JSON)
{
  "evento": "cadastro_interessado",
  "id_evento": "<id único e estável por ocorrência, mín. 8 caracteres (ex.: uuid ou id do pedido)>",
  "cliente": { "nome": "obrigatório p/ cliente novo", "whatsapp": "obrigatório, com DDD", "email": "", "cpf_cnpj": "", "empresa": "", "cidade": "", "uf": "" },
  "plano": "codigo-do-plano", "valor": 0, "origem": "", "consentimento": true,
  "utm": { "utm_source": "", "utm_medium": "", "utm_campaign": "", "utm_content": "", "utm_term": "" }
}
Eventos financeiros: venda_confirmada usa "venda": {"id","valor","tipo":"avulso|servico"}; pagamento_confirmado usa "pagamento": {"id","valor","assinatura_id","pago_em"}; eventos assinatura_* usam "assinatura": {"id","plano","valor","periodicidade":"mensal|anual","vencimento_em"}.

REGRAS
1. Chame a API SOMENTE no servidor (route handler/Server Action do Next.js), nunca direto do navegador.
2. Reenvios com o mesmo id_evento são ignorados pela API (idempotência). Em falha de rede, tente de novo com o MESMO id_evento.
3. Cliente existente (mesmo WhatsApp) é reconhecido: não crie duplicado e nunca sobrescreva dados divergentes; a API registra o aviso.
4. Cliques (clique_whatsapp, clique_grupo) NUNCA contam como venda. Envie venda_confirmada/pagamento_confirmado somente após o pagamento realmente confirmado.
5. Só envie "consentimento": true se o usuário aceitou receber contato comercial. Respeite pedidos de exclusão.
6. Trate erros: 401 chave inválida/revogada, 403 integração desativada ou domínio não autorizado, 422 dados inválidos (leia o campo "erro"), 429 limite de requisições, 5xx tente novamente com backoff. Nunca bloqueie a experiência do usuário por falha do CRM.
7. Não registre a chave em logs.

EXEMPLO (Next.js, app/api/crm/route.ts)
export async function POST(req: Request) {
  const b = await req.json();
  const r = await fetch(\`\${process.env.CRM_API_URL}/eventos\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'x-api-key': process.env.CRM_API_KEY! },
    body: JSON.stringify({ evento: 'cadastro_interessado', id_evento: crypto.randomUUID(), cliente: { nome: b.nome, whatsapp: b.whatsapp }, plano: b.plano, consentimento: b.consentimento === true, utm: b.utm }),
  });
  return Response.json(await r.json().catch(() => ({})), { status: r.ok ? 200 : 502 });
}`;
}
export function Produtos({ api, pode, aviso, tick, recarregar, setProduto }: any) {
  const { d, erro } = useD(api, 'produtos', {}, tick); const [ed, setEd] = useState<any>(null); const [funil, setFunil] = useState<any>(null);
  const { d: ig } = useD(api, 'integracoes', {}, tick);
  if (!d) return <Carrega d={d} erro={erro} />;
  const novo = () => setEd({ slug: '', nome: '', logo_url: '', descricao: '', categoria: '', url_vendas: '', url_sistema: '', modelo: 'assinatura_mensal', ativo: true, lancamento_em: '', responsavel_id: '', whatsapp: '', grupo_url: '', planos: [{ codigo: 'basico', nome: 'Básico', valor: '', periodicidade: 'mensal', ativo: true }] });
  const abrir = (p: any) => setEd({ ...p, lancamento_em: p.lancamento_em ?? '', responsavel_id: p.responsavel_id ?? '', logo_url: p.logo_url ?? '', planos: p.planos.map((x: any) => ({ ...x, valor: x.valor ?? '' })) });
  return (<>{pode('produtos') && <p><button className="b1" onClick={novo}>+ Novo produto ou serviço</button></p>}
    <div className="cards-p">{d.produtos.map((p: any) => (<div key={p.id} className="cartao-p">
      <div className="cp-t">{p.logo_url ? <img src={p.logo_url} alt="" /> : <span className="cp-l">{p.nome[0]}</span>}<div><b>{p.nome}</b><small>{p.categoria ?? '—'} · {(MODELOS.find((m) => m[0] === p.modelo) ?? ['', ''])[1]}</small></div><em className={p.ativo ? 'on' : 'off'}>{p.ativo ? 'Ativo' : 'Inativo'}</em></div>
      <p className="mut">{p.descricao ?? ''}</p><p><small>{p.negociacoes} negociações · {p.integracoes} integração(ões) · lançamento {dia(p.lancamento_em)}</small></p>
      <p><small>Planos: {p.planos.map((x: any) => `${x.nome}${x.valor != null ? ' ' + brl(Number(x.valor)) : ''}`).join(' · ') || '—'}</small></p>
      <div className="acoes-p"><button className="b2" onClick={() => setProduto(p.id)}>Filtrar por este produto</button><button className="b2" onClick={() => setFunil(p)}>Funil</button>{pode('produtos') && <button className="b2" onClick={() => abrir(p)}>Editar</button>}
        <button className="b2" onClick={() => copiar(promptIntegracao(p, ig?.api ?? ''), aviso)} title="Gera as instruções técnicas para integrar outro projeto a este produto (sem chaves)">Copiar prompt de integração</button></div></div>))}</div>
    {ed && <FormProduto ed={ed} responsaveis={d.responsaveis} api={api} fechar={(ok?: boolean) => { setEd(null); if (ok) recarregar(); }} aviso={aviso} />}
    {funil && <Funil p={funil} api={api} pode={pode} aviso={aviso} fechar={() => { setFunil(null); recarregar(); }} />}</>);
}
function FormProduto({ ed, responsaveis, api, fechar, aviso }: any) {
  const [f, setF] = useState<any>(ed); const [er, setEr] = useState(''); const [env, setEnv] = useState(false); const novo = !ed.id;
  const set = (k: string, v: any) => setF((x: any) => ({ ...x, [k]: v })); const plano = (i: number, k: string, v: any) => set('planos', f.planos.map((p: any, n: number) => (n === i ? { ...p, [k]: v } : p)));
  function logo(file?: File) { if (!file) return; if (file.size > 150_000) { setEr('A logomarca deve ter até 150 KB.'); return; } const r = new FileReader(); r.onload = () => set('logo_url', String(r.result)); r.readAsDataURL(file); }
  async function salvar(e: FormEvent) { e.preventDefault(); setEr(''); setEnv(true); try { await api('produto_salvar', { ...f, lancamento_em: f.lancamento_em ? new Date(f.lancamento_em).toISOString() : null }); aviso('Produto salvo.'); fechar(true); } catch (x: any) { setEr(x.message); } finally { setEnv(false); } }
  return (<div className="modal-fundo"><form className="modal grande" onSubmit={salvar}><h3>{novo ? 'Novo produto ou serviço' : `Editar ${ed.nome}`}</h3>
    <div className="grid2"><label>Nome<input value={f.nome} onChange={(e) => set('nome', e.target.value)} required minLength={2} /></label>
      <label>Identificador exclusivo{novo ? '' : ' (fixo)'}<input value={f.slug} disabled={!novo} onChange={(e) => set('slug', e.target.value.toLowerCase())} placeholder="ex.: meu-app" required /></label>
      <label>Categoria<input value={f.categoria ?? ''} onChange={(e) => set('categoria', e.target.value)} /></label>
      <label>Modelo de comercialização<select value={f.modelo} onChange={(e) => set('modelo', e.target.value)}>{MODELOS.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></label>
      <label>URL da página de vendas<input value={f.url_vendas ?? ''} onChange={(e) => set('url_vendas', e.target.value)} placeholder="https://" /></label><label>URL do sistema<input value={f.url_sistema ?? ''} onChange={(e) => set('url_sistema', e.target.value)} placeholder="https://" /></label>
      <label>Data e hora de lançamento<input type="datetime-local" value={paraLocal(f.lancamento_em)} onChange={(e) => set('lancamento_em', e.target.value)} /></label>
      <label>Responsável comercial<select value={f.responsavel_id} onChange={(e) => set('responsavel_id', e.target.value)}><option value="">—</option>{responsaveis.map((r: any) => <option key={r.user_id} value={r.user_id}>{r.nome}</option>)}</select></label>
      <label>WhatsApp comercial<input value={f.whatsapp ?? ''} onChange={(e) => set('whatsapp', e.target.value)} placeholder="5563999990000" /></label><label>Link do grupo de WhatsApp<input value={f.grupo_url ?? ''} onChange={(e) => set('grupo_url', e.target.value)} placeholder="https://chat.whatsapp.com/…" /></label></div>
    <label>Descrição<textarea value={f.descricao ?? ''} onChange={(e) => set('descricao', e.target.value)} /></label>
    <label>Logomarca (PNG, JPG, WEBP ou SVG até 150 KB){f.logo_url && <img className="prev-logo" src={f.logo_url} alt="Logomarca" />}<input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" onChange={(e) => logo(e.target.files?.[0])} /></label>
    <label className="chk"><input type="checkbox" checked={f.ativo} onChange={(e) => set('ativo', e.target.checked)} /> Produto ativo (inativo bloqueia o recebimento de eventos)</label>
    <h4>Planos e valores</h4>{f.planos.map((p: any, i: number) => <div className="plano-l" key={i}><input placeholder="código" value={p.codigo} onChange={(e) => plano(i, 'codigo', e.target.value.toLowerCase())} /><input placeholder="nome" value={p.nome} onChange={(e) => plano(i, 'nome', e.target.value)} /><input placeholder="valor R$" inputMode="decimal" value={p.valor} onChange={(e) => plano(i, 'valor', e.target.value.replace(',', '.'))} />
      <select value={p.periodicidade} onChange={(e) => plano(i, 'periodicidade', e.target.value)}><option value="mensal">Mensal</option><option value="anual">Anual</option><option value="unico">Único</option><option value="negociavel">Negociável</option></select><button type="button" className="b2 perigo" onClick={() => set('planos', f.planos.filter((_: any, n: number) => n !== i))}>Remover</button></div>)}
    <button type="button" className="b2" onClick={() => set('planos', [...f.planos, { codigo: '', nome: '', valor: '', periodicidade: 'mensal', ativo: true }])}>+ Plano</button>
    {er && <p className="erro" role="alert">{er}</p>}<div className="acoes-p"><button className="b1" disabled={env}>{env ? 'Salvando…' : 'Salvar'}</button><button type="button" className="b2" onClick={() => fechar()}>Cancelar</button></div></form></div>);
}
function Funil({ p, api, pode, aviso, fechar }: any) {
  const [tick, setTick] = useState(0); const { d, erro } = useD(api, 'funil', { produto_id: p.id }, tick); const [nome, setNome] = useState(''); const [tipo, setTipo] = useState('aberta'); const edita = pode('produtos');
  async function run(acao: string, dados: object, msg?: string) { try { await api(acao, { produto_id: p.id, ...dados }); if (msg) aviso(msg); setTick((t) => t + 1); } catch (e: any) { aviso(e.message); } }
  function mover(i: number, dir: number) { const ids = d.etapas.map((e: any) => e.id); const j = i + dir; if (j < 0 || j >= ids.length) return; [ids[i], ids[j]] = [ids[j], ids[i]]; run('etapas_ordenar', { ids }); }
  return (<div className="modal-fundo"><div className="modal grande"><h3>Funil de {p.nome}</h3>{!d ? <Carrega d={d} erro={erro} /> : (<><div className="tabela"><table><tbody>{d.etapas.map((e: any, i: number) => <tr key={e.id}><td><span className="pt" style={{ background: e.cor }} /> {edita ? <input defaultValue={e.nome} onBlur={(ev) => ev.target.value !== e.nome && ev.target.value.trim().length > 1 && run('etapa_salvar', { id: e.id, nome: ev.target.value, tipo: e.tipo, cor: e.cor }, 'Etapa renomeada.')} /> : e.nome}</td><td><small>{e.tipo === 'ganha' ? 'venda' : e.tipo === 'perdida' ? 'perdida' : 'em andamento'}</small></td><td>{e.qtd} negoc.</td>
      <td>{edita && <><button className="b2" onClick={() => mover(i, -1)} aria-label="Subir">↑</button> <button className="b2" onClick={() => mover(i, 1)} aria-label="Descer">↓</button> <button className="b2 perigo" onClick={() => confirm(`Excluir a etapa "${e.nome}"?`) && run('etapa_excluir', { id: e.id }, 'Etapa excluída.')}>Excluir</button></>}</td></tr>)}</tbody></table></div>
      {edita && <form className="plano-l" onSubmit={(e) => { e.preventDefault(); run('etapa_salvar', { nome, tipo }, 'Etapa criada.'); setNome(''); }}><input placeholder="Nova etapa" value={nome} onChange={(e) => setNome(e.target.value)} required minLength={2} /><select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="aberta">Em andamento</option><option value="ganha">Venda realizada</option><option value="perdida">Perdida</option></select><button className="b1">Adicionar</button></form>}</>)}
    <button className="b2" onClick={fechar}>Fechar</button></div></div>);
}

// ---------- Integrações ----------
export function Integracoes({ api, produto, produtos, pode, aviso, tick, recarregar }: any) {
  const { d, erro } = useD(api, 'integracoes', { produto_id: produto }, tick); const [f, setF] = useState<any>(null); const [chave, setChave] = useState<{ id: string; v: string } | null>(null); const [log, setLog] = useState<any>(null); const [teste, setTeste] = useState<any>({}); const [er, setEr] = useState('');
  if (!d) return <Carrega d={d} erro={erro} />; const edita = pode('integracoes');
  async function run(acao: string, dados: object, msg?: string) { try { const r = await api(acao, dados); if (msg) aviso(msg); recarregar(); return r; } catch (e: any) { aviso(e.message); } }
  async function criar(e: FormEvent) { e.preventDefault(); setEr(''); try { await api('integracao_salvar', f); setF(null); aviso('Integração criada. Gere a chave de API.'); recarregar(); } catch (x: any) { setEr(x.message); } }
  async function gerar(i: any) { if (i.chave_prefixo && !i.chave_revogada_em && !confirm('Gerar uma nova chave invalida a anterior. Continuar?')) return; const r = await run('integracao_chave', { id: i.id }); if (r?.chave) setChave({ id: i.id, v: r.chave }); }
  async function testar(i: any) { const r = await run('integracao_testar', { id: i.id, chave: teste[i.id] ?? '' }); setTeste({ ...teste, [i.id + 'r']: r ? (r.ok ? `Conexão OK — produto ${r.produto?.nome}` : r.erro) : 'Falha ao testar' }); }
  const exemplo = (i: any) => `curl -X POST ${d.api}/eventos \\\n  -H "Content-Type: application/json" -H "x-api-key: $CRM_API_KEY" \\\n  -d '{"evento":"cadastro_interessado","id_evento":"pedido-0001","cliente":{"nome":"Maria","whatsapp":"63999990000"},"plano":"basico","consentimento":true}'`;
  return (<>{edita && <p><button className="b1" onClick={() => setF({ produto_id: produto || produtos[0]?.id, nome: '', dominio: '', tipo: 'pagina_vendas', descricao: '' })}>+ Nova integração</button></p>}
    {f && <form className="modal inline grid2" onSubmit={criar}><h3>Nova integração</h3><label>Produto<select value={f.produto_id} onChange={(e) => setF({ ...f, produto_id: e.target.value })}>{produtos.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>
      <label>Nome<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required minLength={2} /></label><label>Domínio de origem<input value={f.dominio} onChange={(e) => setF({ ...f, dominio: e.target.value })} placeholder="meusite.com.br" /></label>
      <label>Tipo<select value={f.tipo} onChange={(e) => setF({ ...f, tipo: e.target.value })}><option value="pagina_vendas">Página de vendas</option><option value="sistema">Sistema</option><option value="aplicativo">Aplicativo</option><option value="outro">Outro</option></select></label>
      <label>Descrição<input value={f.descricao} onChange={(e) => setF({ ...f, descricao: e.target.value })} /></label>{er && <p className="erro">{er}</p>}<div className="acoes-p"><button className="b1">Criar</button><button type="button" className="b2" onClick={() => setF(null)}>Cancelar</button></div></form>}
    <div className="cards-p">{d.itens.map((i: any) => (<div key={i.id} className="cartao-p"><div className="cp-t"><div><b>{i.nome}</b><small>{i.produto} · {i.tipo.replace('_', ' ')} · {i.dominio ?? 'sem domínio fixo'}</small></div><em className={i.ativo ? 'on' : 'off'}>{i.ativo ? 'Ativa' : 'Desativada'}</em></div>
      <p><small>Identificador: <code>{i.slug}</code> · Chave: {i.interna ? 'interna (sem chave)' : i.chave_revogada_em ? 'revogada' : i.chave_prefixo ?? 'não gerada'} · Último uso: {dt(i.ultimo_uso_em)} · Erros (7 dias): {i.erros_7d}</small></p>
      {chave?.id === i.id && <div className="chave-nova"><b>Sua chave (aparece uma única vez — guarde em variável de ambiente do servidor):</b><code>{chave!.v}</code><button className="b2" onClick={() => copiar(chave!.v, aviso)}>Copiar chave</button></div>}
      <div className="acoes-p">{edita && !i.interna && <button className="b2" onClick={() => gerar(i)}>{i.chave_prefixo && !i.chave_revogada_em ? 'Gerar nova chave' : 'Gerar chave'}</button>}
        {edita && !i.interna && i.chave_prefixo && !i.chave_revogada_em && <button className="b2 perigo" onClick={() => confirm('Revogar a chave? O projeto integrado deixará de enviar dados.') && run('integracao_revogar', { id: i.id }, 'Chave revogada.')}>Revogar chave</button>}
        {edita && !i.interna && <button className="b2" onClick={() => run('integracao_ativar', { id: i.id, ativo: !i.ativo }, i.ativo ? 'Integração desativada.' : 'Integração ativada.')}>{i.ativo ? 'Desativar' : 'Ativar'}</button>}
        <button className="b2" onClick={async () => setLog({ i, itens: (await api('integracao_log', { id: i.id }).catch(() => ({ itens: [] }))).itens })}>Histórico e erros</button>
        <button className="b2" onClick={() => copiar(`URL: ${d.api}\nHeader: x-api-key\nProduto: ${i.produto_slug}\n\n${exemplo(i)}`, aviso)}>Copiar instruções</button></div>
      {!i.interna && edita && <div className="teste"><input type="password" autoComplete="off" placeholder="Cole a chave para testar a conexão" value={teste[i.id] ?? ''} onChange={(e) => setTeste({ ...teste, [i.id]: e.target.value })} /><button className="b2" onClick={() => testar(i)} disabled={!teste[i.id]}>Testar conexão</button>{teste[i.id + 'r'] && <small>{teste[i.id + 'r']}</small>}</div>}
      <details><summary>Documentação e exemplos</summary><p className="mini">Endpoints: <code>POST {d.api}/ping</code> e <code>POST {d.api}/eventos</code>. Envie o cabeçalho <code>x-api-key</code> sempre pelo servidor. O campo <code>id_evento</code> é obrigatório e evita duplicidade em reenvios.</p><pre>{exemplo(i)}</pre>
        <p className="mini">Next.js (route handler): use <code>process.env.CRM_API_KEY</code> e <code>fetch(`${'${process.env.CRM_API_URL}'}/eventos`)</code>. Eventos: cadastro_interessado, atualizacao_cliente, interesse_produto, oportunidade_criada, clique_whatsapp, clique_grupo, inicio_cadastro, inicio_contratacao, venda_confirmada, pagamento_confirmado, assinatura_ativada, assinatura_vencida, assinatura_cancelada, assinatura_reativada. Use “Copiar prompt de integração” em Produtos para o guia completo.</p></details></div>))}
      {!d.itens.length && <p className="mut">Nenhuma integração cadastrada.</p>}</div>
    {log && <div className="modal-fundo"><div className="modal grande"><h3>Histórico — {log.i.nome}</h3><div className="tabela"><table><thead><tr><th>Quando</th><th>Evento</th><th>Status</th><th>Detalhe</th></tr></thead><tbody>{log.itens.map((l: any, n: number) => <tr key={n}><td>{dt(l.criado_em)}</td><td>{l.evento}</td><td>{l.status}</td><td><small>{l.erro ?? l.id_externo ?? ''}</small></td></tr>)}{!log.itens.length && <tr><td colSpan={4} className="mut">Sem registros.</td></tr>}</tbody></table></div><button className="b2" onClick={() => setLog(null)}>Fechar</button></div></div>}</>);
}

// ---------- Lançamentos ----------
export function Lancamentos({ api, produto, produtos, pode, aviso, tick, recarregar }: any) {
  const { d, erro } = useD(api, 'lancamentos', { produto_id: produto }, tick); const [f, setF] = useState<any>(null);
  if (!d) return <Carrega d={d} erro={erro} />;
  async function salvar(e: FormEvent) { e.preventDefault(); try { await api('lancamento_salvar', { ...f, data_hora: f.data_hora ? new Date(f.data_hora).toISOString() : null }); setF(null); aviso('Lançamento salvo.'); recarregar(); } catch (x: any) { aviso(x.message); } }
  return (<>{pode('lancamentos') && <p><button className="b1" onClick={() => setF({ produto_id: produto || produtos[0]?.id, nome: '', data_hora: '', vagas: 0, grupo_url: '', status: 'planejado' })}>+ Novo lançamento</button></p>}
    {f && <form className="modal inline grid2" onSubmit={salvar}><h3>{f.id ? 'Editar' : 'Novo'} lançamento</h3><label>Produto<select value={f.produto_id} disabled={!!f.id} onChange={(e) => setF({ ...f, produto_id: e.target.value })}>{produtos.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label><label>Nome<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></label>
      <label>Data e hora<input type="datetime-local" value={paraLocal(f.data_hora)} onChange={(e) => setF({ ...f, data_hora: e.target.value })} /></label><label>Meta de vagas/assinantes (0 = sem meta)<input type="number" min={0} value={f.vagas} onChange={(e) => setF({ ...f, vagas: e.target.value })} /></label>
      <label>Link do grupo<input value={f.grupo_url ?? ''} onChange={(e) => setF({ ...f, grupo_url: e.target.value })} placeholder="https://" /></label><label>Status<select value={f.status} onChange={(e) => setF({ ...f, status: e.target.value })}><option value="planejado">Planejado</option><option value="aberto">Aberto</option><option value="encerrado">Encerrado</option><option value="cancelado">Cancelado</option></select></label>
      <div className="acoes-p"><button className="b1">Salvar</button><button type="button" className="b2" onClick={() => setF(null)}>Cancelar</button></div></form>}
    <div className="cards-p">{d.itens.map((l: any) => (<div className="cartao-p" key={l.id}><div className="cp-t"><div><b>{l.nome}</b><small>{l.produto} · {dt(l.data_hora)}</small></div><em className="on">{l.status}</em></div>
      <div className="kpis mini-k"><div className="kpi"><b>{l.interessados}</b><span>Interessados</span></div><div className="kpi"><b>{l.participantes}</b><span>Participantes confirmados</span></div><div className="kpi"><b>{l.lista_espera}</b><span>Lista de espera</span></div><div className="kpi"><b>{l.vendas}</b><span>Vendas confirmadas</span></div>
        {l.vagas > 0 && <div className="kpi"><b>{Math.min(l.vendas, l.vagas)} de {l.vagas}</b><span>Vagas preenchidas</span><small>restam {Math.max(0, l.vagas - l.vendas)}</small></div>}</div>
      <small>Vaga conta somente após contratação confirmada.</small>{pode('lancamentos') && <p><button className="b2" onClick={() => setF({ ...l })}>Editar</button></p>}</div>))}{!d.itens.length && <p className="mut">Nenhum lançamento.</p>}</div></>);
}

// ---------- Assinaturas, Financeiro ----------
export function Assinaturas({ api, produto, tick }: any) {
  const { d, erro } = useD(api, 'assinaturas', { produto_id: produto }, tick); if (!d) return <Carrega d={d} erro={erro} />;
  return <div className="tabela"><table><thead><tr><th>Cliente</th><th>Produto</th><th>Plano</th><th>Valor</th><th>Status</th><th>Início</th><th>Vencimento</th></tr></thead><tbody>{d.itens.map((s: any) => <tr key={s.id}><td><b>{s.nome}</b><br /><small>{fone(s.whatsapp)}</small></td><td>{s.produto}</td><td>{s.plano?.toUpperCase() ?? '—'}</td><td>{brl(s.valor)}/{s.periodicidade === 'anual' ? 'ano' : 'mês'}</td><td>{s.status}</td><td>{dia(s.inicio_em)}</td><td>{dia(s.vencimento_em)}</td></tr>)}{!d.itens.length && <tr><td colSpan={7} className="mut">Nenhuma assinatura confirmada ainda. Assinaturas de cortesia ou liberadas manualmente não contam.</td></tr>}</tbody></table></div>;
}
export function Financeiro({ api, produto, produtos, tick }: any) {
  const { d, erro } = useD(api, 'financeiro', { produto_id: produto }, tick); if (!d) return <Carrega d={d} erro={erro} />; const t = d.totais;
  const k = (n: string, v: any) => <div className="kpi" key={n}><b>{v}</b><span>{n}</span></div>;
  return (<><p className="mini">Visão consolidada alimentada pelas integrações e pelo sistema. O CRM não processa pagamentos nem confunde a cobrança que seus clientes fazem dentro dos aplicativos deles com a receita da empresa.</p>
    <div className="kpis">{[k('MRR', brl(t.mrr)), k('ARR', brl(t.arr)), k('Vendas avulsas', brl(t.avulsas)), k('Serviços', brl(t.servicos)), k('Recebido', brl(t.recebido)), k('Pendente', brl(t.pendente)), k('Vencido', brl(t.vencido)), k('Estornos', brl(t.estornos)), k('Cancelamentos', t.cancelamentos)]}</div>
    {produtos.length > 1 && !produto && <section className="bloco"><h3>Receita por produto</h3><Barras itens={d.por_produto.map((p: any) => [p.nome, p.recebido])} fmt={brl} /></section>}
    <section className="bloco"><h3>Pagamentos</h3><div className="tabela"><table><thead><tr><th>Cliente</th><th>Produto</th><th>Tipo</th><th>Valor</th><th>Status</th><th>Pago em</th></tr></thead><tbody>{d.pagamentos.map((p: any) => <tr key={p.id}><td>{p.nome ?? '—'}</td><td>{p.produto}</td><td>{p.tipo}</td><td>{brl(p.valor)}</td><td>{p.status}</td><td>{dt(p.pago_em)}</td></tr>)}{!d.pagamentos.length && <tr><td colSpan={6} className="mut">Nenhum pagamento registrado.</td></tr>}</tbody></table></div></section></>);
}

// ---------- Marketing ----------
export function Marketing({ api, produto, produtos, aviso, tick, recarregar }: any) {
  const { d, erro } = useD(api, 'marketing', { produto_id: produto }, tick); const [f, setF] = useState<any>({ campanha: '', valor: '', produto_id: '' });
  if (!d) return <Carrega d={d} erro={erro} />;
  async function inv(e: FormEvent) { e.preventDefault(); try { await api('investimento_salvar', { ...f, produto_id: produto || f.produto_id || produtos[0]?.id }); setF({ campanha: '', valor: '', produto_id: f.produto_id }); aviso('Investimento registrado.'); recarregar(); } catch (x: any) { aviso(x.message); } }
  const pct = (n: number | null) => (n == null ? '—' : `${(n * 100).toFixed(0)}%`);
  return (<><p className="mini">Cliques não são vendas: vendas confirmadas vêm somente de pagamentos/assinaturas confirmados.</p>
    <div className="kpis">{d.cliques.map((c: any) => <div className="kpi" key={c.tipo}><b>{c.n}</b><span>{c.tipo.replace(/_/g, ' ')}</span></div>)}</div>
    <div className="tabela"><table><thead><tr><th>Produto</th><th>Campanha</th><th>Origem</th><th>Cadastros</th><th>Vendas confirmadas</th><th>Investimento</th><th>Custo/interessado</th><th>CAC</th><th>ROI</th></tr></thead><tbody>{d.campanhas.map((c: any, n: number) => <tr key={n}><td>{c.produto}</td><td>{c.campanha}</td><td>{c.origem}</td><td>{c.cadastros}</td><td>{c.conversoes}</td><td>{brl(c.investimento || null)}</td><td>{brl(c.custo_por_interessado)}</td><td>{brl(c.cac)}</td><td>{pct(c.roi)}</td></tr>)}{!d.campanhas.length && <tr><td colSpan={9} className="mut">Sem dados de campanhas ainda.</td></tr>}</tbody></table></div>
    <form className="modal inline grid2" onSubmit={inv}><h3>Registrar investimento em campanha</h3>{!produto && <label>Produto<select value={f.produto_id} onChange={(e) => setF({ ...f, produto_id: e.target.value })}>{produtos.map((p: any) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}
      <label>Campanha (igual ao utm_campaign)<input value={f.campanha} onChange={(e) => setF({ ...f, campanha: e.target.value })} required /></label><label>Valor investido (R$)<input inputMode="decimal" value={f.valor} onChange={(e) => setF({ ...f, valor: e.target.value.replace(',', '.') })} required /></label><button className="b1">Registrar</button></form></>);
}

// ---------- Relatórios ----------
export function Relatorios({ api, produto, pode, aviso }: any) {
  const [tipo, setTipo] = useState('clientes'); const [linhas, setLinhas] = useState<any[] | null>(null); const [er, setEr] = useState('');
  useEffect(() => { setLinhas(null); setEr(''); api('relatorio', { tipo, produto_id: produto }).then((r: any) => setLinhas(r.linhas)).catch((e: any) => setEr(e.message)); }, [api, tipo, produto]);
  async function baixar() { try { const r = await api('relatorio', { tipo, produto_id: produto, csv: true }); const blob = new Blob([csv(r.linhas)], { type: 'text/csv;charset=utf-8' }); const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `relatorio-${tipo}.csv`; a.click(); URL.revokeObjectURL(a.href); } catch (e: any) { aviso(e.message); } }
  const cols = useMemo(() => (linhas?.length ? Object.keys(linhas[0]) : []), [linhas]);
  return (<><div className="filtros"><label>Relatório<select value={tipo} onChange={(e) => setTipo(e.target.value)}><option value="clientes">Clientes e negociações</option><option value="vendas">Vendas e pagamentos</option><option value="assinaturas">Assinaturas</option></select></label>{pode('exportar') && <button className="b2" onClick={baixar} disabled={!linhas?.length}>Exportar CSV</button>}</div>
    {er ? <p className="erro">{er}</p> : !linhas ? <p className="mut">Carregando…</p> : <div className="tabela"><table><thead><tr>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead><tbody>{linhas.slice(0, 200).map((l, i) => <tr key={i}>{cols.map((c) => <td key={c}>{String(l[c] ?? '—').slice(0, 60)}</td>)}</tr>)}{!linhas.length && <tr><td className="mut">Sem dados.</td></tr>}</tbody></table></div>}</>);
}

// ---------- Equipe e configurações ----------
export function Equipe({ api, aviso, tick }: any) {
  const [t2, setT2] = useState(0); const { d, erro } = useD(api, 'equipe', {}, tick + t2); const vazio = { nome: '', email: '', senha: '', permissoes: ['ver'], produtos: [] as string[], so_proprias: false }; const [f, setF] = useState<any>(vazio); const [er, setEr] = useState('');
  const tog = (arr: string[], p: string) => (arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p]);
  async function criar(e: FormEvent) { e.preventDefault(); setEr(''); try { await api('equipe_criar', f); setF(vazio); aviso('Usuário criado.'); setT2((t) => t + 1); } catch (x: any) { setEr(x.message); } }
  async function alt(u: any, patch: object) { try { await api('equipe_editar', { user_id: u.user_id, ...patch }); setT2((t) => t + 1); } catch (x: any) { aviso(x.message); } }
  if (!d) return <Carrega d={d} erro={erro} />;
  const Produtos = ({ v, on }: any) => <div className="perms"><small>Produtos liberados (nenhum marcado = todos):</small>{d.produtos.map((p: any) => <label key={p.id}><input type="checkbox" checked={v.includes(p.id)} onChange={() => on(tog(v, p.id))} /> {p.nome}</label>)}</div>;
  return (<><p className="mini">Não existe cadastro público de administradores: todo acesso é criado aqui por quem tem permissão de administração. As permissões são validadas no servidor.</p>
    <div className="tabela"><table><thead><tr><th>Usuário</th><th>Permissões</th><th>Escopo</th><th>Ativo</th></tr></thead><tbody>{d.usuarios.map((u: any) => <tr key={u.user_id}><td><b>{u.nome}</b><br /><small>{u.email} · {u.papel === 'admin' ? 'administrador geral' : 'atendente'}</small></td>
      <td>{u.papel === 'admin' ? 'Todas' : <div className="perms">{PERMS_NOVAS.map(([k, n]) => <label key={k}><input type="checkbox" checked={u.permissoes.includes(k)} onChange={() => alt(u, { permissoes: tog(u.permissoes, k) })} /> {n}</label>)}</div>}</td>
      <td>{u.papel === 'admin' ? 'Todos os produtos' : <><Produtos v={u.produtos} on={(p: string[]) => alt(u, { produtos: p })} /><label><input type="checkbox" checked={u.so_proprias} onChange={(e) => alt(u, { so_proprias: e.target.checked })} /> Apenas as próprias negociações</label></>}</td>
      <td>{u.papel === 'admin' ? 'Sim' : <input type="checkbox" checked={u.ativo} onChange={(e) => alt(u, { ativo: e.target.checked })} />}</td></tr>)}</tbody></table></div>
    <form className="modal inline" onSubmit={criar}><h3>Novo usuário do CRM</h3><label>Nome<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></label><label>E-mail (login)<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
      <label>Senha inicial (mín. 10 caracteres)<input type="password" autoComplete="new-password" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} minLength={10} required /></label>
      <div className="perms">{PERMS_NOVAS.map(([k, n]) => <label key={k}><input type="checkbox" checked={f.permissoes.includes(k)} onChange={() => setF({ ...f, permissoes: tog(f.permissoes, k) })} /> {n}</label>)}</div>
      <Produtos v={f.produtos} on={(p: string[]) => setF({ ...f, produtos: p })} /><label><input type="checkbox" checked={f.so_proprias} onChange={(e) => setF({ ...f, so_proprias: e.target.checked })} /> Apenas as próprias negociações</label>
      {er && <p className="erro">{er}</p>}<button className="b1">Criar usuário</button></form></>);
}
export function Config({ api, apiOld, Historico }: any) {
  const { d, erro } = useD(api, 'config', {}); if (!d) return <Carrega d={d} erro={erro} />;
  return (<><div className="kpis"><div className="kpi"><b>{d.contatos}</b><span>Clientes na base única</span></div><div className="kpi"><b>{d.negociacoes}</b><span>Negociações</span></div><div className="kpi"><b>{d.produtos}</b><span>Produtos</span></div><div className="kpi"><b>{d.integracoes}</b><span>Integrações</span></div></div>
    <section className="bloco"><h3>Privacidade e LGPD</h3><p className="mini">{d.politica} O registro de consentimento fica na ficha de cada cliente. Dados de um produto não são compartilhados com outro sem finalidade legítima e autorização.</p>
      <p className="mini">Backups de segurança das migrações: {d.backups ?? '—'}. Tabelas do CRM ficam fora da API pública; só as funções do servidor as acessam.</p></section>
    <section className="bloco"><h3>Histórico de alterações</h3><Historico api={apiOld} /></section></>);
}
