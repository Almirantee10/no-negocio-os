'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useState, type DragEvent, type FormEvent } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, crm } from '@/lib/crm';

type Sess = { access_token: string; refresh_token: string; exp: number };
const SK = 'nn_crm_sess';
const ETAPAS: [string, string, string][] = [['novo', 'Novo cadastro', '#dbeafe'], ['aguardando_contato', 'Aguardando contato', '#fef3c7'], ['contato_realizado', 'Contato realizado', '#e0e7ff'], ['interessado', 'Interessado', '#dcfce7'], ['no_grupo', 'No grupo de WhatsApp', '#ccfbf1'], ['aguardando_lancamento', 'Aguardando lançamento', '#fae8ff'], ['em_negociacao', 'Em negociação', '#ffedd5'], ['assinatura_realizada', 'Assinatura realizada', '#bbf7d0'], ['sem_interesse', 'Sem interesse', '#e5e7eb']];
const NOME_ETAPA = Object.fromEntries(ETAPAS.map((e) => [e[0], e[1]]));
const PERMS: [string, string][] = [['ver', 'Visualizar clientes'], ['editar', 'Editar cadastros'], ['atender', 'Realizar atendimentos'], ['movimentar', 'Movimentar negociações'], ['exportar', 'Exportar informações'], ['relatorios', 'Visualizar relatórios'], ['usuarios', 'Gerenciar usuários']];
const SUGESTOES = ['Entrar em contato', 'Enviar vídeo de apresentação', 'Apresentar o sistema', 'Esclarecer dúvidas', 'Retornar no dia do lançamento', 'Acompanhar contratação'];
const dt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const fone = (w: string) => `(${w.slice(2, 4)}) ${w.slice(4, 9)}-${w.slice(9)}`;
const wa = (c: any) => `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(`Olá, ${String(c.nome).split(' ')[0]}! Aqui é da equipe do NO NEGÓCIO O.S.`)}`;
const paraLocal = (v?: string | null) => { if (!v) return ''; const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

async function auth(path: string, body: object) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error_description ?? j.msg ?? 'Falha no login');
  return { access_token: j.access_token, refresh_token: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 } as Sess;
}

export function CrmApp() {
  const [sess, setSess] = useState<Sess | null>(null); const [eu, setEu] = useState<any>(null); const [pronto, setPronto] = useState(false);
  const [aba, setAba] = useState('dashboard'); const [aviso, setAviso] = useState('');
  const [aberto, setAberto] = useState<string | null>(null); const [novo, setNovo] = useState(false);
  const [tick, setTick] = useState(0);

  const jwt = useCallback(async () => {
    let s = sess; if (!s) throw new Error('Sessão encerrada');
    if (Date.now() > s.exp) { s = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token }); sessionStorage.setItem(SK, JSON.stringify(s)); setSess(s); }
    return s.access_token;
  }, [sess]);
  const api = useCallback(async (acao: string, d: object = {}) => { try { return await crm<any>(acao, d as any, await jwt()); } catch (e: any) { if (e.status === 401) { sair(); } throw e; } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jwt]);
  function sair() { sessionStorage.removeItem(SK); setSess(null); setEu(null); }
  const avisar = (m: string) => { setAviso(m); setTimeout(() => setAviso(''), 4000); };
  const recarregar = () => setTick((t) => t + 1);

  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem(SK) ?? 'null'); if (s) setSess(s); } catch { /* */ } setPronto(true); }, []);
  useEffect(() => { if (!sess) return; api('eu').then(setEu).catch(() => { setEu(null); if (sess) { /* sem acesso */ } }); }, [sess, api]);

  if (!pronto) return null;
  if (!sess) return <Login onOk={(s) => { sessionStorage.setItem(SK, JSON.stringify(s)); setSess(s); }} />;
  if (!eu) return <div className="crm-login"><div className="crm-box"><p>Verificando acesso…</p><button className="b2" onClick={sair}>Sair</button></div></div>;
  const pode = (p: string) => eu.permissoes.includes(p);
  const abas: [string, string, boolean][] = [['dashboard', 'Dashboard', pode('relatorios')], ['funil', 'Funil', pode('ver')], ['contatos', 'Contatos', pode('ver')], ['tarefas', 'Tarefas', pode('ver')], ['equipe', 'Usuários', pode('usuarios')], ['historico', 'Histórico', pode('usuarios')]];

  return (<div className="crm"><header className="crm-top"><strong>CRM · No Negócio O.S.</strong>
    <nav>{abas.filter((a) => a[2]).map(([k, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => setAba(k)}>{n}</button>)}</nav>
    <span className="crm-eu">{eu.nome} <button className="b2" onClick={sair}>Sair</button></span></header>
    {aviso && <div className="crm-aviso" role="status">{aviso}</div>}
    <main className="crm-main">
      {aba === 'dashboard' && <Dashboard api={api} tick={tick} />}
      {aba === 'funil' && <Funil api={api} tick={tick} pode={pode} abrir={setAberto} aviso={avisar} recarregar={recarregar} />}
      {aba === 'contatos' && <Contatos api={api} tick={tick} pode={pode} abrir={setAberto} aviso={avisar} novo={() => setNovo(true)} recarregar={recarregar} />}
      {aba === 'tarefas' && <Tarefas api={api} tick={tick} pode={pode} abrir={setAberto} recarregar={recarregar} />}
      {aba === 'equipe' && <Equipe api={api} aviso={avisar} />}
      {aba === 'historico' && <Historico api={api} />}
    </main>
    {aberto && <Ficha id={aberto} api={api} pode={pode} fechar={() => { setAberto(null); recarregar(); }} aviso={avisar} />}
    {novo && <NovoContato api={api} fechar={(id?: string) => { setNovo(false); recarregar(); if (id) setAberto(id); }} />}
  </div>);
}

