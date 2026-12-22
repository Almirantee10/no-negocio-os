import { abrir, entrar, check, BASE, escolherCliente, assinarEm } from './lib.mjs';
const { browser, page } = await abrir();
async function novoOrc(desc) {
  await page.goto(BASE + '/orcamentos'); await page.getByRole('button', { name: '+ Novo orçamento' }).click(); await escolherCliente(page);
  await page.getByRole('button', { name: '+ Item avulso' }).click();
  await page.getByLabel('Descrição', { exact: true }).last().fill(desc); await page.getByLabel('Valor unitário (R$)').fill('120'); await page.getByLabel('Qtd').fill('1');
  await page.getByRole('button', { name: 'Salvar orçamento' }).click(); await page.getByText(/Orçamento #\d+/).first().waitFor({ timeout: 20000 });
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await novoOrc('Troca de tela');
  check(await page.getByText('Marcar como aprovado').count() === 0, 'botão de aprovação sem registro foi removido');
  await page.getByTestId('abrir-aprovacao').click();
  // presencial sem assinatura
  await page.getByTestId('aprov-confirmar').click(); check(await page.getByText('A aprovação presencial exige a assinatura do cliente.').isVisible(), 'presencial exige assinatura');
  await assinarEm(page, 'Assinatura do cliente na aprovação');
  await page.getByTestId('aprov-confirmar').click(); await page.getByText('Aprovação registrada.').waitFor({ timeout: 20000 }); check(true, 'aprovação presencial registrada');
  await page.reload(); await page.getByText(/Aprovado em .*presencial, com assinatura/).waitFor({ timeout: 20000 }); check(true, 'detalhe mostra data, forma e quem aprovou');
  check(await page.getByTestId('abrir-aprovacao').count() === 0, 'não permite aprovar duas vezes');
  const resp = page.waitForResponse((r) => r.url().includes('/functions/v1/pdf') && r.request().method() === 'POST', { timeout: 40000 });
  await page.getByTestId('pdf-baixar').click(); const r = await resp; check(r.status() === 200, 'PDF do orçamento aprovado gerado');
  const j = await r.json(); const buf = Buffer.from(await (await fetch(j.url)).arrayBuffer()); (await import('fs')).writeFileSync('/tmp/orc-aprovado.pdf', buf); check(buf.subarray(0, 4).toString() === '%PDF', 'PDF válido');
  await page.getByRole('button', { name: 'Converter em O.S.' }).waitFor(); check(true, 'orçamento aprovado pode virar O.S.');
  // whatsapp exige descrição
  await novoOrc('Limpeza geral');
  await page.getByTestId('abrir-aprovacao').click(); await page.getByTestId('aprov-whatsapp').click();
  await page.getByTestId('aprov-confirmar').click(); check(await page.getByText(/Descreva como o cliente aprovou/).isVisible(), 'WhatsApp exige descrever a evidência');
  await page.getByTestId('aprov-obs').fill('Mensagem de WhatsApp de hoje 14h: "pode fazer"'); await page.getByTestId('aprov-confirmar').click();
  await page.getByText('Aprovação registrada.').waitFor({ timeout: 20000 }); await page.reload(); await page.getByText(/por WhatsApp/).waitFor({ timeout: 20000 }); check(true, 'aprovação por WhatsApp registrada com o registro escrito');
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
