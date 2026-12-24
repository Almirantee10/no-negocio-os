'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { LANCAMENTO as L, PLANOS, SITE, brl } from '@/lib/config';
import { comUtm, track } from '@/lib/track';
import { BotaoContratar, BotaoWhats } from './Links';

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
export function BotaoSistema({ children, local, variante = 'secundario' }: { children: ReactNode; local: string; variante?: 'primario' | 'secundario' }) {
  const [href, setHref] = useState(SITE.sistemaUrl);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl)), []);
  return <a className={`btn btn-${variante}`} href={href} onClick={() => track('clique_conhecer_sistema', { local })}>{children}</a>;
}

const dois = (n: number) => String(n).padStart(2, '0');
export function Cronometro() {
  const { lancado, restante } = useLancamento();
  if (lancado) return <div className="lanca-on" role="status"><strong>{L.pos.aviso}</strong></div>;
  const s = Math.floor(restante / 1000);
  const itens: [number, string][] = [[Math.floor(s / 86400), 'Dias'], [Math.floor((s % 86400) / 3600), 'Horas'], [Math.floor((s % 3600) / 60), 'Min'], [s % 60, 'Seg']];
  return (<div className="cron" role="timer" aria-live="off"><p className="cron-t">{L.pre.chamada}</p>
    <div className="cron-g">{itens.map(([n, r]) => <div key={r} className="cron-c"><b>{dois(n)}</b><span>{r}</span></div>)}</div>
    <p className="cron-d">{L.pre.abaixo}</p></div>);
}

export function TopoAcao() {
  const { lancado } = useLancamento();
  return lancado ? <BotaoContratar local="topo">Contratar agora</BotaoContratar> : <BotaoGrupo local="topo">{L.pre.botaoGrupo}</BotaoGrupo>;
}
export function HeroAcoes() {
  const { lancado } = useLancamento();
  return (<>
    <p className="destaque">{lancado ? <>Comece a organizar seu negócio por apenas <strong>{brl(PLANOS[0].promo)}</strong> no primeiro mês, com o cupom do grupo.</> : L.pre.destaque}</p>
    <div className="acoes">{lancado ? <BotaoContratar local="hero">Quero aproveitar a oferta</BotaoContratar> : <BotaoGrupo local="hero">{L.pre.botaoGrupo}</BotaoGrupo>}
      <BotaoSistema local="hero">Conhecer o sistema</BotaoSistema></div></>);
}
// Convite ao grupo (seção própria). Após o lançamento só aparece se a configuração permitir.
export function SecaoGrupo({ local }: { local: string }) {
  const { lancado } = useLancamento();
  if (lancado && !L.grupoVisivelAposLancamento) return null;
  return (<section className="secao alt" id="grupo"><div className="wrap estreito"><div className="cartao grupo">
    <p className="kicker">{lancado ? 'GRUPO DE NOVIDADES' : 'GRUPO EXCLUSIVO DE PRÉ-LANÇAMENTO'}</p>
    <h2>Quem chega primeiro, sai na frente.</h2>
    <p className="lead">Entre para o nosso grupo exclusivo de pré-lançamento e acompanhe de perto tudo que estamos preparando para transformar a rotina do seu negócio.</p>
    <p className="grupo-q">No grupo, você terá acesso a:</p>
    <ul className="lista grupo-l">{['Condições especiais de lançamento', 'Informações exclusivas', 'Demonstrações do sistema', 'Apresentação das funcionalidades', 'Novidades em primeira mão', 'Aviso oficial da abertura das vendas', 'Informações para esclarecer suas dúvidas'].map((i) => <li key={i}>{i}</li>)}</ul>
    <div className="acoes centro"><BotaoGrupo local={local}>Quero entrar no grupo exclusivo</BotaoGrupo></div>
    <p className="mini">Participe gratuitamente e acompanhe todas as novidades até o lançamento.</p>
  </div></div></section>);
}
export function PlanosTitulo() {
  const { lancado } = useLancamento();
  return <><h2>{lancado ? 'Escolha seu plano' : L.pre.planosTitulo}</h2>{!lancado && <p className="aviso-lanc">{L.pre.planosNota}</p>}</>;
}
export function PlanoBotoes({ id, nome }: { id: 'pro' | 'master'; nome: string }) {
  const { lancado } = useLancamento();
  if (lancado) return <BotaoContratar plano={id} local={`plano_${id}`}>Assinar {nome}</BotaoContratar>;
  return (<div className="plano-bt"><BotaoGrupo local={`plano_${id}`}>{L.pre.botaoPlano}</BotaoGrupo><BotaoSistema local={`plano_${id}`}>Conhecer o sistema</BotaoSistema></div>);
}
export function PlanosNota() {
  const { lancado } = useLancamento();
  return <p className="mini centro">{lancado ? '' : `${L.pre.planosNota} `}Preço promocional exclusivo para quem usar o cupom de lançamento do grupo de WhatsApp, válido somente na primeira mensalidade. Sem cupom, vale o preço normal do plano. O acesso é liberado após a confirmação do pagamento. Cancelamento conforme as condições apresentadas na contratação.</p>;
}
export function Final() {
  const { lancado } = useLancamento();
  if (lancado) return (<section className="final"><div className="wrap"><h2>Quanto dinheiro você ainda vai perder por falta de organização?</h2>
    <p>Chega de papel, cobranças esquecidas, fotos espalhadas e informações perdidas.</p><p>Organize seus atendimentos, acompanhe seu dinheiro e tenha uma visão mais clara do seu negócio.</p>
    <p>Comece com a condição especial de primeiro mês do cupom do grupo, a partir de {brl(PLANOS[0].promo)}.</p>
    <div className="acoes centro"><BotaoContratar local="final">Quero aproveitar a oferta</BotaoContratar><BotaoWhats local="final">Falar com nossa equipe</BotaoWhats></div></div></section>);
  return (<section className="final"><div className="wrap"><h2>{L.pre.finalTitulo}</h2>{L.pre.finalTextos.map((t) => <p key={t}>{t}</p>)}
    <div className="acoes centro"><BotaoGrupo local="final">{L.pre.finalBotao}</BotaoGrupo><BotaoSistema local="final">Conhecer o sistema</BotaoSistema></div></div></section>);
}
// Botão flutuante do atendimento individual (não confundir com o grupo)
export function WhatsFlutuante() {
  return <BotaoWhats local="flutuante" className="flutua" ><span aria-hidden>💬</span> Falar com nossa equipe</BotaoWhats>;
}