function Login({ onOk }: { onOk: (s: Sess) => void }) {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [erro, setErro] = useState(''); const [env, setEnv] = useState(false);
  async function ir(e: FormEvent) { e.preventDefault(); setErro(''); setEnv(true); try { onOk(await auth('token?grant_type=password', { email: email.trim(), password: senha })); } catch { setErro('E-mail ou senha incorretos.'); } finally { setEnv(false); } }
  return (<div className="crm-login"><form className="crm-box" onSubmit={ir}><h1>Acesso restrito</h1><p className="mut">CRM da página de vendas</p>
    <label>E-mail<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
    {erro && <p className="erro" role="alert">{erro}</p>}<button className="b1" disabled={env}>{env ? 'Entrando…' : 'Entrar'}</button><a className="mut" href="/">← Voltar ao site</a></form></div>);
}

function useDados(api: any, acao: string, params: object, tick: number) {
  const [d, setD] = useState<any>(null); const [erro, setErro] = useState('');
  const k = JSON.stringify(params);
  useEffect(() => { let vivo = true; setErro(''); api(acao, JSON.parse(k)).then((r: any) => vivo && setD(r)).catch((e: any) => vivo && setErro(e.message)); return () => { vivo = false; }; }, [api, acao, k, tick]);
  return { d, erro };
}

function Dashboard({ api, tick }: any) {
  const { d, erro } = useDados(api, 'dashboard', {}, tick);
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  const t = d.totais; const pct = (x: number | null) => (x == null ? '—' : (x * 100).toFixed(1).replace('.', ',') + '%');
  const K = (n: string, v: any, s?: string) => <div className="kpi"><b>{v}</b><span>{n}</span>{s && <small>{s}</small>}</div>;
  const max = Math.max(1, ...d.serie.map((s: any) => s.n)); const maxO = Math.max(1, ...d.origens.map((s: any) => s.n));
  return (<><div className="kpis">
    {K('Interessados no lançamento', t.contatos, 'cadastros feitos na página')}{K('Visitantes mensurados', t.visitantes)}{K('Cadastros hoje', t.hoje)}{K('Últimos 7 dias', t.d7)}{K('Últimos 30 dias', t.d30)}
    {K('Conversão visitante → cadastro', pct(d.conversao_visitantes))}{K('Cliques para entrar no grupo', t.cliques_grupo, 'clique não confirma entrada')}{K('Participantes confirmados no grupo', t.no_grupo, 'confirmados manualmente no funil')}
    {K('Interessados no PRO', t.pro)}{K('Interessados no MASTER', t.master)}{K('Aguardando contato', t.aguardando)}{K('Em negociação', t.negociacao)}{K('Assinaturas confirmadas', t.assinaturas_confirmadas, 'pagamento confirmado no sistema')}{K('Vagas preenchidas', `${t.assinaturas_confirmadas} de ${t.vagas_total}`, 'só conta pagamento confirmado')}{K('Lista de espera', t.lista_espera)}
    {K('Conversão comercial', pct(d.conversao_comercial))}{K('Tarefas atrasadas', t.tarefas_atrasadas)}</div>
    <div className="graf"><section><h3>Cadastros por dia (30 dias)</h3><svg viewBox="0 0 600 160" role="img" aria-label="Cadastros por dia">
      {d.serie.map((s: any, i: number) => { const h = (s.n / max) * 120; return <g key={s.dia}><rect x={i * 20 + 4} y={140 - h} width="14" height={h} rx="3" fill="#22c55e"><title>{`${s.dia}: ${s.n}`}</title></rect>{i % 5 === 0 && <text x={i * 20 + 4} y="156" fontSize="10" fill="#9ca3af">{s.dia.slice(5)}</text>}</g>; })}</svg></section>
      <section><h3>Origem dos interessados</h3>{d.origens.length === 0 && <p className="mut">Sem cadastros ainda.</p>}{d.origens.map((o: any) => <div className="barra" key={o.origem}><span>{o.origem}</span><i style={{ width: `${(o.n / maxO) * 100}%` }} /><b>{o.n}</b></div>)}</section></div></>);
}

