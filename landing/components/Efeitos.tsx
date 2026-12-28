'use client';
import { useEffect, useState } from 'react';

// Revela cartões e planos quando entram na tela (só com JavaScript ligado; sem ele tudo já aparece).
export function Efeitos() {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    const alvos = Array.from(document.querySelectorAll<HTMLElement>('.grade4 .cartao, .comp-ad .cartao, .planos .plano, .recursos li, .demo, .seg-v, .gal-i'));
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('rv-on'); io.unobserve(e.target); } }), { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    alvos.forEach((el, i) => {
      if (el.getBoundingClientRect().top < window.innerHeight * 0.9) return;   // já visível na abertura: não anima
      el.classList.add('rv'); el.style.transitionDelay = `${(i % 4) * 70}ms`; io.observe(el);
    });
    return () => io.disconnect();
  }, []);
  return null;
}

// Cabeçalho some suave ao rolar para baixo e volta ao rolar para cima; a barra de rolagem (computador) só aparece durante a rolagem.
export function RolagemUi() {
  useEffect(() => {
    const el = document.documentElement; const topo = document.querySelector<HTMLElement>('.topo');
    el.classList.add('ui-rolagem');
    let ult = window.scrollY; let fim: ReturnType<typeof setTimeout> | undefined; let pend = false;
    const aplicar = () => {
      pend = false; const y = Math.max(0, window.scrollY); const menu = !!topo?.querySelector('.menu-painel');
      if (topo) topo.classList.toggle('topo-oculto', y > 120 && y > ult + 4 && !menu);
      if (y < ult - 4 || y <= 120 || menu) topo?.classList.remove('topo-oculto');
      ult = y;
    };
    const rolou = () => {
      el.classList.add('rolando'); clearTimeout(fim); fim = setTimeout(() => el.classList.remove('rolando'), 900);
      if (!pend) { pend = true; requestAnimationFrame(aplicar); }
    };
    window.addEventListener('scroll', rolou, { passive: true });
    return () => { el.classList.remove('ui-rolagem'); window.removeEventListener('scroll', rolou); clearTimeout(fim); };
  }, []);
  return null;
}

// Alterna entre o fundo escuro (padrão) e o claro; a escolha fica salva neste aparelho.
export function TemaBotao() {
  const [claro, setClaro] = useState(false);
  useEffect(() => setClaro(document.documentElement.dataset.tema === 'claro'), []);
  const alternar = () => {
    const novo = !claro; setClaro(novo);
    document.documentElement.dataset.tema = novo ? 'claro' : 'escuro';
    try { localStorage.setItem('nn_tema', novo ? 'claro' : 'escuro'); } catch { /* sem armazenamento */ }
    const m = document.querySelector('meta[name=theme-color]'); if (m) m.setAttribute('content', novo ? '#ffffff' : '#000000');
  };
  return <button type="button" className="tema-bt" onClick={alternar} aria-label={claro ? 'Usar fundo escuro' : 'Usar fundo branco'} title={claro ? 'Fundo escuro' : 'Fundo branco'}>{claro ? '🌙' : '☀️'}</button>;
}
