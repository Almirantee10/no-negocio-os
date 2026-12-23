// Assistência interna: recebimento com protocolo, checklist, avaria obrigatória descrita, modelo editável.
import { abrir, entrar, check, BASE, escolherCliente, assinarEm } from './lib.mjs';
const { browser, page } = await abrir();
async function novaOsInterna(desc) {
  await page.goto(BASE + '/os/nova'); await page.getByTestId('os-tipo-negocio').waitFor(); await escolherCliente(page);
  await page.getByTestId('os-tipo-negocio').click(); await page.getByText('Assistência técnica interna').click();
  await page.getByLabel('O que o cliente pediu? *').fill(desc); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.waitForURL(/\/os\/[0-9a-f-]{20,}/, { timeout: 15000 }); await page.getByTestId('recebimento-interno').waitFor({ timeout: 10000 });
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await novaOsInterna('Celular não carrega');
  await page.getByTestId('rec-categoria').click(); await page.getByText('Celulares', { exact: true }).last().click();
  await page.getByTestId('rec-tipo').click(); check(!(await page.getByText('Receptor GPS', { exact: true }).isVisible().catch(() => false)), 'tipos de outras categorias não aparecem'); await page.getByText('Smartphone', { exact: true }).last().click();
  await page.getByTestId('rec-item-0').waitFor();
  check(await page.getByText('Estado da tela', { exact: true }).first().isVisible(), 'checklist de recebimento do Smartphone carregado automaticamente');
  await page.getByTestId('rec-marca').click(); await page.getByText('Apple', { exact: true }).last().click();
  await page.getByTestId('rec-modelo').click(); await page.getByText('iPhone 15 Pro Max', { exact: true }).last().click();
  check(true, 'marca e modelo selecionados');
  await page.getByTestId('rec-acessorios-abrir').click();
  check(await page.getByTestId('rec-ac-Capinha').isVisible() && !(await page.getByText('Ativado').first().isVisible().catch(() => false)), 'acessório vinculado disponível e não marcado'); check(await page.getByTestId('rec-sem-acessorios').isVisible(), 'opção nenhum acessório recebido'); await page.getByTestId('rec-ac-Capinha').click(); await page.screenshot({ path: '/tmp/ac.png' }); console.log('DBG', await page.getByTestId('rec-ac-Capinha').getAttribute('aria-checked'), await page.getByTestId('rec-ac-Capinha').getAttribute('role'), await page.getByTestId('rec-ac-Capinha').innerText()); check(true && await page.getByTestId('rec-ac-Capinha').getByText('Ativado').isVisible(), 'círculo verde e "Ativado" ao marcar'); await page.getByTestId('rec-ac-concluir').click();
  await page.getByTestId('rec-item-0').getByText('Avaria', { exact: true }).click();
  await page.getByTestId('rec-salvar').click();
  check(await page.getByText(/Descreva a avaria em: Estado da tela/).isVisible(), 'avaria exige descrição');
  await page.getByTestId('rec-avaria-0').fill('trincada no canto');
  await page.getByTestId('rec-item-1').getByText('Boas condições').click();
  await page.getByTestId('rec-acessorios').fill('carregador e capa');
  await page.getByTestId('rec-salvar').click(); await page.getByTestId('protocolo').waitFor({ timeout: 10000 });
  const proto = await page.getByTestId('protocolo').innerText(); check(/REC-\d{4}-\d{5}/.test(proto), 'protocolo gerado: ' + proto.match(/REC-\S+/)?.[0]);
  await page.getByTestId('registrar-fotos-abrir').click(); await page.getByTestId('folha-fotos').waitFor({ timeout: 8000 });
  check(await page.getByTestId('fotos-opcao-antes').isVisible() && await page.getByTestId('fotos-opcao-depois').isVisible(), 'mini janela com Fotos de antes e Fotos de depois');
  check((await page.getByTestId('fotos-status-antes').getAttribute('aria-label')) === 'pendente' && (await page.getByTestId('fotos-status-depois').getAttribute('aria-label')) === 'pendente', 'indicadores pendentes sem fotos');
  check(/de \d+/.test(await page.getByTestId('fotos-contador').innerText()), 'contador de fotos da O.S. na janela');
  await page.getByTestId('fotos-opcao-antes').click(); check(await page.getByTestId('foto-camera-antes').isVisible() && await page.getByTestId('foto-galeria-antes').isVisible(), 'fotos de antes: câmera e galeria'); await page.getByTestId('fotos-concluir').click(); await page.getByTestId('folha-fechar').click();
  await page.reload(); await page.getByTestId('protocolo').waitFor({ timeout: 15000 });
  check(await page.getByTestId('rec-avaria-0').inputValue() === 'trincada no canto', 'recebimento persistido após recarregar');
  check(await page.getByTestId('rec-whats').isVisible(), 'comprovante por WhatsApp disponível');
  check(!(await page.locator('body').innerText()).toLowerCase().includes('cpf'), 'sem dados desnecessários');
  // Recibo de entrada: assinatura do cliente + PDF
  await page.getByTestId('recibo-entrada').waitFor(); check(await page.getByTestId('entrada-assinada').count() === 0, 'recibo de entrada começa sem assinatura');
  await assinarEm(page, 'Assinatura do cliente na entrada (opcional)'); await page.getByTestId('entrada-assinada').waitFor({ timeout: 15000 }); check(true, 'cliente assinou o recibo de entrada');
  await page.reload(); await page.getByTestId('entrada-assinada').waitFor({ timeout: 15000 }); check(true, 'assinatura da entrada persiste após recarregar');
  const resp = page.waitForResponse((r) => r.url().includes('/functions/v1/pdf') && r.request().method() === 'POST', { timeout: 40000 });
  await page.getByTestId('recibo-entrada').getByTestId('pdf-baixar').click(); const r = await resp; check(r.status() === 200, 'PDF do recibo de entrada gerado');
  const j = await r.json(); check(/recibo-entrada-REC-\d{4}-\d{5}\.pdf/.test(j.nome), 'nome do arquivo: ' + j.nome);
  const buf = Buffer.from(await (await fetch(j.url)).arrayBuffer()); check(buf.subarray(0, 4).toString() === '%PDF', `arquivo é PDF válido (${buf.length} bytes)`); (await import('fs')).writeFileSync('/tmp/entrada.pdf', buf);
  await page.getByTestId('rec-acessorios').fill('carregador, capa e cabo'); await page.getByTestId('rec-salvar').click(); await page.getByText(/Recebimento atualizado|atualizado/i).first().waitFor({ timeout: 10000 }).catch(() => {});
  await page.reload(); await page.getByTestId('recibo-entrada').waitFor({ timeout: 15000 }); check(await page.getByTestId('entrada-assinada').count() === 0, 'mudar o recebimento depois da assinatura exige nova assinatura');
  // Etiqueta com QR
  await page.getByTestId('etiqueta').waitFor({ timeout: 15000 });
  const re = page.waitForResponse((r) => r.url().includes('/functions/v1/etiqueta') && r.request().method() === 'POST', { timeout: 40000 });
  await page.getByTestId('etiqueta-baixar').click(); const rr = await re; check(rr.status() === 200, 'etiqueta gerada');
  const je = await rr.json(); check(/etiqueta-REC-\d{4}-\d{5}\.pdf/.test(je.nome), 'nome do arquivo: ' + je.nome);
  const be = Buffer.from(await (await fetch(je.url)).arrayBuffer()); check(be.subarray(0, 4).toString() === '%PDF', `etiqueta é PDF válido (${be.length} bytes)`); (await import('fs')).writeFileSync('/tmp/etiqueta.pdf', be);
} finally { await browser.close(); }
