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
