// Envio do PDF como ARQUIVO: baixar, compartilhar nativo (Web Share com arquivo) e fallback para navegador sem suporte.
import { abrir, entrar, check, BASE } from './lib.mjs';
const { browser, page } = await abrir();
async function abrirOs() {
  await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
  await page.getByText('E2E recebimento completo').first().click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await abrirOs();
  for (const b of [/Visualizar (PDF|O\.S\.)/, 'Baixar PDF', 'Enviar pelo WhatsApp']) await page.getByRole('button', { name: b }).first().waitFor({ timeout: 10000 });
  check(true, 'botões Visualizar PDF, Baixar PDF e Enviar pelo WhatsApp');
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.getByTestId('pdf-baixar').first().click()]);
  const nome = dl.suggestedFilename(); check(/^os-\d+.*\.pdf$/.test(nome), 'baixa o arquivo PDF (' + nome + ')');

  // Fallback (navegador sem compartilhamento de arquivos): baixa o PDF e abre o WhatsApp com a mensagem
  await page.addInitScript(() => { window.__aberto = null; window.open = (u) => { window.__aberto = String(u); return null; }; });
  await abrirOs();
  const [dl2] = await Promise.all([page.waitForEvent('download', { timeout: 40000 }), page.getByTestId('pdf-whats').first().click()]);
  check(/\.pdf$/.test(dl2.suggestedFilename()), 'fallback: PDF baixado para anexar');
  await page.getByText(/Anexe o arquivo baixado/).waitFor({ timeout: 10000 }); check(true, 'fallback explica como anexar');
  const aberto = await page.evaluate(() => window.__aberto); const txt = decodeURIComponent((aberto ?? '').split('text=')[1] ?? '');
  check(/^https:\/\/wa\.me\/55\d+\?text=/.test(aberto ?? '') || /^https:\/\/wa\.me\/\?text=/.test(aberto ?? ''), 'abre o WhatsApp do cliente (' + (aberto ?? '').slice(0, 30) + '…)');
  check(/^Olá, E2E João Silva!/.test(txt) && /Segue em anexo a ordem de serviço nº \d+, referente ao atendimento realizado\./.test(txt) && /Agradecemos pela confiança!\nE2E Frio Bom$/.test(txt), 'mensagem personalizada (cliente, número, empresa)');

  // Compartilhamento nativo com arquivo (Web Share Level 2 — Android/iOS/Chrome/Safari)
  const p2 = await (await browser.newContext({ viewport: { width: 390, height: 844 } })).newPage();
  await p2.addInitScript(() => { window.__share = null; navigator.canShare = (d) => !!d?.files?.length; navigator.share = async (d) => { const f = d.files[0]; window.__share = { nome: f.name, tipo: f.type, bytes: f.size, texto: d.text }; }; });
  await p2.goto(BASE + '/entrar'); await p2.getByLabel('E-mail').fill('e2e.teste@example.com'); await p2.getByLabel('Senha').fill('Senha12345'); await p2.getByRole('button', { name: 'Entrar' }).click();
  await p2.getByText('Olá,').waitFor({ timeout: 20000 });
  await p2.goto(BASE + '/os'); await p2.getByTestId('quadro').waitFor({ timeout: 20000 }); await p2.getByText('E2E recebimento completo').first().click();
  await p2.getByTestId('pdf-whats').first().click();
  let sh = null; for (let i = 0; i < 60 && !sh; i++) { sh = await p2.evaluate(() => window.__share); if (!sh) await p2.waitForTimeout(500); }
  check(sh && sh.tipo === 'application/pdf' && sh.bytes > 2000 && /\.pdf$/.test(sh.nome), 'compartilhamento nativo recebe o ARQUIVO PDF (' + sh?.nome + ', ' + sh?.bytes + ' bytes), não um link');
  check(/Segue em anexo a ordem de serviço/.test(sh.texto), 'mensagem acompanha o arquivo');
  console.log('PDF-ENVIO OK');
} catch (e) { console.log('ERRO', e.message); process.exitCode = 1; await page.screenshot({ path: '/tmp/pdf-envio-erro.png' }); } finally { await browser.close(); }
