import { abrir, entrar, check, BASE, chromium, USER, escolherCliente } from './lib.mjs';
import { writeFileSync } from 'fs';
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
writeFileSync('/tmp/e2e-foto2.png', png);
const { browser, page } = await abrir();
async function assinar(pg, titulo) {
  const bs = pg.getByRole('button', { name: /Abrir área de assinatura|Refazer assinatura/ }); await (titulo.includes('técnico') ? bs.last() : bs.first()).click();
  const c = pg.getByTestId(`canvas-${titulo}`); await c.waitFor(); await pg.waitForTimeout(900); const b = await c.boundingBox();
  await pg.mouse.move(b.x + 20, b.y + 20); await pg.mouse.down();
  for (let i = 1; i <= 8; i++) await pg.mouse.move(b.x + 20 + i * 15, b.y + 20 + (i % 3) * 15);
  await pg.mouse.up();
  await pg.getByRole('button', { name: 'Confirmar assinatura' }).click();
}
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova');
  await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E fluxo completo'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const url = page.url();
  // etapa 1
  await page.getByTestId('stepper').waitFor();
  check(await page.getByText('Etapa 1 de 9: Identificação').isVisible(), 'barra de progresso na etapa 1');
  await page.getByTestId('obs-iniciais').fill('Cliente avisou que o portão é azul');
  await page.getByTestId('continuar').click(); await page.getByText('Etapa 2 de 9').waitFor();
  await page.getByTestId('continuar').click();
  check(await page.getByText('Inicie o atendimento.').isVisible(), 'não avança sem iniciar o atendimento');
  // etapa 2: iniciar
  await page.getByTestId('iniciar-atendimento').click();
  await page.getByText('Etapa 3 de 9: Fotos antes').waitFor({ timeout: 15000 });
  check(true, 'atendimento iniciado e foi para fotos antes');
  await page.getByText('Tempo trabalhado').waitFor({ timeout: 15000 }); check(true, 'contador de tempo visível');
  await page.getByText(/Em atendimento · prioridade/).waitFor({ timeout: 15000 }); check(true, 'status Em atendimento');
  // etapa 3: fotos antes com descrição e confirmação
  const [fc] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Galeria (antes)' }).click()]);
  await fc.setFiles('/tmp/e2e-foto2.png');
  await page.getByLabel('Descrição da foto').fill('Condensadora suja');
  check(await page.getByText(/Antes do serviço · /).isVisible(), 'foto identificada como Antes do serviço, com data/hora');
  await page.getByRole('button', { name: /Confirmar 1 foto/ }).click();
  await page.getByRole('button', { name: 'Excluir foto' }).waitFor({ timeout: 20000 });
  check(true, 'foto confirmada e salva');
  await page.waitForTimeout(1500); await page.getByLabel('Ampliar foto').first().click();
  await page.getByTestId('foto-ampliada').waitFor({ timeout: 10000 }); check(true, 'foto pode ser ampliada');
  await page.getByTestId('foto-ampliada').click();
  await page.getByTestId('continuar').click();
  // etapa 4: bloqueio e autosave
  await page.getByText('Etapa 4 de 9').waitFor();
  await page.getByTestId('continuar').click();
  check(await page.getByText('Preencha o diagnóstico técnico e os serviços realizados.').isVisible(), 'exige diagnóstico e serviços para avançar');
  await page.getByTestId('f-diagnostico').fill('Capacitor queimado');
  await page.getByTestId('f-servico').fill('Troca do capacitor 35uF');
  await page.getByText(/Salvo automaticamente/).waitFor({ timeout: 15000 });
  check(true, 'salvamento automático');
  // pausar / retomar
  await page.getByRole('button', { name: 'Pausar atendimento' }).click(); await page.getByTestId('confirmar-pausa').click();
  await page.getByRole('button', { name: 'Retomar atendimento' }).waitFor({ timeout: 10000 });
  check(await page.getByText('Atendimento pausado').first().isVisible(), 'pausa registrada');
  await page.waitForTimeout(2500);
  await page.getByRole('button', { name: 'Retomar atendimento' }).click();
  await page.getByRole('button', { name: 'Pausar atendimento' }).waitFor({ timeout: 10000 });
  check(true, 'atendimento retomado');
  // recuperação: recarregar a página volta na mesma etapa com os dados
  await page.getByTestId('continuar').click(); await page.getByText('Etapa 5 de 9').waitFor();
  await page.waitForTimeout(1500); await page.reload(); await page.getByTestId('stepper').waitFor({ timeout: 20000 });
  await page.getByText('Etapa 5 de 9: Fotos depois').waitFor({ timeout: 10000 }); check(true, 'volta exatamente na etapa onde parou');
  await page.getByTestId('etapa-4').click();
  check((await page.getByTestId('f-diagnostico').inputValue()) === 'Capacitor queimado', 'dados preservados após recarregar');
  await page.getByTestId('continuar').click();
  // etapa 5: fotos depois + lado a lado
  const [fc2] = await Promise.all([page.waitForEvent('filechooser'), page.getByRole('button', { name: 'Galeria (depois)' }).click()]);
  await fc2.setFiles('/tmp/e2e-foto2.png');
  await page.getByRole('button', { name: /Confirmar 1 foto/ }).click();
  await page.getByTestId('antes-depois').getByText('Depois').waitFor({ timeout: 15000 });
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="antes-depois"] img').length >= 2, null, { timeout: 15000 });
  check(true, 'fotos antes e depois lado a lado');
  await page.getByTestId('continuar').click();
  // etapa 6: encerrar
  await page.getByTestId('encerrar-atendimento').click();
  await page.getByTestId('resumo-horas').waitFor({ timeout: 15000 });
  check(await page.getByText(/Total trabalhado: \d\d:\d\d:\d\d/).isVisible(), 'resumo de horas trabalhadas');
  check(await page.getByText(/Pausas: 1/).isVisible(), 'pausa contabilizada no resumo');
  await page.getByRole('button', { name: 'Corrigir início' }).click();
  await page.getByRole('button', { name: 'Salvar correção' }).click();
  check(await page.getByText(/justificativa/i).first().isVisible(), 'correção de horário exige justificativa');
  await page.getByTestId('ajuste-justificativa').fill('Técnico esqueceu de encerrar na hora');
  const agora = new Date(Date.now() - 10 * 60_000); const pad = (n) => String(n).padStart(2, '0');
  await page.getByTestId('ajuste-valor').fill(`${agora.getFullYear()}-${pad(agora.getMonth() + 1)}-${pad(agora.getDate())} ${pad(agora.getHours())}:${pad(agora.getMinutes())}`);
  await page.getByRole('button', { name: 'Salvar correção' }).click();
  await page.getByText('Histórico de correções de horário').waitFor({ timeout: 15000 });
  check(true, 'correção registrada no histórico com justificativa');
  await page.getByTestId('continuar').click();
  // etapa 7 revisão
  await page.getByTestId('revisao').waitFor();
  check(await page.getByText('Capacitor queimado').isVisible(), 'revisão mostra o diagnóstico');
  await page.getByRole('button', { name: 'Corrigir diagnóstico e serviços' }).click();
  check(await page.getByText('Etapa 4 de 9').isVisible(), 'da revisão dá para voltar e corrigir');
  await page.getByTestId('etapa-7').click(); await page.getByTestId('continuar').click();
  // etapa 8 assinaturas
  await page.getByText('Etapa 8 de 9').waitFor();
  await page.getByTestId('continuar').click();
  check(await page.getByText('Colete as assinaturas do cliente e do técnico.').isVisible(), 'não avança sem assinaturas');
  await assinar(page, 'Assinatura do cliente'); await page.getByText('Assinatura do cliente salva.').waitFor({ timeout: 15000 }).catch(async () => { console.log('TELA:', (await page.locator('body').innerText()).slice(0, 700)); throw new Error('assinatura não salvou'); });
  await assinar(page, 'Assinatura do técnico'); await page.getByText('Assinatura do técnico salva.').waitFor({ timeout: 15000 });
  await page.getByText(/Técnico assinou em/).waitFor({ timeout: 15000 }); await page.getByText(/Cliente assinou em/).waitFor({ timeout: 15000 }); check(true, 'duas assinaturas salvas');
  await page.getByTestId('continuar').click();
  // etapa 9
  await page.getByText('Etapa 9 de 9').waitFor();
  check(await page.getByText('Tudo certo para finalizar.').isVisible(), 'sem pendências na finalização');
  await page.getByTestId('resumo-financeiro').waitFor({ timeout: 15000 });
  check(await page.getByTestId('resumo-subtotal').isVisible() && await page.getByTestId('resumo-pecas').isVisible(), 'resumo financeiro na finalização com subtotal e peças');
  const totalAntes = await page.getByTestId('resumo-total').innerText();
  if (await page.getByTestId('final-desconto').count() && !/R\$\s?0,00/.test(totalAntes)) { await page.getByTestId('final-desconto').fill('10'); await page.waitForTimeout(400); check((await page.getByTestId('resumo-total').innerText()) !== totalAntes && await page.getByTestId('resumo-desconto').isVisible(), 'desconto atualiza o total automaticamente'); await page.getByTestId('final-desconto').fill(''); }
  check(/R\$/.test(totalAntes), 'total geral exibido na finalização (' + totalAntes + ')');
  await page.getByTestId('editar-valores').click(); check(await page.getByText('Etapa 4 de 9').isVisible(), 'Editar valores volta para a etapa de serviços e peças');
  await page.getByTestId('etapa-9').click(); await page.getByText('Etapa 9 de 9').waitFor(); check(await page.getByTestId('previa-pdf').isVisible(), 'botão de prévia do PDF presente');
  await page.getByRole('button', { name: 'Finalizar O.S.' }).click();
  await page.getByText('O.S. finalizada').waitFor({ timeout: 20000 });
  check(true, 'O.S. finalizada');
  await page.getByTestId('resumo-horas-final').waitFor({ timeout: 15000 }); check(true, 'resumo de horas na O.S. concluída');
  check(await page.getByTestId('voltar-os').isVisible(), 'botão Voltar para ordens de serviço após finalizar');
} finally { await browser.close(); }
