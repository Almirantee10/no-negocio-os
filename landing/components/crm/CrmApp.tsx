'use client';
/* eslint-disable @typescript-eslint/no-explicit-any */
import { useCallback, useEffect, useMemo, useRef, useState, type DragEvent, type FormEvent } from 'react';
import { SUPABASE_KEY, SUPABASE_URL, crm, crmCentral } from '@/lib/crm';
import { Contratacoes } from './Contratacoes';
import { Agenda, Assinaturas, Clientes, Comercial, Config, Equipe, FichaCentral, Financeiro, Integracoes, Lancamentos, Marketing, Negociacoes, Produtos, Relatorios, Visao } from './Central';

type Sess = { access_token: string; refresh_token: string; exp: number };
const SK = 'nn_crm_sess';
const ETAPAS: [string, string, string][] = [['novo', 'Novo cadastro', '#dbeafe'], ['aguardando_contato', 'Aguardando contato', '#fef3c7'], ['contato_realizado', 'Contato realizado', '#e0e7ff'], ['interessado', 'Interessado', '#dcfce7'], ['no_grupo', 'No grupo de WhatsApp', '#ccfbf1'], ['aguardando_lancamento', 'Aguardando lançamento', '#fae8ff'], ['em_negociacao', 'Em negociação', '#ffedd5'], ['assinatura_realizada', 'Assinatura realizada', '#bbf7d0'], ['sem_interesse', 'Sem interesse', '#e5e7eb']];
const NOME_ETAPA = Object.fromEntries(ETAPAS.map((e) => [e[0], e[1]]));
const PERMS: [string, string][] = [['ver', 'Visualizar clientes'], ['editar', 'Editar cadastros'], ['atender', 'Realizar atendimentos'], ['movimentar', 'Movimentar negociações'], ['exportar', 'Exportar informações'], ['relatorios', 'Visualizar relatórios'], ['usuarios', 'Gerenciar usuários']];
const SUGESTOES = ['Entrar em contato', 'Enviar vídeo de apresentação', 'Apresentar o sistema', 'Esclarecer dúvidas', 'Retornar no dia do lançamento', 'Acompanhar contratação'];
const dt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');
const fone = (w: string | null) => (w ? `(${w.slice(2, 4)}) ${w.slice(4, 9)}-${w.slice(9)}` : 'sem WhatsApp');
const wa = (c: any) => !c.whatsapp ? '#' : `https://wa.me/${c.whatsapp}?text=${encodeURIComponent(`Olá, ${String(c.nome).split(' ')[0]}! Aqui é da equipe do NO NEGÓCIO O.S.`)}`;
const paraLocal = (v?: string | null) => { if (!v) return ''; const d = new Date(v); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 16); };

async function auth(path: string, body: object) {
  const r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY }, body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw Object.assign(new Error(j.error_description ?? j.msg ?? 'Falha no login'), { code: j.error_code });
  return { access_token: j.access_token, refresh_token: j.refresh_token, exp: Date.now() + (j.expires_in - 60) * 1000 } as Sess;
}

const MENU: [string, string, (p: (x: string) => boolean) => boolean][] = [
  ['visao', 'Visão geral', (p) => p('relatorios') || p('ver')], ['comercial', 'CRM comercial', (p) => p('ver')], ['clientes', 'Clientes', (p) => p('ver')], ['produtos', 'Produtos e serviços', (p) => p('ver')],
  ['negociacoes', 'Negociações', (p) => p('ver')], ['tarefas', 'Tarefas', (p) => p('ver')], ['agenda', 'Agenda', (p) => p('ver')], ['lancamentos', 'Lançamentos', (p) => p('ver')],
  ['contratacoes', 'Contratações', (p) => p('financeiro')], ['assinaturas', 'Assinaturas', (p) => p('financeiro')], ['financeiro', 'Financeiro', (p) => p('financeiro')], ['marketing', 'Marketing', (p) => p('marketing')], ['integracoes', 'Integrações', (p) => p('integracoes')],
  ['relatorios', 'Relatórios', (p) => p('relatorios')], ['equipe', 'Minha equipe', (p) => p('usuarios')], ['config', 'Configurações', (p) => p('usuarios')]];