function Cartao({ c, abrir, arrastar }: any) {
  return <div className="card" draggable onDragStart={(e: DragEvent) => arrastar(e, c)} onClick={() => abrir(c.id)} role="button" tabIndex={0} onKeyDown={(e) => e.key === 'Enter' && abrir(c.id)}>
    <b>{c.nome}</b><small>{fone(c.whatsapp)}</small>
    <div className="tags">{c.plano_interesse && <span>{c.plano_interesse.toUpperCase()}</span>}{c.clique_grupo_em && <span title="Clicou no convite do grupo">clicou no grupo</span>}{c.grupo_confirmado && <span className="ok">no grupo ✓</span>}{c.origem && <span>{c.origem}</span>}</div></div>;
}
function Funil({ api, tick, pode, abrir, aviso, recarregar }: any) {
  const { d, erro } = useDados(api, 'kanban', {}, tick); const [lista, setLista] = useState<any[]>([]); const [sobre, setSobre] = useState('');
  useEffect(() => { if (d) setLista(d.contatos); }, [d]);
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  const arrastar = (e: DragEvent, c: any) => e.dataTransfer.setData('text/plain', c.id);
  async function soltar(e: DragEvent, status: string) {
    e.preventDefault(); setSobre(''); const id = e.dataTransfer.getData('text/plain'); const c = lista.find((x) => x.id === id); if (!c || c.status === status) return;
    if (!pode('movimentar')) return aviso('Você não tem permissão para movimentar.');
    if (status === 'assinatura_realizada' && !confirm('Confirmar manualmente que a assinatura foi realizada?')) return;
    if (status === 'no_grupo' && !confirm('Confirmar manualmente que o cliente entrou no grupo?')) return;
    const antes = lista; setLista(lista.map((x) => (x.id === id ? { ...x, status } : x)));
    try { await api('mover', { id, status }); } catch (x: any) { setLista(antes); aviso(x.message); recarregar(); }
  }
  return <div className="funil">{ETAPAS.map(([k, n, cor]) => { const cs = lista.filter((c) => c.status === k);
    return <section key={k} className={`col ${sobre === k ? 'sobre' : ''}`} onDragOver={(e) => { e.preventDefault(); setSobre(k); }} onDragLeave={() => setSobre('')} onDrop={(e) => soltar(e, k)}>
      <h3 style={{ background: cor }}>{n} <em>{cs.length}</em></h3>{cs.map((c) => <Cartao key={c.id} c={{ ...c }} abrir={abrir} arrastar={arrastar} />)}</section>; })}</div>;
}

