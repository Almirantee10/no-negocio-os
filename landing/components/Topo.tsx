'use client';
import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { SITE, whatsappUrl } from '@/lib/config';
import { TemaBotao } from '@/components/Efeitos';
import { BotaoTeste, BotaoSistema } from '@/components/Comercial';
import { track } from '@/lib/track';

// Cabeçalho fixo: no celular fica em uma linha (logo, "Ver planos" e menu); no computador mostra os links.
const ITENS: [string, string][] = [['Início', '#inicio'], ['Profissões', '#profissoes'], ['Funcionalidades', '#funcionalidades'], ['Demonstração', '#demonstracao'], ['Planos', '#planos'], ['Dúvidas frequentes', '#duvidas']];
export function Topo() {
  const [aberto, setAberto] = useState(false); const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!aberto) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setAberto(false); };
    const fora = (e: PointerEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setAberto(false); };
    document.addEventListener('keydown', esc); document.addEventListener('pointerdown', fora);
    return () => { document.removeEventListener('keydown', esc); document.removeEventListener('pointerdown', fora); };
  }, [aberto]);
  const fechar = () => setAberto(false);
  const zap = whatsappUrl();
  return (
    <header className="topo" ref={ref}><div className="wrap topo-in">
      <a className="marca" href="/" aria-label="No Negócio O.S. — voltar ao início" onClick={(e) => { fechar(); if (location.pathname === '/') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); } }}><Image src="/logo-icone.png" alt="" width={32} height={32} priority /><span><strong>No Negócio</strong> <b>O.S.</b><small>Gestão mais eficiente</small></span></a>
      <nav className="topo-nav" aria-label="Principal"><a href="#inicio">Início</a><a href="#profissoes">Profissões</a><a href="#funcionalidades">Funcionalidades</a><a href="#demonstracao">Demonstração</a><a href="#planos">Planos</a><a href="#duvidas">Dúvidas frequentes</a></nav>
      <div className="topo-dir">
        <span className="so-desk"><TemaBotao /></span>{zap ? <a className="so-desk topo-zap" href={zap} target="_blank" rel="noopener noreferrer" onClick={() => track('clique_whatsapp', { local: 'topo' })}>WhatsApp</a> : null}<span className="so-desk"><BotaoSistema local="topo_entrar">Entrar</BotaoSistema></span><span className="so-desk"><BotaoTeste local="topo">Começar teste grátis</BotaoTeste></span>
        <a className="btn btn-primario btn-sm so-cel" href="#planos" onClick={fechar}>Ver planos</a>
        <button type="button" className="menu-bt" aria-label={aberto ? 'Fechar menu' : 'Abrir menu'} aria-expanded={aberto} aria-controls="menu-topo" onClick={() => setAberto(!aberto)}>
          <span aria-hidden className={aberto ? 'hb on' : 'hb'}><i /><i /><i /></span></button>
      </div>
    </div>
    {aberto ? <div className="menu-painel" id="menu-topo"><nav className="wrap" aria-label="Menu">
      {ITENS.map(([r, h]) => <a key={h} href={h} onClick={fechar}>{r}</a>)}
      {zap ? <a href={zap} target="_blank" rel="noopener noreferrer" onClick={() => { track('clique_whatsapp', { local: 'menu' }); fechar(); }}>Falar pelo WhatsApp</a> : null}
      <a className="menu-entrar" href={SITE.sistemaUrl} onClick={fechar}>Entrar</a>
      <div className="menu-tema"><span>Aparência</span><TemaBotao /></div>
    </nav></div> : null}
    </header>
  );
}
