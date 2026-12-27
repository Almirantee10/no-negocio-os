import { createClient } from 'jsr:@supabase/supabase-js@2';

const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const SITE = 'https://no-negocio-os.vercel.app';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const auth = req.headers.get('Authorization') ?? '';
  const url = Deno.env.get('SUPABASE_URL')!;
  const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } }, auth: { persistSession: false } });
  const { data: u } = await quem.auth.getUser();
  if (!u?.user) return json({ erro: 'Sessão inválida. Entre novamente.' }, 401);

  let b: any; try { b = await req.json(); } catch { return json({ erro: 'Requisição inválida.' }, 400); }
  const email = String(b.email ?? '').trim().toLowerCase(); const nome = String(b.nome ?? '').trim(); const empresa = String(b.empresa_id ?? '');
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return json({ erro: 'Informe um e-mail válido.' }, 400);
  if (nome.length < 2) return json({ erro: 'Informe o nome completo.' }, 400);

  const adm = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  { const lim = await adm.rpc('limite_pub', { p_chave: `convite-u:${u.user.id}`, p_max: 20, p_janela_seg: 3600 }); if (!lim.error && lim.data === false) return json({ erro: 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.' }, 429); }   // limite por usuário (se o banco falhar, não bloqueia)
  const { data: m } = await adm.from('membros').select('papel,ativo').eq('empresa_id', empresa).eq('user_id', u.user.id).maybeSingle();
  if (!m || !m.ativo || m.papel !== 'proprietario') return json({ erro: 'Somente o proprietário pode convidar técnicos.' }, 403);

  const { data: vagas } = await quem.rpc('equipe_vagas', { p_empresa: empresa });
  const v = Array.isArray(vagas) ? vagas[0] : vagas;
  if (!v || v.restantes < 1) return json({ erro: `Limite do plano atingido (${v?.limite ?? 0} técnico(s) adicional(is)). Desative um técnico ou mude de plano.` }, 409);

  const { data: conv, error: e1 } = await adm.auth.admin.inviteUserByEmail(email, { data: { nome, precisa_senha: true }, redirectTo: SITE });
  if (e1 || !conv?.user) {
    const ja = /already|registered|exists/i.test(e1?.message ?? '');
    return json({ erro: ja ? 'Este e-mail já possui cadastro no aplicativo. Use outro e-mail para o técnico.' : 'Não foi possível enviar o convite agora. Tente novamente em alguns minutos.' }, ja ? 409 : 502);
  }
  const dados = { empresa_id: empresa, user_id: conv.user.id, papel: b.papel === 'gestor' ? 'gestor' : 'tecnico', nome, telefone: b.telefone || null, whatsapp: b.whatsapp || null, cargo: b.cargo || null, especialidade: b.especialidade || null, admissao: b.admissao || null, cpf: b.cpf || null };
  const { error: e2 } = await adm.from('membros').insert(dados);
  if (e2) {
    await adm.auth.admin.deleteUser(conv.user.id);
    return json({ erro: /Limite do plano/.test(e2.message) ? 'Limite do plano atingido. Desative um técnico ou mude de plano.' : 'Não foi possível cadastrar o técnico.' }, 409);
  }
  return json({ ok: true, user_id: conv.user.id });
});
