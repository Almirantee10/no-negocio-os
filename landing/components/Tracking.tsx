'use client';
import Script from 'next/script';
import { useEffect, useState } from 'react';
import { lerPrefs, type Prefs } from '@/lib/consent';
import { SITE } from '@/lib/config';
import { track } from '@/lib/track';

// Scripts de terceiros só carregam se o ID estiver configurado E o visitante autorizou a categoria (análise ou publicidade). Respeita o "Não rastrear" do navegador.
export function Tracking() {
  const { gtm, ga, pixel } = SITE.ids;
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  useEffect(() => { const ler = () => setPrefs(lerPrefs()); ler(); window.addEventListener('ck-prefs', ler); return () => window.removeEventListener('ck-prefs', ler); }, []);
  useEffect(() => {
    track('visualizacao_pagina');
    const el = document.getElementById('planos'); if (!el) return;
    const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { track('visualizacao_planos'); io.disconnect(); } }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, []);
  if (typeof navigator !== 'undefined' && navigator.doNotTrack === '1') return null;
  return (<>
    {gtm && prefs?.analise && <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${gtm}');`}</Script>}
    {ga && prefs?.analise && <><Script src={`https://www.googletagmanager.com/gtag/js?id=${ga}`} strategy="afterInteractive" /><Script id="ga" strategy="afterInteractive">{`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config','${ga}');`}</Script></>}
    {pixel && prefs?.publicidade && <Script id="pixel" strategy="afterInteractive">{`!function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,document,'script','https://connect.facebook.net/en_US/fbevents.js');fbq('init','${pixel}');fbq('track','PageView');`}</Script>}
  </>);
}