function Contatos({ api, tick, pode, abrir, aviso, novo, recarregar }: any) {
  const [f, setF] = useState<any>({ q: '', status: '', campanha: '', plano: '', de: '', ate: '', ordem: 'desc' });
  const [q, setQ] = useState(f); useEffect(() => { const t = setTimeout(() => setQ(f), 300); return () => clearTimeout(t); }, [f]);
  const { d, erro } = useDados(api, 'listar', q, tick);
  const dup = useMemo(() => new Set<string>(d?.duplicados.fones ?? []), [d]); const dupN = useMemo(() => new Set<string>(d?.duplicados.nomes ?? []), [d]);
  const set = (k: string, v: string) => setF((o: any) => ({ ...o, [k]: v }));
  async function exportar() { try { const r = await api('exportar', q); const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.csv], { type: 'text/csv;charset=utf-8' })); a.download = `contatos-${new Date().toISOString().slice(0, 10)}.csv`; a.click(); } catch (e: any) { aviso(e.message); } }
  async function excluir(c: any) { if (!confirm(`Excluir ${c.nome}? Esta ação não pode ser desfeita.`)) return; try { await api('excluir', { id: c.id }); aviso('Registro excluído.'); recarregar(); } catch (e: any) { aviso(e.message); } }
  return (<><div className="filtros">
    <input placeholder="Buscar nome ou telefone" value={f.q} onChange={(e) => set('q', e.target.value)} />
    <select value={f.status} onChange={(e) => set('status', e.target.value)}><option value="">Todos os status</option>{ETAPAS.map((e) => <option key={e[0]} value={e[0]}>{e[1]}</option>)}</select>
    <select value={f.campanha} onChange={(e) => set('campanha', e.target.value)}><option value="">Todas as campanhas</option>{(d?.campanhas ?? []).map((c: string) => <option key={c}>{c}</option>)}</select>
    <select value={f.plano} onChange={(e) => set('plano', e.target.value)}><option value="">Qualquer plano</option><option value="pro">PRO</option><option value="master">MASTER</option></select>
    <label>De <input type="date" value={f.de} onChange={(e) => set('de', e.target.value)} /></label><label>Até <input type="date" value={f.ate} onChange={(e) => set('ate', e.target.value)} /></label>
    <button className="b2" onClick={() => set('ordem', f.ordem === 'desc' ? 'asc' : 'desc')}>Cadastro {f.ordem === 'desc' ? '↓ recentes' : '↑ antigos'}</button>
    {pode('editar') && <button className="b1" onClick={novo}>+ Novo contato</button>}{pode('exportar') && <button className="b2" onClick={exportar}>Exportar CSV</button>}</div>
    {erro && <p className="erro">{erro}</p>}{!d && !erro && <p className="mut">Carregando…</p>}
    {d && <div className="tabela"><table><thead><tr><th>Nome</th><th>WhatsApp</th><th>Status</th><th>Origem / campanha</th><th>Plano</th><th>Cadastro</th><th>Próx. contato</th><th></th></tr></thead><tbody>
      {d.contatos.length === 0 && <tr><td colSpan={8} className="mut">Nenhum contato encontrado.</td></tr>}
      {d.contatos.map((c: any) => <tr key={c.id} onClick={() => abrir(c.id)}><td>{c.nome}{(dup.has(c.whatsapp) || dupN.has(c.nome.toLowerCase())) && <span className="dup" title="Possível duplicidade">duplicado?</span>}</td><td>{fone(c.whatsapp)}</td><td>{NOME_ETAPA[c.status]}</td><td>{c.origem ?? '—'}{c.campanha ? ` / ${c.campanha}` : ''}</td><td>{c.plano_interesse?.toUpperCase() ?? '—'}</td><td>{dt(c.cadastrado_em)}</td><td>{dt(c.proximo_contato)}</td>
        <td onClick={(e) => e.stopPropagation()}><a className="b2" href={wa(c)} target="_blank" rel="noopener noreferrer">WhatsApp</a> {pode('editar') && <button className="b2 perigo" onClick={() => excluir(c)}>Excluir</button>}</td></tr>)}</tbody></table></div>}</>);
}

function Tarefas({ api, tick, pode, abrir, recarregar }: any) {
  const { d, erro } = useDados(api, 'tarefas', {}, tick); const [fil, setFil] = useState('pendentes');
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  const agora = Date.now(); const lista = d.tarefas.filter((t: any) => (fil === 'concluidas' ? t.concluida_em : fil === 'atrasadas' ? !t.concluida_em && t.vencimento && +new Date(t.vencimento) < agora : !t.concluida_em));
  return (<><div className="filtros">{['pendentes', 'atrasadas', 'concluidas'].map((k) => <button key={k} className={fil === k ? 'b1' : 'b2'} onClick={() => setFil(k)}>{k[0].toUpperCase() + k.slice(1)}</button>)}</div>
    {lista.length === 0 && <p className="mut">Nenhuma tarefa aqui.</p>}
    {lista.map((t: any) => { const atras = !t.concluida_em && t.vencimento && +new Date(t.vencimento) < agora; return <div className={`tarefa ${atras ? 'atrasada' : ''}`} key={t.id}>
      {pode('atender') && <input type="checkbox" checked={!!t.concluida_em} onChange={async () => { await api('tarefa_concluir', { tarefa_id: t.id, concluida: !t.concluida_em }); recarregar(); }} aria-label="Concluir" />}
      <div onClick={() => abrir(t.contato_id)} style={{ cursor: 'pointer', flex: 1 }}><b>{t.titulo}</b><small>{t.contato_nome} · {t.vencimento ? dt(t.vencimento) : 'sem prazo'}{atras ? ' · atrasada' : ''}</small></div></div>; })}</>);
}

