import { createRequire } from 'module'; const require = createRequire(import.meta.url);
import { readFileSync } from 'fs';
import { abrir, entrar, check, BASE, USER, concluirNoFluxo, assinarEm, escolherCliente } from './lib.mjs';
const { createClient } = require('@supabase/supabase-js');
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const { browser, page } = await abrir();
try {
  await entrar(page); await page.getByText('Olá,').waitFor({ timeout: 20000 });
  await page.goto(BASE + '/os/nova');
  await escolherCliente(page);
  await page.getByTestId('os-desc').fill('E2E versões'); await page.getByRole('button', { name: 'Abrir O.S.' }).click();
  await page.getByText(/^O\.S\. #\d+/).first().waitFor({ timeout: 15000 });
  const url = page.url(); const id = url.split('/').pop();
  await concluirNoFluxo(page, { item: 'Serviço v1', valor: '80' });
  check(true, 'O.S. v1 finalizada');
  // alteração direta via API numa O.S. concluída é bloqueada pelo banco
  const sb = createClient(env.EXPO_PUBLIC_SUPABASE_URL, env.EXPO_PUBLIC_SUPABASE_ANON_KEY);
  await sb.auth.signInWithPassword({ email: USER.email, password: USER.senha });
  const up = await sb.from('ordens_servico').update({ diagnostico: 'adulterado' }).eq('id', id);
  check(!!up.error && /Reabra/.test(up.error.message), 'banco bloqueia alterar O.S. concluída sem reabrir');
  const itemUp = await sb.from('os_itens').update({ descricao: 'x' }).eq('os_id', id);
  check(!!itemUp.error, 'banco bloqueia alterar itens da O.S. concluída');
  // reabrir exige motivo
  await page.getByRole('button', { name: 'Reabrir para correção (nova versão)' }).click();
  await page.getByRole('button', { name: 'Confirmar reabertura' }).click();
  await page.getByText(/motivo da reabertura/i).first().waitFor({ timeout: 10000 }); check(true, 'reabrir exige motivo');
  await page.getByTestId('motivo-reabrir').fill('Cliente pediu troca de peça adicional');
  await page.getByRole('button', { name: 'Confirmar reabertura' }).click();
  await page.getByTestId('topicos').waitFor({ timeout: 20000 }); check(true, 'reaberta como nova versão, volta aos tópicos');
  await page.getByTestId('topico-assinaturas').click();
  check(!(await page.getByText(/Cliente assinou em/).count()), 'assinaturas anteriores foram limpas (nova assinatura exigida)');
  await page.getByTestId('finalizar-os').click(); await page.getByTestId('pendencias').waitFor();
  check(/Assinatura do cliente pendente/.test(await page.getByTestId('pendencias').innerText()), 'não finaliza sem assinar de novo');
  await page.getByTestId('pend-assinaturas').first().click();
  await assinarEm(page, 'Assinatura do cliente'); await page.getByText(/Cliente assinou em/).waitFor({ timeout: 15000 });
  await assinarEm(page, 'Assinatura do técnico'); await page.getByText(/Técnico assinou em/).waitFor({ timeout: 15000 });
  await page.getByTestId('finalizar-os').click(); await page.getByTestId('confirmar-finalizar').click(); await page.getByText('O.S. finalizada').waitFor({ timeout: 20000 });
  await page.getByTestId('versoes-anteriores').waitFor({ timeout: 15000 });
  check(await page.getByText(/Versão 1 · guardada/).isVisible(), 'versão 1 preservada no histórico');
  const { data: v } = await sb.from('os_versoes').select('versao,motivo,dados').eq('os_id', id);
  check(v?.length === 1 && v[0].dados.assinatura_cliente_path, 'versão anterior guardada com a assinatura original');
  const { data: o } = await sb.from('ordens_servico').select('versao').eq('id', id).single();
  check(o.versao === 2, 'O.S. agora está na versão 2');
} finally { await browser.close(); }
