'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LANCAMENTO as L } from '@/lib/config';
import { crm, dispensar, foiDispensado, limparCadastro, nomeSalvo, origemAtual, salvarCadastro, tokenSalvo, utmAtual, visitanteId } from '@/lib/crm';
import { track } from '@/lib/track';

type Fase = 'fechado' | 'form' | 'ok' | 'espera';
const mascara = (v: string) => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 6 ? `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}` : d.length > 2 ? `(${d.slice(0, 2)}) ${d.slice(2)}` : d; };

// Captação: janela discreta no primeiro acesso, reconhecimento de quem volta e convite ao grupo após o cadastro.
export function Captacao() {
  const [fase, setFase] = useState<Fase>('fechado');
  const [volta, setVolta] = useState<string | null>(null);
  const [nome, setNome] = useState(''); const [fone, setFone] = useState(''); const [ok, setOk] = useState(false);
  const [lista, setLista] = useState(false); const [erro, setErro] = useState(''); const [env, setEnv] = useState(false); const [hp, setHp] = useState('');
  const aberta = useRef(0); const dlg = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const vid = visitanteId(); const token = tokenSalvo();
    // A janela abre logo ao carregar (não espera o servidor). Se o servidor reconhecer o visitante, ela é fechada sem contar como "dispensada".
    let t0: ReturnType<typeof setTimeout> | undefined;
    if (!token && !foiDispensado()) t0 = setTimeout(() => abrir(), 700);
    crm<{ reconhecido: boolean; primeiro_nome?: string }>('visita', { vid, token, utm: utmAtual(), origem: origemAtual() })
      .then((r) => {
        if (r.reconhecido) { if (t0) clearTimeout(t0); setFase((f) => (f === 'form' ? 'fechado' : f)); setVolta(r.primeiro_nome ?? nomeSalvo()); }
        else if (token) { limparCadastro(); if (!foiDispensado()) abrir(); }
      }).catch(() => { /* sem rede: a janela já foi agendada acima */ });
    const h = (e: Event) => { const l = !!(e as CustomEvent).detail?.lista; setLista(l); if (l) entrarNaLista(); else abrir(true); }; window.addEventListener('abrir-cadastro', h);
    return () => window.removeEventListener('abrir-cadastro', h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { if (!volta) return; const t = setTimeout(() => setVolta(null), 6000); return () => clearTimeout(t); }, [volta]);
  useEffect(() => {
    if (fase === 'fechado') return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') fechar(); };
    document.addEventListener('keydown', k); dlg.current?.querySelector<HTMLInputElement>('input')?.focus();
    return () => document.removeEventListener('keydown', k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fase]);

  // Lista de espera (turma completa): quem já tem cadastro entra direto; quem não tem preenche nome e WhatsApp.
  async function entrarNaLista() {
    const token = tokenSalvo();
    if (!token) { aberta.current = Date.now(); setFase('form'); return; }
    try { await crm('lista_espera', { token }); setFase('espera'); } catch (x) { setErro((x as Error).message); setFase('form'); }
  }
  function abrir(manual = false) {
    if (tokenSalvo() && !manual) return;
    if (tokenSalvo()) { setFase('ok'); return; }
    aberta.current = Date.now(); setFase('form'); track('abertura_cadastro'); crm('evento', { vid: visitanteId(), tipo: 'abriu_janela' }).catch(() => {});
  }
  function fechar() { if (fase === 'form') dispensar(); setFase('fechado'); }
  async function enviar(e: FormEvent) {
    e.preventDefault(); setErro('');
    if (nome.trim().length < 2) return setErro('Informe seu nome.');
    if (fone.replace(/\D/g, '').length < 10) return setErro('Informe seu WhatsApp com DDD.');
    if (!ok) return setErro('Autorize o contato para continuar.');
    setEnv(true);
    try {
      const r = await crm<{ token: string; nome: string }>('cadastrar', { nome, whatsapp: fone, consentimento: true, vid: visitanteId(), utm: utmAtual(), origem: origemAtual(), empresa_site: hp, t: Date.now() - aberta.current });
      salvarCadastro(r.token, r.nome);
      if (lista) { await crm('lista_espera', { token: r.token }); setFase('espera'); } else setFase('ok');
      track('cadastro_concluido'); // só depois de salvo no banco; sem nome/telefone
      (window as unknown as { fbq?: (...a: unknown[]) => void }).fbq?.('track', 'Lead');
    } catch (x) { setErro((x as Error).message); } finally { setEnv(false); }
  }
  async function grupo() {
    const token = tokenSalvo(); track('clique_grupo', { local: 'pos_cadastro' });
    if (token) crm('evento', { vid: visitanteId(), token, tipo: 'clique_grupo', detalhes: { local: 'pos_cadastro' } }).catch(() => {});
  }

  return (<>
    {volta && <div className="cap-volta" role="status">Que bom ver você de novo{volta ? `, ${volta}` : ''}! <button onClick={() => setVolta(null)} aria-label="Fechar">×</button></div>}
    {fase !== 'fechado' && <div className="cap-fundo" onMouseDown={(e) => { if (e.target === e.currentTarget) fechar(); }}>
      <div className="cap" role="dialog" aria-modal="true" aria-labelledby="cap-t" ref={dlg}>
        <button className="cap-x" onClick={fechar} aria-label="Fechar">×</button>
        <p className="cap-k">NO NEGÓCIO O.S.</p>
        {fase === 'form' ? (<form onSubmit={enviar} noValidate>
          <h2 id="cap-t">{lista ? 'Entre na lista de espera' : 'Vamos nos conhecer?'}</h2>
          <p className="cap-p">Cadastre-se para receber informações exclusivas e novidades sobre o lançamento do NO NEGÓCIO O.S.</p>
          <label htmlFor="cap-nome">Seu nome</label>
          <div className="cap-in"><input id="cap-nome" name="name" type="text" autoComplete="name" placeholder="Nome completo" value={nome} onChange={(e) => setNome(e.target.value)} maxLength={120} required /></div>
          <label htmlFor="cap-fone">Seu WhatsApp</label>
          <div className="cap-in"><span className="cap-ddi">+55</span><input id="cap-fone" name="tel" type="tel" inputMode="tel" autoComplete="tel" placeholder="(00) 00000-0000" value={fone} onChange={(e) => setFone(mascara(e.target.value))} required /></div>
          <input className="cap-hp" tabIndex={-1} autoComplete="off" aria-hidden="true" name="empresa_site" value={hp} onChange={(e) => setHp(e.target.value)} />
          <label className="cap-ck"><input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /><span>Autorizo o contato do NO NEGÓCIO O.S. por WhatsApp para informações do produto, novidades e informações do lançamento. Posso parar de receber ou pedir a exclusão dos meus dados quando quiser. <a href="/privacidade" target="_blank">Política de privacidade</a>.</span></label>
          {erro && <p className="cap-erro" role="alert">{erro}</p>}
          <button className="btn btn-primario cap-b" disabled={env}>{env ? 'Enviando…' : lista ? 'Entrar na lista de espera' : 'Quero receber as novidades'}</button>
          <button type="button" className="cap-sec" onClick={fechar}>Continuar navegando</button>
          <p className="cap-seg">🔒 Seus dados estão protegidos. Usamos apenas para contato comercial sobre o NO NEGÓCIO O.S.</p>
        </form>) : fase === 'espera' ? (<div>
          <h2 id="cap-t">Você está na lista de espera!</h2>
          <p className="cap-p">Avisaremos pelo WhatsApp quando abrirmos a próxima turma. Enquanto isso, acompanhe as novidades no nosso grupo.</p>
          <a className="btn btn-primario cap-b" href={L.grupoUrl} target="_blank" rel="noopener noreferrer" onClick={grupo}>Entrar no grupo de WhatsApp</a>
          <button type="button" className="cap-sec" onClick={() => setFase('fechado')}>Continuar navegando</button>
        </div>) : (<div>
          <h2 id="cap-t">Você está mais perto de transformar seu negócio!</h2>
          <p className="cap-p">Entre para o nosso grupo e receba informações, demonstrações e novidades sobre o lançamento.</p>
          <a className="btn btn-primario cap-b" href={L.grupoUrl} target="_blank" rel="noopener noreferrer" onClick={grupo}>Entrar no grupo de WhatsApp</a>
          <button type="button" className="cap-sec" onClick={() => setFase('fechado')}>Continuar navegando</button>
        </div>)}
      </div></div>}
  </>);
}
