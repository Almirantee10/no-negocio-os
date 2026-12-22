// Painel e Kanban por segmento. Fase "mista" (urbano+interna) e fase "interna" (rodar com ?fase=interna após ajustar a empresa).
import { abrir, entrar, check, BASE } from './lib.mjs';
const fase = process.argv[2] ?? 'mista';
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  if (fase === 'mista') {
    await page.getByTestId('painel-assistencia').waitFor({ timeout: 20000 }); check(true, 'empresa com assistência vê o painel da assistência no início');
    check(await page.getByText('Equipamentos recebidos').isVisible() && await page.getByText('Prontos para retirada').isVisible(), 'indicadores de recebidos e prontos para retirada');
    await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
    check(await page.getByTestId('coluna-abertas').getByText('Abertas', { exact: true }).isVisible(), 'empresa mista mantém o vocabulário padrão do quadro');
    check(await page.getByTestId('coluna-pausadas').isVisible(), 'empresa mista mantém todas as colunas');
  } else {
    await page.getByTestId('painel-assistencia').waitFor({ timeout: 20000 });
    await page.getByText('Meu trabalho').click(); await page.getByTestId('painel-meu-trabalho').waitFor({ timeout: 15000 });
    check((await page.getByText('Horas trabalhadas').count()) === 0 && (await page.getByText('Km registrados').count()) === 0, 'assistência não mostra horas nem km no painel pessoal');
    await page.goto(BASE + '/os'); await page.getByTestId('quadro').waitFor({ timeout: 20000 });
    check(await page.getByTestId('coluna-abertas').getByText('Equipamento recebido').isVisible() && await page.getByTestId('coluna-finalizadas').getByText('Entregue').isVisible() && await page.getByTestId('coluna-aguardando_assinatura').getByText('Pronto para retirada').isVisible(), 'quadro usa o vocabulário da oficina');
    check((await page.getByTestId('coluna-pausadas').count()) === 0 && (await page.getByTestId('coluna-agendadas').count()) === 0, 'colunas sem uso na assistência ficam ocultas');
    check((await page.getByText('Hora corrida', { exact: true }).count()) === 0, 'sem filtro de hora corrida na assistência');
  }
} catch (e) { console.log('ERRO', e.message.split('\n')[0]); process.exitCode = 1; } finally { await browser.close(); }
