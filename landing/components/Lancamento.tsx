'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { LANCAMENTO as L, SITE } from '@/lib/config';
import { comUtm, track } from '@/lib/track';
import { BotaoWhats } from './Links';

// Relógio ancorado no horário do servidor: offset = hora do servidor - hora do aparelho (evita relógio de celular errado).
const Ctx = createContext({ lancado: false, restante: 0 });
const ALVO = new Date(L.data).getTime();

export function LancamentoProvider({ serverNow, children }: { serverNow: number; children: ReactNode }) {
  const [agora, setAgora] = useState(serverNow);
  useEffect(() => {
    const off = serverNow - Date.now(); // calculado na hidratação
    const t = setInterval(() => setAgora(Date.now() + off), 1000);
    setAgora(Date.now() + off);
    return () => clearInterval(t);
  }, [serverNow]);
  const restante = Math.max(0, ALVO - agora);
  return <Ctx.Provider value={{ lancado: restante === 0, restante }}>{children}</Ctx.Provider>;
}
export const useLancamento = () => useContext(Ctx);

export function BotaoGrupo({ children, local, variante = 'primario' }: { children: ReactNode; local: string; variante?: 'primario' | 'secundario' }) {
  const [href, setHref] = useState(L.grupoUrl);
  useEffect(() => setHref(L.grupoUrl), []); // link de convite do WhatsApp não aceita UTM; a origem vai no evento
  return <a className={`btn btn-${variante}`} href={href} target="_blank" rel="noopener noreferrer"
    onClick={() => track('clique_grupo', { local, utm_source: new URLSearchParams(window.location.search).get('utm_source') ?? undefined, utm_campaign: new URLSearchParams(window.location.search).get('utm_campaign') ?? undefined })}>{children}</a>;
}
export function BotaoSistema({ children, local, variante = 'secundario', caminho = '' }: { children: ReactNode; local: string; variante?: 'primario' | 'secundario'; caminho?: string }) {
  const [href, setHref] = useState(SITE.sistemaUrl + caminho);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl + caminho)), [caminho]);
  // Botão de plano (caminho /contratar): além do clique de sempre, envia o InitiateCheckout à Meta e espera ~250 ms antes de trocar de página (o sistema é outro domínio e a troca imediata cancela o envio do pixel).
  const compra = caminho.includes('/contratar');
  const ir = (e: React.MouseEvent<HTMLAnchorElement>) => {
    track('clique_conhecer_sistema', { local });
    if (!compra) return;
    window.fbq?.('track', 'InitiateCheckout', { local });
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const destino = href; setTimeout(() => window.location.assign(destino), 250);
  };
  return <a className={`btn btn-${variante}`} href={href} onClick={ir}>{children}</a>;
}

const dois = (n: number) => String(n).padStart(2, '0');
export function Cronometro() {
  const { lancado, restante } = useLancamento();
  if (lancado) return <div className="lanca-on" role="status"><strong>{L.pos.aviso}</strong> {L.pos.texto}</div>;
  const s = Math.floor(restante / 1000);
  const itens: [number, string][] = [[Math.floor(s / 86400), 'Dias'], [Math.floor((s % 86400) / 3600), 'Horas'], [Math.floor((s % 3600) / 60), 'Min'], [s % 60, 'Seg']];
  return (<div className="cron" role="timer" aria-live="off"><p className="cron-t">{L.pre.chamada}</p>
    <div className="cron-g">{itens.map(([n, r]) => <div key={r} className="cron-c"><b>{dois(n)}</b><span>{r}</span></div>)}</div>
    <p className="cron-d">{L.pre.abaixo}</p>
    <p className="cron-d mini">Lançamento oficial: {L.dataTexto}.</p></div>);
}

export function TopoAcao() {
  const { lancado } = useLancamento();
  return lancado ? <BotaoSistema local="topo" variante="primario">{L.pos.botaoContratar}</BotaoSistema> : <BotaoGrupo local="topo">{L.pre.botaoGrupo}</BotaoGrupo>;
}

