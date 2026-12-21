import { createRequire } from 'module'; const require = createRequire(import.meta.url);
import { execSync } from 'child_process'; import { writeFileSync, readFileSync } from 'fs';
import { USER, check } from './lib.mjs';
const { createClient } = require('@supabase/supabase-js');
const env = Object.fromEntries(readFileSync('.env.local', 'utf8').split('\n').filter(Boolean).map((l) => l.split(/=(.*)/s).slice(0, 2)));
const url = env.EXPO_PUBLIC_SUPABASE_URL, key = env.EXPO_PUBLIC_SUPABASE_ANON_KEY;
const sb = createClient(url, key);
const { error } = await sb.auth.signInWithPassword({ email: USER.email, password: USER.senha }); if (error) throw error;
const call = async (c, tipo, id) => { const { data: s } = await c.auth.getSession(); const r = await fetch(`${url}/functions/v1/pdf`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${s.session.access_token}`, apikey: key }, body: JSON.stringify({ tipo, id }) }); return { status: r.status, body: await r.json() }; };
const texto = async (u, f) => { const b = Buffer.from(await (await fetch(u)).arrayBuffer()); writeFileSync(f, b); return execSync(`pdftotext ${f} -`).toString(); };
const { data: os } = await sb.from('ordens_servico').select('id,numero').eq('status', 'concluida').order('numero', { ascending: false }).limit(1).single();
const { data: orc } = await sb.from('orcamentos').select('id,numero').limit(1).single();
const { data: pg } = await sb.from('pagamentos').select('id').limit(1).single();
const { data: osf } = await sb.from('ordens_servico').select('id,numero').eq('usa_fluxo', true).eq('status', 'concluida').ilike('diagnostico', '%Capacitor queimado%').order('numero', { ascending: false }).limit(1).single();
{ const rf = await call(sb, 'os', osf.id); check(rf.status === 200, 'PDF da O.S. do fluxo gerado'); const tf = await texto(rf.body.url, '/tmp/os-fluxo.pdf');
  for (const frag of ['Horas efetivamente trabalhadas', 'Fotos antes do serviço', 'Fotos depois do serviço', 'Diagnóstico técnico', 'Capacitor queimado', 'Assinaturas', 'Assinado em', 'Técnico responsável']) check(tf.includes(frag), `PDF do fluxo contém "${frag}"`);
  execSync('pdftoppm -r 60 -png /tmp/os-fluxo.pdf /tmp/os-fluxo'); }
let r = await call(sb, 'os', os.id); check(r.status === 200, 'PDF da O.S. gerado'); let t = await texto(r.body.url, '/tmp/os.pdf');
check(t.includes(`#${os.numero}`) && t.includes('TOTAL'), 'PDF da O.S. contem numero e total');
r = await call(sb, 'orcamento', orc.id); check(r.status === 200, 'PDF do orcamento gerado'); t = await texto(r.body.url, '/tmp/orc.pdf'); check(t.includes(`#${orc.numero}`), 'PDF do orcamento contem numero');
r = await call(sb, 'recibo', pg.id); check(r.status === 200, 'recibo gerado'); t = await texto(r.body.url, '/tmp/rec.pdf'); check(/NÃO é nota fiscal/.test(t), 'recibo traz aviso de nao ser nota fiscal');
// outro usuario/empresa
const sb2 = createClient(url, key); const l2 = await sb2.auth.signInWithPassword({ email: 'e2e.outro@example.com', password: 'Senha12345' }); if (!l2.error) { r = await call(sb2, 'os', os.id); check(r.status === 403, 'usuario de outra empresa recebe 403'); } else console.log('(sem segundo usuário: checagem de outra empresa pulada; coberta pelos testes SQL de RLS)');
r = await call(sb, 'os', '00000000-0000-0000-0000-000000000000'); check(r.status === 403, 'id inexistente => 403');
