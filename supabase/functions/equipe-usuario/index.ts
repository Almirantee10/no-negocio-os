import { createClient } from 'jsr:@supabase/supabase-js@2';

// Gestão de usuários da empresa: criar (login + senha inicial), redefinir senha, ativar/desativar.
// A chave de serviço fica só aqui. Toda ação confere o usuário que chamou e o limite do plano.
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'content-type, authorization, apikey, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });
const DOMINIO = 'usuarios.nonegocio.app';
const PERMS = ['os.criar','os.ver_todas','os.editar','os.concluir','cliente.gerenciar','financeiro.ver','financeiro.editar','orcamento.aprovar','catalogo.gerenciar','relatorios.ver','desconto.conceder','os.cancelar','horas.editar','orcamento.criar','cliente.ver_todos','preco.alterar','estoque.ver'];

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors });
  if (req.method !== 'POST') return json({ erro: 'método não permitido' }, 405);
  const url = Deno.env.get('SUPABASE_URL')!;
  const quem = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } }, auth: { persistSession: false } });
  const { data: u } = await quem.auth.getUser();
  if (!u?.user) return json({ erro: 'Sessão inválida. Entre novamente.' }, 401);
  let b: any; try { b = await req.json(); } catch { return json({ erro: 'Requisição inválida.' }, 400); }
  const empresa = String(b.empresa_id ?? ''); const acao = String(b.acao ?? '');
  const adm = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  { const lim = await adm.rpc('limite_pub', { p_chave: `equipe-u:${u.user.id}`, p_max: 60, p_janela_seg: 3600 }); if (!lim.error && lim.data === false) return json({ erro: 'Muitas solicitações em pouco tempo. Aguarde alguns minutos e tente novamente.' }, 429); }   // limite por usuário (se o banco falhar, não bloqueia)

  const { data: eu } = await adm.from('membros').select('papel,ativo,permissoes_extra').eq('empresa_id', empresa).eq('user_id', u.user.id).maybeSingle();
  if (!eu || !eu.ativo) return json({ erro: 'Sem acesso a esta empresa.' }, 403);
  let pode = eu.papel === 'proprietario';
  if (!pode) {
    if (eu.permissoes_extra && 'equipe.gerenciar' in eu.permissoes_extra) pode = eu.permissoes_extra['equipe.gerenciar'] === true;
    else { const { data: pp } = await adm.from('permissoes_papel').select('chave').eq('papel', eu.papel).eq('chave', 'equipe.gerenciar'); pode = !!pp?.length; }
  }
  if (!pode) return json({ erro: 'Você não tem permissão para gerenciar usuários.' }, 403);
  // Conta sem assinatura ativa (modo somente leitura): não cria nem altera usuários.
  const { data: acesso } = await adm.rpc('assinatura_acesso_servidor', { p_empresa: empresa });
  if (acesso === 'leitura') return json({ erro: 'LOS80: Sua assinatura não está ativa. Assine o plano para continuar utilizando esta funcionalidade.' }, 403);

  const senhaOk = (s: string) => s.length >= 8 && /[A-Za-z]/.test(s) && /\d/.test(s);

  if (acao === 'criar') {
    const nome = String(b.nome ?? '').trim(); const login = String(b.login ?? '').trim().toLowerCase(); const senha = String(b.senha ?? '');
    const perfil = String(b.perfil ?? 'tecnico');
    if (nome.length < 2) return json({ erro: 'Informe o nome completo.' }, 400);
    if (!/^[a-z0-9._-]{3,30}$/.test(login)) return json({ erro: 'Login deve ter de 3 a 30 caracteres: letras minúsculas, números, ponto, hífen ou sublinhado.' }, 400);
    if (!senhaOk(senha)) return json({ erro: 'A senha inicial deve ter pelo menos 8 caracteres, com letras e números.' }, 400);
    if (!['administrador', 'tecnico', 'admin_tecnico'].includes(perfil)) return json({ erro: 'Perfil inválido.' }, 400);
    const contato = String(b.email_contato ?? '').trim().toLowerCase();
    if (contato && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contato)) return json({ erro: 'E-mail inválido.' }, 400);

    const { data: vagas } = await quem.rpc('equipe_vagas', { p_empresa: empresa });
    const v = Array.isArray(vagas) ? vagas[0] : vagas;
    if (!v || v.restantes < 1) return json({ erro: `Limite do plano atingido (${v?.limite ?? 0} usuários ativos). Desative um usuário ou contrate o plano MASTER.` }, 409);

    const { data: novo, error: e1 } = await adm.auth.admin.createUser({ email: `${login}@${DOMINIO}`, password: senha, email_confirm: true, user_metadata: { nome, precisa_senha: true } });
    if (e1 || !novo?.user) return json({ erro: /already|registered|exists/i.test(e1?.message ?? '') ? 'Este login já está em uso. Escolha outro.' : 'Não foi possível criar o usuário agora.' }, /already|registered|exists/i.test(e1?.message ?? '') ? 409 : 502);

    const perm: Record<string, boolean> = {}; if (b.permissoes && typeof b.permissoes === 'object') for (const k of PERMS) if (k in b.permissoes) perm[k] = b.permissoes[k] === true;
    const dados = { empresa_id: empresa, user_id: novo.user.id, papel: perfil === 'tecnico' ? 'tecnico' : 'gestor', atende: perfil !== 'administrador', ativo: b.ativo === false ? false : true, nome, login,
      telefone: b.telefone || null, whatsapp: b.whatsapp || null, cargo: b.cargo || null, especialidade: b.especialidade || null, cpf: b.cpf || null, email_contato: contato || null, permissoes_extra: perm };
    const { error: e2 } = await adm.from('membros').insert(dados);
    if (e2) { await adm.auth.admin.deleteUser(novo.user.id); return json({ erro: /Limite do plano/.test(e2.message) ? 'Limite do plano atingido. Desative um usuário ou contrate o plano MASTER.' : 'Não foi possível cadastrar o usuário.' }, 409); }
    await adm.from('auditoria').insert({ empresa_id: empresa, user_id: u.user.id, tabela: 'membros', registro_id: novo.user.id, acao: 'USUARIO_CRIADO', antes: null, depois: { nome, login, perfil, permissoes: perm } });
    return json({ ok: true, user_id: novo.user.id });
  }

  const alvo = String(b.user_id ?? '');
  const { data: m } = await adm.from('membros').select('papel,ativo,nome').eq('empresa_id', empresa).eq('user_id', alvo).maybeSingle();
  if (!m) return json({ erro: 'Usuário não encontrado.' }, 404);
  if (m.papel === 'proprietario') return json({ erro: 'A conta do proprietário não pode ser alterada por aqui.' }, 403);

  if (acao === 'senha') {
    const senha = String(b.senha ?? ''); if (!senhaOk(senha)) return json({ erro: 'A nova senha deve ter pelo menos 8 caracteres, com letras e números.' }, 400);
    const { error } = await adm.auth.admin.updateUserById(alvo, { password: senha, user_metadata: { precisa_senha: true } });
    if (error) return json({ erro: 'Não foi possível redefinir a senha.' }, 502);
    await adm.from('auditoria').insert({ empresa_id: empresa, user_id: u.user.id, tabela: 'membros', registro_id: alvo, acao: 'SENHA_REDEFINIDA', antes: null, depois: { usuario: m.nome } });
    return json({ ok: true });
  }
  if (acao === 'ativo') {
    const ativo = b.ativo === true;
    const { error } = await adm.from('membros').update({ ativo }).eq('empresa_id', empresa).eq('user_id', alvo);
    if (error) return json({ erro: /Limite do plano/.test(error.message) ? 'Limite do plano atingido. Desative outro usuário antes de reativar ou contrate o plano MASTER.' : 'Não foi possível alterar o status.' }, 409);
    await adm.auth.admin.updateUserById(alvo, { ban_duration: ativo ? 'none' : '876000h' });
    if (!ativo) await adm.auth.admin.signOut(alvo, 'global').catch(() => {});
    await adm.from('auditoria').insert({ empresa_id: empresa, user_id: u.user.id, tabela: 'membros', registro_id: alvo, acao: ativo ? 'USUARIO_ATIVADO' : 'USUARIO_DESATIVADO', antes: null, depois: { usuario: m.nome } });
    return json({ ok: true });
  }
  return json({ erro: 'Ação inválida.' }, 400);
});