function Ficha({ id, api, pode, fechar, aviso }: any) {
  const [tick, setTick] = useState(0); const { d, erro } = useDados(api, 'contato', { id }, tick);
  const [f, setF] = useState<any>(null); const [nota, setNota] = useState(''); const [tit, setTit] = useState(''); const [venc, setVenc] = useState(''); const [us, setUs] = useState<any[]>([]);
  useEffect(() => { if (d) setF({ ...d.contato, proximo_contato: paraLocal(d.contato.proximo_contato) }); }, [d]);
  useEffect(() => { api('listar', {}).then((r: any) => setUs(r.usuarios)).catch(() => {}); }, [api]);
  if (erro) return <div className="gaveta"><button className="b2" onClick={fechar}>Fechar</button><p className="erro">{erro}</p></div>;
  if (!d || !f) return <div className="gaveta"><p className="mut">Carregando…</p></div>;
  const ed = pode('editar'); const set = (k: string, v: any) => setF((o: any) => ({ ...o, [k]: v }));
  const rec = () => setTick((t) => t + 1);
  async function salvar() { try { await api('editar_contato', { id, nome: f.nome, whatsapp: f.whatsapp, plano_interesse: f.plano_interesse ?? '', observacoes: f.observacoes ?? '', proximo_contato: f.proximo_contato ? new Date(f.proximo_contato).toISOString() : null, responsavel_id: f.responsavel_id ?? '', grupo_confirmado: f.grupo_confirmado, assinatura_confirmada: f.assinatura_confirmada }); aviso('Dados salvos.'); rec(); } catch (e: any) { aviso(e.message); } }
  async function status(s: string) { if (s === 'assinatura_realizada' && !confirm('Confirmar manualmente que a assinatura foi realizada?')) return; if (s === 'no_grupo' && !confirm('Confirmar manualmente que o cliente entrou no grupo?')) return; try { await api('mover', { id, status: s }); aviso('Status atualizado.'); rec(); } catch (e: any) { aviso(e.message); } }
  async function addNota(tipo: string) { if (!nota.trim()) return; try { await api('interacao', { id, texto: nota, tipo }); setNota(''); rec(); } catch (e: any) { aviso(e.message); } }
  async function addTarefa() { if (!tit.trim()) return; try { await api('tarefa_criar', { id, titulo: tit, vencimento: venc ? new Date(venc).toISOString() : null }); setTit(''); setVenc(''); rec(); } catch (e: any) { aviso(e.message); } }
  const c = d.contato;
  return (<div className="gaveta-fundo" onMouseDown={(e) => e.target === e.currentTarget && fechar()}><aside className="gaveta" role="dialog" aria-label="Ficha do cliente">
    <div className="g-top"><h2>{c.nome}</h2><button className="b2" onClick={fechar}>Fechar</button></div>
    <div className="g-acoes"><a className="b1" href={wa(c)} target="_blank" rel="noopener noreferrer" onClick={() => pode('atender') && api('interacao', { id, texto: 'Conversa iniciada pelo WhatsApp.', tipo: 'contato' }).then(rec).catch(() => {})}>Iniciar conversa no WhatsApp</a>
      <select value={c.status} disabled={!pode('movimentar')} onChange={(e) => status(e.target.value)}>{ETAPAS.map((e) => <option key={e[0]} value={e[0]}>{e[1]}</option>)}</select></div>
    <div className="g-grade"><label>Nome<input disabled={!ed} value={f.nome} onChange={(e) => set('nome', e.target.value)} /></label><label>WhatsApp<input disabled={!ed} value={f.whatsapp} onChange={(e) => set('whatsapp', e.target.value)} /></label>
      <label>Plano de interesse<select disabled={!ed} value={f.plano_interesse ?? ''} onChange={(e) => set('plano_interesse', e.target.value)}><option value="">Não identificado</option><option value="pro">PRO</option><option value="master">MASTER</option></select></label>
      <label>Responsável<select disabled={!ed} value={f.responsavel_id ?? ''} onChange={(e) => set('responsavel_id', e.target.value)}><option value="">—</option>{us.map((u) => <option key={u.user_id} value={u.user_id}>{u.nome}</option>)}</select></label>
      <label>Próximo contato<input type="datetime-local" disabled={!ed} value={f.proximo_contato} onChange={(e) => set('proximo_contato', e.target.value)} /></label>
      <label>Origem<input disabled value={`${c.origem ?? '—'}${c.campanha ? ' / ' + c.campanha : ''}`} /></label></div>
    <label className="g-obs">Observações<textarea disabled={!ed} rows={3} value={f.observacoes ?? ''} onChange={(e) => set('observacoes', e.target.value)} /></label>
    <div className="g-ck"><label><input type="checkbox" disabled={!ed} checked={!!f.grupo_confirmado} onChange={(e) => set('grupo_confirmado', e.target.checked)} /> Entrada no grupo confirmada manualmente</label><label><input type="checkbox" disabled={!ed} checked={!!f.assinatura_confirmada} onChange={(e) => set('assinatura_confirmada', e.target.checked)} /> Assinatura confirmada</label></div>
    {ed && <button className="b1" onClick={salvar}>Salvar alterações</button>}
    <h3>Registro</h3><ul className="reg"><li>Cadastro: {dt(c.cadastrado_em)}</li><li>Primeira visita: {dt(c.primeira_visita_em)}</li><li>Última visita: {dt(c.ultima_visita_em)}</li><li>Clique no grupo: {c.clique_grupo_em ? `${dt(c.clique_grupo_em)} (${c.cliques_grupo}x) — não confirma entrada` : 'não'}</li><li>Clique em “conhecer o sistema”: {dt(c.clique_sistema_em)}</li><li>Clique no atendimento: {dt(c.clique_whatsapp_em)}</li><li>Autorização de contato: {c.consentimento_comercial ? 'sim' : 'não'}{c.descadastrado_em ? ` · pediu para parar em ${dt(c.descadastrado_em)}` : ''}</li>{Object.entries(c.utm ?? {}).map(([k, v]) => <li key={k}>{k}: {String(v)}</li>)}</ul>
    <h3>Tarefas</h3>{d.tarefas.map((t: any) => <div className="tarefa" key={t.id}>{pode('atender') && <input type="checkbox" checked={!!t.concluida_em} onChange={async () => { await api('tarefa_concluir', { tarefa_id: t.id, concluida: !t.concluida_em }); rec(); }} />}<div><b style={{ textDecoration: t.concluida_em ? 'line-through' : 'none' }}>{t.titulo}</b><small>{t.vencimento ? dt(t.vencimento) : 'sem prazo'}</small></div></div>)}
    {pode('atender') && <div className="g-nova"><input list="sug" placeholder="Nova tarefa" value={tit} onChange={(e) => setTit(e.target.value)} /><datalist id="sug">{SUGESTOES.map((s) => <option key={s} value={s} />)}</datalist><input type="datetime-local" value={venc} onChange={(e) => setVenc(e.target.value)} /><button className="b2" onClick={addTarefa}>Adicionar</button></div>}
    <h3>Histórico de interações</h3>
    {pode('atender') && <div className="g-nova"><textarea rows={2} placeholder="Registrar contato ou anotação" value={nota} onChange={(e) => setNota(e.target.value)} /><button className="b2" onClick={() => addNota('contato')}>Registrar contato</button><button className="b2" onClick={() => addNota('nota')}>Anotação</button></div>}
    {d.interacoes.map((i: any) => <div className="inter" key={i.id}><small>{dt(i.criado_em)} · {i.usuario_nome ?? 'Sistema'} · {i.tipo}</small><p>{i.texto}</p></div>)}</aside></div>);
}

