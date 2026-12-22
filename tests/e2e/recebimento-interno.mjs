// Assistência interna: recebimento com protocolo, checklist, avaria obrigatória descrita, modelo editável.
import { abrir, entrar, check, BASE, escolherCliente } from './lib.mjs';
const { browser, page } = await abrir();
async function novaOsInterna(desc) {
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('os-tipo-negocio').click(); await page.getByText('Assistência técnica interna').click();
  await page.getByLabel('O que o cliente pediu? *').fill(desc); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('recebimento-interno').waitFor({ timeout: 10000 });
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/cadastros/checklists'); await page.getByTestId('modelo-itens').waitFor();
  await page.getByRole('button', { name: 'Celular', exact: true }).click(); await page.waitForTimeout(500);
  await page.getByTestId('modelo-itens').fill('Tela\nBateria\nLeitor de chip'); await page.getByTestId('modelo-salvar').click(); await page.getByText('Modelo salvo').waitFor();
  check(true, 'modelo de checklist editado e salvo');
  await novaOsInterna('Celular não carrega');
  await page.getByTestId('rec-tipo').click(); await page.getByText('Celular', { exact: true }).last().click();
  await page.getByTestId('rec-item-2').waitFor();
  check(await page.getByText('Leitor de chip').isVisible() && (await page.getByTestId('rec-item-3').count()) === 0, 'checklist usa o modelo editado (3 itens)');
  await page.getByTestId('rec-item-0').getByText('Avaria', { exact: true }).click();
  await page.getByTestId('rec-salvar').click();
  check(await page.getByText(/Descreva a avaria em: Tela/).isVisible(), 'avaria exige descrição');
  await page.getByTestId('rec-avaria-0').fill('trincada no canto');
  await page.getByTestId('rec-item-1').getByText('Boas condições').click();
  await page.getByTestId('rec-acessorios').fill('carregador e capa');
  await page.getByTestId('rec-salvar').click(); await page.getByTestId('protocolo').waitFor({ timeout: 10000 });
  const proto = await page.getByTestId('protocolo').innerText(); check(/REC-\d{4}-\d{5}/.test(proto), 'protocolo gerado: ' + proto.match(/REC-\S+/)?.[0]);
  await page.reload(); await page.getByTestId('protocolo').waitFor({ timeout: 15000 });
  check(await page.getByTestId('rec-avaria-0').inputValue() === 'trincada no canto', 'recebimento persistido após recarregar');
  check(await page.getByTestId('rec-whats').isVisible(), 'comprovante por WhatsApp disponível');
  check(!(await page.locator('body').innerText()).toLowerCase().includes('cpf'), 'sem dados desnecessários');
} finally { await browser.close(); }
