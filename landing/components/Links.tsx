'use client';
import { useEffect, useState, type ReactNode } from 'react';
import { SITE, whatsappUrl } from '@/lib/config';
import { comUtm, track } from '@/lib/track';

// Botão de contratação: sempre leva à URL oficial do sistema, sem etapas intermediárias.
export function BotaoContratar({ children, plano, local, variante = 'primario' }: { children: ReactNode; plano?: 'pro' | 'master'; local: string; variante?: 'primario' | 'secundario' }) {
  const [href, setHref] = useState(SITE.sistemaUrl);
  useEffect(() => setHref(comUtm(SITE.sistemaUrl, plano ? { plano } : {})), [plano]);
  return <a className={`btn btn-${variante}`} href={href} onClick={() => track('clique_contratar', { plano, local })}>{children}</a>;
}
export function BotaoWhats({ children, local, className = 'btn btn-secundario' }: { children: ReactNode; local: string; className?: string }) {
  const url = whatsappUrl(); if (!url) return null;
  return <a className={className} href={url} target="_blank" rel="noopener noreferrer" onClick={() => track('clique_whatsapp', { local })}>{children}</a>;
}
export function Ancora({ to, children, className = 'btn btn-secundario' }: { to: string; children: ReactNode; className?: string }) {
  return <a className={className} href={`#${to}`}>{children}</a>;
}