export function CrmApp() {
  const [sess, setSess] = useState<Sess | null>(null); const [eu, setEu] = useState<any>(null); const [pronto, setPronto] = useState(false);
  const [aba, setAba] = useState('visao'); const [aviso, setAviso] = useState(''); const [produto, setProduto] = useState(''); const [menu, setMenu] = useState(false);
  const [aberto, setAberto] = useState<string | null>(null); const [central, setCentral] = useState<string | null>(null); const [novo, setNovo] = useState(false);
  const [tick, setTick] = useState(0);

  const jwt = useCallback(async () => {
    let s = sess; if (!s) throw new Error('Sessão encerrada');
    if (Date.now() > s.exp) { s = await auth('token?grant_type=refresh_token', { refresh_token: s.refresh_token }); sessionStorage.setItem(SK, JSON.stringify(s)); setSess(s); }
    return s.access_token;
  }, [sess]);
  const api = useCallback(async (acao: string, d: object = {}) => { try { return await crm<any>(acao, d as any, await jwt()); } catch (e: any) { if (e.status === 401) { sair(); } throw e; } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jwt]);
  const carregarContratacoes = useCallback(async () => {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/crm_contratacoes`, { method: 'POST', headers: { 'Content-Type': 'application/json', apikey: SUPABASE_KEY, Authorization: `Bearer ${await jwt()}` }, body: '{}' });
    if (!r.ok) throw new Error(r.status === 401 ? 'Sessão encerrada. Entre novamente.' : 'Você não tem permissão para ver as contratações.');
    return r.json();
  }, [jwt]);
  const apiC = useCallback(async (acao: string, d: object = {}) => { try { return await crmCentral<any>(acao, d as any, await jwt()); } catch (e: any) { if (e.status === 401) { sair(); } throw e; } },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [jwt]);
  function sair() { sessionStorage.removeItem(SK); setSess(null); setEu(null); }
  const avisar = (m: string) => { setAviso(m); setTimeout(() => setAviso(''), 4000); };
  const recarregar = () => setTick((t) => t + 1);

  useEffect(() => { try { const s = JSON.parse(sessionStorage.getItem(SK) ?? 'null'); if (s) setSess(s); } catch { /* */ } setPronto(true); }, []);
  useEffect(() => { if (!sess) return; apiC('eu').then(setEu).catch(() => { setEu(null); }); }, [sess, apiC]);

  if (!pronto) return null;
  if (!sess) return <Login onOk={(s) => { sessionStorage.setItem(SK, JSON.stringify(s)); setSess(s); }} />;
  if (!eu) return <div className="crm-login"><div className="crm-box"><p>Verificando acesso…</p><button className="b2" onClick={sair}>Sair</button></div></div>;
  const pode = (p: string) => eu.permissoes.includes(p);
  const itens = MENU.filter((m) => m[2](pode)); const prods: any[] = eu.produtos_lista ?? [];
  const efetivo = produto || (prods.length === 1 ? prods[0].id : '');
  const comum = { api: apiC, produto: efetivo, produtos: prods, pode, aviso: avisar, tick, recarregar, abrirCliente: setCentral };
  const nomeAba = itens.find((m) => m[0] === aba)?.[1] ?? '';

  return (<div className="crm crm-lado"><aside className={`crm-menu ${menu ? 'aberto' : ''}`}>
      <div className="crm-marca"><img src="/logo-icone.png" alt="" width={34} height={34} /><div><strong>No Negócio CRM</strong><small>Central comercial</small></div></div>
      <nav>{itens.map(([k, n]) => <button key={k} className={aba === k ? 'on' : ''} onClick={() => { setAba(k); setMenu(false); }}>{n}</button>)}</nav>
      <div className="crm-eu"><span>{eu.nome}</span><button className="b2" onClick={sair}>Sair</button></div></aside>
    <div className="crm-corpo"><header className="crm-top"><button className="b2 hamb" onClick={() => setMenu(!menu)} aria-label="Menu">☰</button><h1>{nomeAba}</h1>
      {prods.length > 0 && <label className="filtro-prod">Produto<select value={produto} onChange={(e) => setProduto(e.target.value)}>{prods.length > 1 && <option value="">Todos os produtos</option>}{prods.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></label>}</header>
    {aviso && <div className="crm-aviso" role="status">{aviso}</div>}
    <main className="crm-main">
      {aba === 'visao' && <Visao {...comum} />}
      {aba === 'comercial' && <Comercial {...comum} />}
      {aba === 'clientes' && <Clientes {...comum} novo={() => setNovo(true)} />}
      {aba === 'produtos' && <Produtos {...comum} setProduto={(id: string) => { setProduto(id); setAba('comercial'); }} />}
      {aba === 'negociacoes' && <Negociacoes {...comum} />}
      {aba === 'tarefas' && <Tarefas api={api} tick={tick} pode={pode} abrir={setAberto} recarregar={recarregar} />}
      {aba === 'agenda' && <Agenda {...comum} />}
      {aba === 'lancamentos' && <Lancamentos {...comum} />}
      {aba === 'contratacoes' && <Contratacoes carregar={carregarContratacoes} tick={tick} />}
      {aba === 'assinaturas' && <Assinaturas {...comum} />}
      {aba === 'financeiro' && <Financeiro {...comum} />}
      {aba === 'marketing' && <Marketing {...comum} />}
      {aba === 'integracoes' && <Integracoes {...comum} />}
      {aba === 'relatorios' && <Relatorios {...comum} />}
      {aba === 'equipe' && <Equipe {...comum} />}
      {aba === 'config' && <Config api={apiC} apiOld={api} Historico={Historico} />}
    </main></div>
    {central && <FichaCentral id={central} api={apiC} pode={pode} produtos={prods} aviso={avisar} fechar={() => { setCentral(null); recarregar(); }} atendimento={(id: string) => { setCentral(null); setAberto(id); }} />}
    {aberto && <Ficha id={aberto} api={api} pode={pode} fechar={() => { setAberto(null); recarregar(); }} aviso={avisar} />}
    {novo && <NovoContato api={api} fechar={(id?: string) => { setNovo(false); recarregar(); if (id) setCentral(id); }} />}
  </div>);
}

// Verificação anti-robô (Cloudflare Turnstile): o Supabase exige o token em todo login por senha. A chave do site é pública; a secreta fica só no painel do Supabase.
const TURNSTILE_KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '0x4AAAAAAHEkEJx-L0ZQenx9';
function Login({ onOk }: { onOk: (s: Sess) => void }) {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [erro, setErro] = useState(''); const [env, setEnv] = useState(false);
  const [token, setToken] = useState<string | null>(null); const caixa = useRef<HTMLDivElement>(null); const wid = useRef<string | null>(null);
  useEffect(() => {
    const w = window as any; let cancelado = false;
    const montar = () => { if (cancelado || !caixa.current || !w.turnstile || wid.current) return; wid.current = w.turnstile.render(caixa.current, { sitekey: TURNSTILE_KEY, theme: 'dark', callback: (tk: string) => setToken(tk), 'expired-callback': () => setToken(null), 'error-callback': () => { setToken(null); setErro('Não foi possível carregar a verificação de segurança. Recarregue a página.'); } }); };
    if (w.turnstile) montar();
    else { let s = document.getElementById('cf-turnstile') as HTMLScriptElement | null; if (!s) { s = document.createElement('script'); s.id = 'cf-turnstile'; s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async = true; document.head.appendChild(s); } s.addEventListener('load', montar); }
    return () => { cancelado = true; try { if (wid.current) w.turnstile?.remove(wid.current); } catch { /* sem widget */ } wid.current = null; };
  }, []);
  async function ir(e: FormEvent) {
    e.preventDefault(); setErro('');
    if (!token) { setErro('Aguarde a verificação de segurança terminar (acima do botão) e tente de novo.'); return; }
    setEnv(true);
    try { onOk(await auth('token?grant_type=password', { email: email.trim(), password: senha, gotrue_meta_security: { captcha_token: token } })); }
    catch (x: any) { setErro(x?.code === 'captcha_failed' ? 'Não foi possível confirmar que você não é um robô. Tente novamente.' : 'E-mail ou senha incorretos.'); setToken(null); try { (window as any).turnstile?.reset(wid.current); } catch { /* sem widget */ } }
    finally { setEnv(false); }
  }
  return (<div className="crm-login"><form className="crm-box" onSubmit={ir}><h1>Acesso restrito</h1><p className="mut">No Negócio CRM</p>
    <label>E-mail<input type="email" autoComplete="username" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
    <label>Senha<input type="password" autoComplete="current-password" value={senha} onChange={(e) => setSenha(e.target.value)} required /></label>
    <div ref={caixa} style={{ minHeight: 65 }} />
    {erro && <p className="erro" role="alert">{erro}</p>}<button className="b1" disabled={env}>{env ? 'Entrando…' : 'Entrar'}</button><a className="mut" href="/">← Voltar ao site</a></form></div>);
}

function useDados(api: any, acao: string, params: object, tick: number) {
  const [d, setD] = useState<any>(null); const [erro, setErro] = useState('');
  const k = JSON.stringify(params);
  useEffect(() => { let vivo = true; setErro(''); api(acao, JSON.parse(k)).then((r: any) => vivo && setD(r)).catch((e: any) => vivo && setErro(e.message)); return () => { vivo = false; }; }, [api, acao, k, tick]);
  return { d, erro };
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


function Historico({ api }: any) {
  const { d, erro } = useDados(api, 'auditoria', {}, 0);
  if (erro) return <p className="erro">{erro}</p>; if (!d) return <p className="mut">Carregando…</p>;
  return <div className="tabela"><table><thead><tr><th>Quando</th><th>Quem</th><th>Ação</th><th>Detalhe</th></tr></thead><tbody>{d.itens.map((i: any, n: number) => <tr key={n}><td>{dt(i.criado_em)}</td><td>{i.usuario_nome ?? '—'}</td><td>{i.acao} · {i.entidade}</td><td><small>{i.depois ? JSON.stringify(i.depois).slice(0, 140) : ''}</small></td></tr>)}</tbody></table></div>;
}
