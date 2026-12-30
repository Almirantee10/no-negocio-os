'use client';
import Image from 'next/image';
import { useCallback, useEffect, useRef, useState } from 'react';
import { IMG, type ImgKey } from '@/lib/produto';
import { track } from '@/lib/track';

const ITENS: { k: ImgKey; t: string }[] = [
  { k: 'd-dash', t: 'Dashboard inicial' }, { k: 'd-kanban', t: 'Kanban de atendimentos' }, { k: 'd-financeiro', t: 'Dashboard financeiro' }, { k: 'd-os-lista', t: 'Ordens de serviço' },
  { k: 'd-nova-os', t: 'Abertura de O.S.' }, { k: 'd-cronometro', t: 'Cronômetro de mão de obra' }, { k: 'd-km', t: 'Apontamento de KM' }, { k: 'd-orcamentos', t: 'Orçamentos' },
  { k: 'd-equipamentos', t: 'Cadastro de equipamentos' }, { k: 'd-clientes', t: 'Gestão de clientes' }, { k: 'd-equipe', t: 'Gestão de equipe' }, { k: 'd-relatorios', t: 'Relatórios' },
  { k: 'pdf-os', t: 'PDF da ordem de serviço' }, { k: 'pdf-orcamento', t: 'PDF do orçamento' }, { k: 'pdf-recebimento', t: 'PDF do checklist de recebimento' }, { k: 'pdf-retirada', t: 'PDF do checklist de retirada' },
  { k: 'm-cron-painel', t: 'Cronômetro da O.S. com valor acumulado' }, { k: 'm-flutuante', t: 'Cronômetro flutuante no celular' }, { k: 'm-kanban', t: 'Kanban no celular' }, { k: 'm-km', t: 'KM no celular' }, { k: 'm-equipamentos', t: 'Equipamentos no celular' },
];

export function Galeria() {
  const [a, setA] = useState<number | null>(null); const fechar = useRef<HTMLButtonElement>(null); const ant = useRef<HTMLElement | null>(null); const toque = useRef<number | null>(null); const ativa = useRef<HTMLButtonElement>(null);
  const ir = useCallback((d: number) => setA((x) => (x === null ? x : (x + d + ITENS.length) % ITENS.length)), []);
  useEffect(() => {
    if (a === null) return; const antes = document.body.style.overflow; document.body.style.overflow = 'hidden'; fechar.current?.focus();
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') setA(null); else if (e.key === 'ArrowRight') ir(1); else if (e.key === 'ArrowLeft') ir(-1); };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); document.body.style.overflow = antes; ant.current?.focus(); };
  }, [a, ir]);
  useEffect(() => { ativa.current?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' }); }, [a]);
  const ab = (i: number, el: HTMLElement) => { ant.current = el; setA(i); track('galeria_ampliar', { imagem: ITENS[i].k }); };
  const cur = a === null ? null : ITENS[a]; const ci = cur ? IMG[cur.k] : null;
  return (<section className="secao alt" id="galeria"><div className="wrap"><div className="centro-t"><h2>Conheça por dentro a ferramenta que vai transformar sua gestão.</h2><p className="lead">Telas reais do NO NEGÓCIO O.S.: dashboard, ordens de serviço, apontamentos, técnicos, orçamentos, financeiro e PDFs. Toque em uma imagem para ampliar.</p></div>
    <div className="gal">{ITENS.map((it, i) => { const m = IMG[it.k]; return (<button key={it.k} className={`gal-i${it.k.startsWith('m-') ? ' gal-m' : it.k.startsWith('pdf') ? ' gal-p' : ''}`} onClick={(e) => ab(i, e.currentTarget)} aria-label={`Ampliar: ${it.t}`}>
      <Image src={m.src} alt={it.t} width={m.w} height={m.h} sizes="(max-width: 760px) 92vw, (max-width: 1100px) 46vw, 340px" loading="lazy" /><span>{it.t}</span></button>); })}</div>
    {cur && ci && (<div className="lb" role="dialog" aria-modal="true" aria-label={cur.t} onClick={() => setA(null)}>
      <div className="lb-top" onClick={(e) => e.stopPropagation()}><span className="lb-tt">{cur.t}</span><span className="lb-c" aria-live="polite">{(a ?? 0) + 1} / {ITENS.length}</span><button ref={fechar} className="lb-x" onClick={() => setA(null)} aria-label="Fechar">✕</button></div>
      <div className="lb-stage" onTouchStart={(e) => { toque.current = e.touches[0].clientX; }} onTouchEnd={(e) => { if (toque.current === null) return; const dx = e.changedTouches[0].clientX - toque.current; toque.current = null; if (Math.abs(dx) > 50) ir(dx < 0 ? 1 : -1); }}>
        <button className="lb-n lb-p" onClick={(e) => { e.stopPropagation(); ir(-1); }} aria-label="Imagem anterior">‹</button>
        <figure onClick={(e) => e.stopPropagation()}><Image key={cur.k} src={ci.src} alt={cur.t} width={ci.w} height={ci.h} sizes="100vw" priority /></figure>
        <button className="lb-n lb-s" onClick={(e) => { e.stopPropagation(); ir(1); }} aria-label="Próxima imagem">›</button>
      </div>
      <p className="lb-dica" onClick={(e) => e.stopPropagation()}>Use as setas, deslize para o lado ou toque numa miniatura</p>
      <div className="lb-th" onClick={(e) => e.stopPropagation()} role="tablist" aria-label="Miniaturas">{ITENS.map((it, i) => { const m = IMG[it.k]; return (
        <button key={it.k} role="tab" aria-selected={i === a} ref={i === a ? ativa : undefined} className={i === a ? 'on' : ''} onClick={() => setA(i)} aria-label={it.t}><Image src={m.src} alt="" width={96} height={Math.round((96 * m.h) / m.w)} sizes="96px" loading="lazy" /></button>); })}</div>
      <div className="lb-pre" aria-hidden="true">{[1, -1].map((d) => { const k = ITENS[((a ?? 0) + d + ITENS.length) % ITENS.length].k; const m = IMG[k]; return <Image key={k} src={m.src} alt="" width={m.w} height={m.h} sizes="100vw" loading="eager" />; })}</div>
    </div>)}
  </div></section>);
}