function NovoContato({ api, fechar }: any) {
  const [f, setF] = useState({ nome: '', whatsapp: '', plano: '', origem: '', observacoes: '' }); const [erro, setErro] = useState('');
  async function ir(e: FormEvent) { e.preventDefault(); setErro(''); try { const r = await api('criar_contato', f); fechar(r.id); } catch (x: any) { setErro(x.message); } }
  const s = (k: string) => (e: any) => setF({ ...f, [k]: e.target.value });
  return (<div className="gaveta-fundo" onMouseDown={(e) => e.target === e.currentTarget && fechar()}><form className="modal" onSubmit={ir}><h2>Novo contato</h2>
    <label>Nome<input value={f.nome} onChange={s('nome')} required /></label><label>WhatsApp com DDD<input value={f.whatsapp} onChange={s('whatsapp')} required placeholder="(63) 99999-0000" /></label>
    <label>Plano de interesse<select value={f.plano} onChange={s('plano')}><option value="">—</option><option value="pro">PRO</option><option value="master">MASTER</option></select></label>
    <label>Origem<input value={f.origem} onChange={s('origem')} placeholder="indicação, evento…" /></label><label>Observações<textarea rows={3} value={f.observacoes} onChange={s('observacoes')} /></label>
    <p className="mut">Contatos manuais ficam sem autorização de comunicação comercial registrada. Só envie mensagens a quem consentiu.</p>
    {erro && <p className="erro">{erro}</p>}<div className="g-nova"><button className="b1">Salvar</button><button type="button" className="b2" onClick={() => fechar()}>Cancelar</button></div></form></div>);
}

