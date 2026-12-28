'use client';
import { useEffect, useState } from 'react';
import { lerPrefs, salvarPrefs } from '@/lib/consent';

// Aviso compacto: Aceitar todos / Recusar opcionais / Personalizar. Pode ser reaberto pelo rodapé.
export function Cookies() {
  const [aberto, setAberto] = useState(false); const [custom, setCustom] = useState(false);
  const [analise, setAnalise] = useState(false); const [pub, setPub] = useState(false);
  useEffect(() => {
    const p = lerPrefs(); if (!p) setAberto(true); else { setAnalise(p.analise); setPub(p.publicidade); }
    const abrir = () => { const q = lerPrefs(); setAnalise(!!q?.analise); setPub(!!q?.publicidade); setCustom(true); setAberto(true); };
    window.addEventListener('ck-abrir', abrir); return () => window.removeEventListener('ck-abrir', abrir);
  }, []);
  if (!aberto) return null;
  const fechar = (a: boolean, p: boolean) => { salvarPrefs({ analise: a, publicidade: p }); setAberto(false); setCustom(false); };
  return (<div role="dialog" aria-label="Preferências de cookies" style={{ position: 'fixed', left: 12, right: 12, bottom: 12, zIndex: 80, maxWidth: 560, margin: '0 auto', background: 'var(--card, #151515)', color: 'var(--txt, #fff)', border: '1px solid var(--borda2, #444)', borderRadius: 14, padding: 14, fontSize: 13, lineHeight: 1.5, boxShadow: '0 8px 30px rgba(0,0,0,.4)' }}>
    <p style={{ margin: 0 }}>Usamos cookies necessários para o site funcionar. Os de <strong>análise</strong> e <strong>publicidade</strong> só são ativados com a sua autorização. Veja a <a href="/politica-de-cookies" style={{ textDecoration: 'underline' }}>Política de Cookies</a>.</p>
    {custom ? <div style={{ margin: '10px 0', display: 'grid', gap: 8 }}>
      <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked disabled /> Necessários (sempre ativos)</label>
      <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={analise} onChange={(e) => setAnalise(e.target.checked)} /> Análise (entender como o site é usado)</label>
      <label style={{ display: 'flex', gap: 8 }}><input type="checkbox" checked={pub} onChange={(e) => setPub(e.target.checked)} /> Publicidade (medir anúncios, Meta)</label>
    </div> : null}
    <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
      {custom ? <button className="btn btn-primario" onClick={() => fechar(analise, pub)}>Salvar preferências</button> : <>
        <button className="btn btn-primario" onClick={() => fechar(true, true)}>Aceitar todos</button>
        <button className="btn btn-secundario" onClick={() => fechar(false, false)}>Recusar opcionais</button>
        <button className="btn btn-secundario" onClick={() => setCustom(true)}>Personalizar</button></>}
    </div>
  </div>);
}
export const PreferenciasCookies = () => <button type="button" onClick={() => window.dispatchEvent(new Event('ck-abrir'))} style={{ background: 'none', border: 0, color: 'inherit', cursor: 'pointer', textDecoration: 'underline', font: 'inherit', marginLeft: 12 }}>Preferências de cookies</button>;
