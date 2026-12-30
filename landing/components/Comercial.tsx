'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { SITE } from '@/lib/config';
import { comUtm, track } from '@/lib/track';
import { BotaoWhats } from './Links';

// Botões que levam ao sistema oficial (contratação e login). Nenhum fluxo de pagamento novo: a contratação é a do sistema, com o plano escolhido.
export function BotaoSistema({ children, local, variante = 'secundario', caminho = '', plano }: { children: ReactNode; local: string; variante?: 'primario' | 'secundario'; caminho?: string; plano?: 'pro' | 'master' }) {
  const [href, setHref] = useState(SITE.sistemaUrl + caminho);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl + caminho)), [caminho]);
  const compra = caminho.includes('/contratar');
  const ir = (e: React.MouseEvent<HTMLAnchorElement>) => {
    track(compra ? 'selecionar_plano_' + plano : 'clique_entrar', { local, plano });
    if (!compra) return;
    track('clique_contratar', { local, plano }); // início da contratação (a compra só é registrada pelo sistema, após o pagamento confirmado)
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const destino = href; setTimeout(() => window.location.assign(destino), 250);
  };
  return <a className={`btn btn-${variante}`} href={href} onClick={ir}>{children}</a>;
}
export function Planos({ local, children }: { local: string; children: ReactNode }) {
  return <a className="btn btn-primario" href="#planos" onClick={() => track('clique_ver_planos', { local })}>{children}</a>;
}
export function Zap({ local, msg, children, variante = 'secundario' }: { local: string; msg?: string; children: ReactNode; variante?: 'primario' | 'secundario' }) {
  return <BotaoWhats local={local} msg={msg} className={`btn btn-${variante}`}>{children}</BotaoWhats>;
}
// Botão flutuante discreto (sem janelas automáticas).
export function WhatsFlutuante() {
  return <BotaoWhats local="flutuante" className="flutua"><span aria-hidden>💬</span><span className="flutua-t">Precisa de ajuda?</span></BotaoWhats>;
}