export function abrirListaEspera() { window.dispatchEvent(new CustomEvent('abrir-cadastro', { detail: { lista: true } })); }

export function HeroAcoes() {
  const { lancado } = useLancamento();
  return (<>
    <div className="destaque-vagas"><p className="destaque-t">{L.pre.destaqueTitulo}</p><p className="destaque">{L.pre.destaque}</p></div>
    {lancado
      ? <div className="acoes"><BotaoSistema local="hero" variante="primario">{L.pos.botaoContratar}</BotaoSistema><BotaoGrupo local="hero" variante="secundario">Entrar no grupo de WhatsApp</BotaoGrupo></div>
      : <div className="acoes"><BotaoGrupo local="hero">{L.pre.botaoLancamento}</BotaoGrupo>
        <BotaoSistema local="hero">Conhecer o sistema</BotaoSistema></div>}</>);
}
// Convite ao grupo: principal ação comercial da página (antes e depois do lançamento).
export function SecaoGrupo({ local }: { local: string }) {
  return (<section className="secao alt" id="grupo"><div className="wrap estreito"><div className="cartao grupo">
    <h2>Entre no nosso grupo de WhatsApp.</h2>
    <p className="lead">Estamos preparando o lançamento de uma nova forma de gerenciar empresas prestadoras de serviços.</p>
    <p className="lead">Acompanhe as novidades, tire dúvidas e veja o sistema funcionando. A contratação é feita direto pelo site, sem precisar estar no grupo.</p>
    <p className="grupo-q">Dentro do grupo, você receberá:</p>
    <ul className="lista grupo-l">{['Informações exclusivas', 'Demonstrações reais do sistema', 'Vídeos das funcionalidades', 'Orientações sobre o funcionamento', 'Informações sobre o lançamento', 'Novidades e atualizações do sistema'].map((i) => <li key={i}>{i}</li>)}</ul>
    <div className="acoes centro"><BotaoGrupo local={local}>Entrar no grupo de WhatsApp</BotaoGrupo></div>
    <p className="mini">A participação no grupo é gratuita e opcional.</p>
  </div></div></section>);
}
export function PlanosTitulo() { return <h2>{L.pre.planosTitulo}</h2>; }
// Carrinho liberado: os botões dos planos levam à contratação já agora (o restante da página segue o calendário do lançamento).
export function PlanoBotoes({ id, nome }: { id: 'pro' | 'master'; nome: string }) {
  return <div className="plano-bt"><BotaoSistema local={`plano_${id}`} variante="primario" caminho={`/contratar?plano=${id}`}>CONTRATAR AGORA</BotaoSistema></div>;
}
export function PlanosNota() {
  const { lancado } = useLancamento();
  return <p className="mini centro">{!lancado && <strong>{L.pre.planosNota} </strong>} O acesso é liberado após a confirmação do pagamento. Cancelamento conforme as condições apresentadas na contratação.</p>;
}
export function Final() {
  const { lancado } = useLancamento();
  return (<section className="final"><div className="wrap"><h2>{L.pre.finalTitulo}</h2>{(lancado ? ['O NO NEGÓCIO O.S. já está disponível.', 'Vagas limitadas | Apenas 50 assinaturas no lançamento. Não perca essa oportunidade!'] : L.pre.finalTextos).map((t) => <p key={t}>{t}</p>)}
    <div className="acoes centro">{lancado ? <BotaoSistema local="final" variante="primario">{L.pos.botaoContratar}</BotaoSistema> : <BotaoGrupo local="final">{L.pre.finalBotao}</BotaoGrupo>}</div></div></section>);
}
// Botão flutuante do atendimento individual (não confundir com o grupo)
export function WhatsFlutuante() {
  return <BotaoWhats local="flutuante" className="flutua" ><span aria-hidden>💬</span> Falar com nossa equipe</BotaoWhats>;
}
