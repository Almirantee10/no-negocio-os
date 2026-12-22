// Varredura visual: percorre as telas e mede o contraste real (texto x fundo efetivo) de botões e textos, em claro/escuro e viewports.
// Uso: node contraste.mjs  (a cor da marca é ajustada no banco antes de cada rodada, por fora)
import { chromium, BASE, USER } from './lib.mjs';
const ROTAS = ['/', '/os', '/os/nova', '/clientes', '/orcamentos', '/financeiro', '/agenda', '/negocio', '/cadastros/servicos', '/cadastros/tipos', '/equipe', '/relatorios', '/garantias', '/notificacoes', '/seguranca', '/mais'];
const medir = () => {
  const parse = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); if (!m) return null; const [r, g, b, a = 1] = m[1].split(',').map((x) => parseFloat(x)); return { r, g, b, a }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, base) => ({ r: top.r * top.a + base.r * (1 - top.a), g: top.g * top.a + base.g * (1 - top.a), b: top.b * top.a + base.b * (1 - top.a), a: 1 });
  const fundo = (el) => { const pilha = []; for (let e = el; e; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { pilha.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; for (const c of pilha.reverse()) base = mix(c, base); return base; };
  const ruins = []; const vis = (e) => { const r = e.getBoundingClientRect(); const cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n; (n = walker.nextNode());) {
    const txt = n.textContent.trim(); if (!txt) continue; const el = n.parentElement; if (!el || !vis(el)) continue; const cs = getComputedStyle(el);
    const fg = parse(el instanceof SVGElement ? cs.fill : cs.color); if (!fg) continue; let efetivoOp = 1; for (let e = el; e; e = e.parentElement) efetivoOp *= parseFloat(getComputedStyle(e).opacity || '1');
    if (efetivoOp < 0.05) continue; const bg = fundo(el); const f = mix({ ...fg, a: fg.a * efetivoOp }, bg); const [a, b] = [lum(f), lum(bg)].sort((x, y) => y - x); const razao = (a + 0.05) / (b + 0.05);
    const grande = parseFloat(cs.fontSize) >= 18.66 || (parseFloat(cs.fontSize) >= 14 && parseInt(cs.fontWeight) >= 700); const min = grande ? 3 : 4.5;
    if (razao < min) ruins.push(`${razao.toFixed(2)} < ${min} :: "${txt.slice(0, 40)}" [${[...txt].slice(0,3).map((c) => c.charCodeAt(0).toString(16)).join(',')}] fg=${cs.color} bg=rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}) ${el.closest('[data-testid]')?.getAttribute('data-testid') ?? el.getAttribute('aria-label') ?? ''}`);
  }
  return ruins;
};
const browser = await chromium.launch(); let falhas = 0; const resumo = [];
for (const esquema of ['light', 'dark']) for (const [w, h] of [[390, 844], [1366, 768]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, colorScheme: esquema }); const page = await ctx.newPage(); await page.addInitScript((e) => { try { localStorage.setItem('tema_local', e === 'dark' ? 'escuro' : 'claro'); } catch {} }, esquema);
  await page.goto(BASE + '/entrar'); await page.getByLabel('E-mail ou login').fill(USER.email); await page.getByLabel('Senha').fill(USER.senha); await page.getByRole('button', { name: 'Entrar' }).click(); await page.getByText('Olá,').waitFor({ timeout: 25000 });
  for (const r of ROTAS) { try { await page.goto(BASE + r); await page.waitForTimeout(1300); const ruins = await page.evaluate(medir); if (ruins.length) { falhas += ruins.length; console.log(`FALHOU [${esquema} ${w}] ${r}`); [...new Set(ruins)].slice(0, 6).forEach((x) => console.log('   ', x)); } } catch (e) { console.log('ERRO', r, e.message.split('\n')[0]); } }
  resumo.push(`${esquema} ${w}px`); await ctx.close();
}
await browser.close(); console.log(falhas ? `CONTRASTE: ${falhas} ocorrências` : `CONTRASTE OK em ${resumo.join(', ')}`); process.exitCode = falhas ? 1 : 0;
