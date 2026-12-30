'use client';
import React, { useEffect, useState, type ReactNode } from 'react';
import { SITE, whatsappUrl } from '@/lib/config';
import { comUtm, track } from '@/lib/track';

// Botão de contratação: sempre leva à URL oficial do sistema, sem etapas intermediárias.
export function BotaoContratar({ children, plano, local, variante = 'primario' }: { children: ReactNode; plano?: 'pro' | 'master'; local: string; variante?: 'primario' | 'secundario' }) {
  const [href, setHref] = useState(SITE.sistemaUrl);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl, plano ? { plano } : {})), [plano]);
  // Registra o clique e só então troca de página (espera ~250 ms): o sistema é outro domínio e a troca imediata cancela o envio do pixel.
  const ir = (e: React.MouseEvent<HTMLAnchorElement>) => {
    track('clique_contratar', { plano, local });
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); const destino = href; let foi = false; const seguir = () => { if (!foi) { foi = true; window.location.assign(destino); } };
    setTimeout(seguir, 250);
  };
  return <a className={`btn btn-${variante}`} href={href} onClick={ir}>{children}</a>;
}
export function BotaoWhats({ children, local, className = 'btn btn-secundario', msg }: { children: ReactNode; local: string; className?: string; msg?: string }) {
  const url = whatsappUrl(msg); if (!url) return null;
  return <a className={className} href={url} target="_blank" rel="noopener noreferrer" onClick={() => track('clique_whatsapp', { local })}>{children}</a>;
}
export function Ancora({ to, children, className = 'btn btn-secundario' }: { to: string; children: ReactNode; className?: string }) {
  return <a className={className} href={`#${to}`}>{children}</a>;
}
