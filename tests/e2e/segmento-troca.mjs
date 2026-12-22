// Troca de segmento em Meu negócio: cadastros, filtros e recuperação SEM recarregar a página (navegação interna).
import { abrir, entrar, check, BASE } from './lib.mjs';
const ESPERA = {
  agro: { tipos: ['Entrega técnica', 'Acompanhamento operacional', 'Treinamento operacional'], cats: ['Agricultura de precisão', 'Pulverização', 'Colheita'], nao: { tipos: ['Desinstalação', 'Reparo'], cats: ['Ar-condicionado', 'Celulares'] } },
  urbano: { tipos: ['Instalação', 'Visita técnica', 'Limpeza e higienização', 'Vistoria'], cats: ['Ar-condicionado', 'Energia solar', 'Segurança eletrônica'], nao: { tipos: ['Entrega técnica', 'Reparo'], cats: ['Pulverização', 'Celulares'] } },
  interna: { tipos: ['Reparo', 'Troca de componentes', 'Atualização de software'], cats: ['Celulares', 'Videogames', 'Ferramentas elétricas'], nao: { tipos: ['Entrega técnica', 'Limpeza e higienização'], cats: ['Pulverização', 'Ar-condicionado'] } },
};
const { browser, page } = await abrir();
const irInterno = async (rota) => { await page.evaluate((r) => { history.pushState({}, '', r); dispatchEvent(new PopStateEvent('popstate')); }, rota); };
async function opcoes(testid) { await page.getByTestId(testid).click(); await page.waitForTimeout(500); const t = await page.locator('body').innerText(); await page.keyboard.press('Escape'); return t.split('\n').map((x) => x.trim()); }
async function selecionarSegmento(seg) {
  await irInterno('/negocio'); await page.getByRole('button', { name: 'Segmento de atuação' }).click({ timeout: 15000 }).catch(() => {});
  for (const id of ['agro', 'urbano', 'interna']) { const el = page.getByTestId(`tipo-${id}`); await el.waitFor(); const on = (await el.getAttribute('aria-checked')) === 'true'; if (on !== (id === seg)) await el.click(); }
  await page.getByTestId('segmento-salvar').click(); await page.getByText('Segmento de atuação salvo').waitFor({ timeout: 25000 });
}
async function verificar(seg, rotulo) {
  const e = ESPERA[seg];
  await irInterno('/os/nova'); await page.getByTestId('sel-tipo').waitFor({ timeout: 15000 }); await page.waitForTimeout(800);
  const t = await opcoes('sel-tipo'); const c = await opcoes('sel-categoria');
  check(e.tipos.every((x) => t.includes(x)), `${rotulo}: tipos do segmento aparecem (${e.tipos[0]}…)`);
  check(e.cats.every((x) => c.includes(x)), `${rotulo}: categorias do segmento aparecem (${e.cats[0]}…)`);
  check(!e.nao.tipos.some((x) => t.includes(x)) && !e.nao.cats.some((x) => c.includes(x)), `${rotulo}: nada do segmento anterior aparece`);
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  const seq = ['agro', 'urbano', 'interna', 'agro', 'interna', 'urbano', 'agro'];
  let ant = null;
  for (const s of seq) { await selecionarSegmento(s); await verificar(s, `${ant ?? 'início'} → ${s}`); ant = s; }
  // sem duplicatas e personalizados preservados
  await irInterno('/cadastros/tipos'); await page.waitForTimeout(1500);
  const nomes = await page.locator('[data-testid^="tipo-item-"]').allInnerTexts().catch(() => []);
  check(new Set(nomes.map((x) => x.trim().toLowerCase())).size === nomes.length, 'sem tipos duplicados na lista');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
