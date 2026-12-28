import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { SITE } from '@/lib/config';
import { Tracking } from '@/components/Tracking';

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  other: { 'facebook-domain-verification': 'ozu6i2k7xen7em6iis84faajrkx6sb' }, // verificação do domínio na Meta (código público)
  title: 'No Negócio O.S. | Gestão mais eficiente. Sistema de ordens de serviço para quem presta serviços',
  description: 'Organize atendimentos, orçamentos, fotos, assinatura e recebimentos em um só lugar. Menos papel, menos cobranças esquecidas, mais controle do seu negócio.',
  icons: { icon: [{ url: '/favicon.ico', sizes: 'any' }, { url: '/favicon-16.png', sizes: '16x16', type: 'image/png' }, { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' }, { url: '/icon.png', sizes: '192x192', type: 'image/png' }, { url: '/icon-512.png', sizes: '512x512', type: 'image/png' }], apple: [{ url: '/apple-icon.png', sizes: '180x180', type: 'image/png' }] },
  openGraph: { title: 'NO NEGÓCIO O.S.', description: 'Seu serviço organizado, seu negócio no controle.', type: 'website', locale: 'pt_BR', siteName: 'NO NEGÓCIO O.S.', url: SITE.url },
  twitter: { card: 'summary_large_image', title: 'NO NEGÓCIO O.S.', description: 'Seu serviço organizado, seu negócio no controle.' },
  robots: { index: true, follow: true },
};
export const viewport: Viewport = { themeColor: '#ffffff', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  const TEMA = "try{var h=location.hostname,adm=h.indexOf('crm.')===0||location.pathname.indexOf('/admin')===0,q=new URLSearchParams(location.search).get('tema'),t=q==='claro'||q==='escuro'?q:localStorage.getItem('nn_tema');if(q)localStorage.setItem('nn_tema',q);document.documentElement.dataset.tema=adm||t==='escuro'?'escuro':'claro'}catch(e){}";
  return (<html lang="pt-BR" data-tema="claro" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{ __html: TEMA }} /></head><body>{children}<Tracking />
    {SITE.ids.gtm && <noscript><iframe src={`https://www.googletagmanager.com/ns.html?id=${SITE.ids.gtm}`} height="0" width="0" style={{ display: 'none', visibility: 'hidden' }} /></noscript>}
  </body></html>);
}
