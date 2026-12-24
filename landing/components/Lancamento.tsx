'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { LANCAMENTO as L, SITE } from '@/lib/config';
import { comUtm, track } from '@/lib/track';
import { crm } from '@/lib/crm';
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
export function BotaoSistema({ children, local, variante = 'secundario' }: { children: ReactNode; local: string; variante?: 'primario' | 'secundario' }) {
  const [href, setHref] = useState(SITE.sistemaUrl);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl)), []);
  return <a className={`btn btn-${variante}`} href={href} onClick={() => track('clique_conhecer_sistema', { local })}>{children}</a>;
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

export function TopoAcao() { return <BotaoGrupo local="topo">{L.pre.botaoGrupo}</BotaoGrupo>; }

// Vagas reais vindas do sistema. Sem resposta do servidor, nada é exibido (nunca um número inventado).
type Vagas = { total: number; ocupadas: number; completa: boolean } | null;
function useVagas(): Vagas {
  const [v, setV] = useState<Vagas>(null);
  useEffect(() => { crm<NonNullable<Vagas>>('vagas', {}).then(setV).catch(() => setV(null)); }, []);
  return v;
}
export function abrirListaEspera() { window.dispatchEvent(new CustomEvent('abrir-cadastro', { detail: { lista: true } })); }
export function VagasAviso() {
  const v = useVagas();
  if (!v) return null;
  if (v.completa) return (<div className="vagas-cheia" role="status"><strong>Primeira turma completa!</strong>
    <p>Entre para nossa lista de espera e receba informações sobre a próxima abertura de vagas.</p>
    <button type="button" className="btn btn-primario" onClick={() => { track('clique_lista_espera', { local: 'vagas' }); abrirListaEspera(); }}>Entrar na lista de espera</button></div>);
  if (!L.vagas.mostrarRestantes) return null;
  const restam = Math.max(0, v.total - v.ocupadas);
  return <p className="vagas-resta" role="status"><strong>{restam}</strong> {restam === 1 ? 'vaga restante' : 'vagas restantes'} de {v.total}</p>;
}

export function HeroAcoes() {
  return (<>
    <div className="destaque-vagas"><p className="destaque-t">{L.pre.destaqueTitulo}</p><p className="destaque">{L.pre.destaque}</p></div>
    <VagasAviso />
    <div className="acoes"><BotaoGrupo local="hero">{L.pre.botaoLancamento}</BotaoGrupo>
      <BotaoSistema local="hero">Conhecer o sistema</BotaoSistema></div></>);
}
// Convite ao grupo: principal ação comercial da página (antes e depois do lançamento).
export function SecaoGrupo({ local }: { local: string }) {
  return (<section className="secao alt" id="grupo"><div className="wrap estreito"><div className="cartao grupo">
    <h2>Não será para todos. Serão apenas 50 vagas.</h2>
    <p className="lead">Estamos preparando o lançamento de uma nova forma de gerenciar empresas prestadoras de serviços.</p>
    <p className="lead">Nesta primeira etapa, vamos liberar apenas 50 vagas.</p>
    <p className="lead">Para ter a oportunidade de conquistar uma delas, você precisa participar do nosso grupo exclusivo de lançamento.</p>
    <p className="grupo-q">Dentro do grupo, você receberá:</p>
    <ul className="lista grupo-l">{['Informações exclusivas', 'Demonstrações reais do sistema', 'Vídeos das funcionalidades', 'Orientações sobre o funcionamento', 'Informações sobre o lançamento', 'Acesso exclusivo à contratação'].map((i) => <li key={i}>{i}</li>)}</ul>
    <div className="acoes centro"><BotaoGrupo local={local}>Entrar no grupo exclusivo</BotaoGrupo></div>
    <p className="mini">A participação no grupo é gratuita, mas não garante automaticamente uma das 50 vagas.</p>
  </div></div></section>);
}
export function PlanosTitulo() { return <h2>{L.pre.planosTitulo}</h2>; }
export function PlanoBotoes({ id }: { id: 'pro' | 'master'; nome: string }) {
  return <div className="plano-bt"><BotaoGrupo local={`plano_${id}`}>{L.pre.botaoPlano}</BotaoGrupo></div>;
}
export function PlanosNota() {
  return <p className="mini centro"><strong>{L.pre.planosNota}</strong> O acesso é liberado após a confirmação do pagamento. Cancelamento conforme as condições apresentadas na contratação.</p>;
}
export function Final() {
  return (<section className="final"><div className="wrap"><h2>{L.pre.finalTitulo}</h2>{L.pre.finalTextos.map((t) => <p key={t}>{t}</p>)}
    <div className="acoes centro"><BotaoGrupo local="final">{L.pre.finalBotao}</BotaoGrupo></div></div></section>);
}
// Botão flutuante do atendimento individual (não confundir com o grupo)
export function WhatsFlutuante() {
  return <BotaoWhats local="flutuante" className="flutua" ><span aria-hidden>💬</span> Falar com nossa equipe</BotaoWhats>;
}