function Equipe({ api, aviso }: any) {
  const [tick, setTick] = useState(0); const { d, erro } = useDados(api, 'usuarios', {}, tick);
  const [f, setF] = useState<any>({ nome: '', email: '', senha: '', permissoes: ['ver'] }); const [er, setEr] = useState('');
  const tog = (arr: string[], p: string) => (arr.includes(p) ? arr.filter((x) => x !== p) : [...arr, p]);
  async function criar(e: FormEvent) { e.preventDefault(); setEr(''); try { await api('usuario_criar', f); setF({ nome: '', email: '', senha: '', permissoes: ['ver'] }); aviso('Usuário criado.'); setTick((t) => t + 1); } catch (x: any) { setEr(x.message); } }
  async function alt(u: any, patch: object) { try { await api('usuario_editar', { user_id: u.user_id, ...patch }); setTick((t) => t + 1); } catch (x: any) { aviso(x.message); } }
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  return (<><div className="tabela"><table><thead><tr><th>Usuário</th><th>Permissões</th><th>Ativo</th></tr></thead><tbody>{d.usuarios.map((u: any) => <tr key={u.user_id}><td><b>{u.nome}</b><br /><small>{u.email} · {u.papel === 'admin' ? 'administrador principal' : 'atendente'}</small></td>
    <td>{u.papel === 'admin' ? 'Todas' : <div className="perms">{PERMS.map(([k, n]) => <label key={k}><input type="checkbox" checked={u.permissoes.includes(k)} onChange={() => alt(u, { permissoes: tog(u.permissoes, k) })} /> {n}</label>)}</div>}</td>
    <td>{u.papel === 'admin' ? 'Sim' : <input type="checkbox" checked={u.ativo} onChange={(e) => alt(u, { ativo: e.target.checked })} />}</td></tr>)}</tbody></table></div>
    <form className="modal inline" onSubmit={criar}><h3>Novo usuário do CRM</h3><label>Nome<input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} required /></label><label>E-mail (login)<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} required /></label>
      <label>Senha inicial (mín. 10 caracteres)<input type="password" autoComplete="new-password" value={f.senha} onChange={(e) => setF({ ...f, senha: e.target.value })} minLength={10} required /></label>
      <div className="perms">{PERMS.map(([k, n]) => <label key={k}><input type="checkbox" checked={f.permissoes.includes(k)} onChange={() => setF({ ...f, permissoes: tog(f.permissoes, k) })} /> {n}</label>)}</div>
      {er && <p className="erro">{er}</p>}<button className="b1">Criar usuário</button></form></>);
}

function Historico({ api }: any) {
  const { d, erro } = useDados(api, 'auditoria', {}, 0);
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  return <div className="tabela"><table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>{d.itens.map((i: any, n: number) => <tr key={n}><td>{dt(i.criado_em)}</td><td>{i.usuario_nome ?? '—'}</td><td>{i.acao} · {i.entidade}</td><td><small>{i.depois ? JSON.stringify(i.depois).slice(0, 140) : ''}</small></td></tr>)}</tbody></table></div>;
}
