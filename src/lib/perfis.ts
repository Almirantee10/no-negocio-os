// Perfis de acesso e permissões por categoria (lógica pura). As chaves são as aplicadas pelo servidor (RLS/RPC).
export type Perfil = 'administrador' | 'tecnico' | 'admin_tecnico';
export const PERFIS: { id: Perfil; nome: string; desc: string }[] = [
  { id: 'administrador', nome: 'Administrador', desc: 'Gestão e administração da empresa.' },
  { id: 'tecnico', nome: 'Técnico', desc: 'Execução dos serviços e atendimentos.' },
  { id: 'admin_tecnico', nome: 'Administrador e técnico', desc: 'Gestão da empresa e execução de serviços.' },
];
const GESTOR = ['catalogo.gerenciar', 'cliente.gerenciar', 'financeiro.ver', 'orcamento.aprovar', 'os.concluir', 'os.criar', 'os.editar', 'os.ver_todas', 'relatorios.ver', 'desconto.conceder', 'os.cancelar', 'horas.editar', 'orcamento.criar', 'cliente.ver_todos', 'preco.alterar', 'estoque.ver'];
const TECNICO = ['os.concluir', 'os.editar', 'horas.editar'];
export const padraoDoPerfil = (p: Perfil): Record<string, boolean> => Object.fromEntries((p === 'tecnico' ? TECNICO : GESTOR).map((k) => [k, true]));

export const GRUPOS_PERMISSOES: { grupo: string; itens: [string, string][]; soDono?: boolean }[] = [
  { grupo: 'Ordens de serviço', itens: [['os.criar', 'Criar O.S.'], ['os.editar', 'Editar O.S.'], ['os.concluir', 'Finalizar O.S.'], ['os.cancelar', 'Cancelar atendimentos'], ['os.ver_todas', 'Visualizar O.S. de outros técnicos'], ['horas.editar', 'Editar horas e quilometragem']] },
  { grupo: 'Orçamentos', itens: [['orcamento.criar', 'Criar e editar orçamentos'], ['preco.alterar', 'Alterar valores'], ['desconto.conceder', 'Conceder descontos'], ['orcamento.aprovar', 'Aprovar orçamentos e converter em O.S.']] },
  { grupo: 'Financeiro', itens: [['financeiro.ver', 'Visualizar valores, faturamento e contas'], ['financeiro.editar', 'Registrar recebimentos e despesas'], ['relatorios.ver', 'Acessar relatórios']] },
  { grupo: 'Cadastros', itens: [['cliente.gerenciar', 'Cadastrar e editar clientes e equipamentos'], ['cliente.ver_todos', 'Ver todos os clientes'], ['catalogo.gerenciar', 'Produtos, peças, serviços e tipos de atendimento']] },
  { grupo: 'Administração', soDono: true, itens: [['config.editar', 'Dados da empresa, documentos e dados bancários'], ['equipe.gerenciar', 'Gerenciar usuários e permissões']] },
];
export const valorPermissao = (perfil: Perfil, extras: Record<string, boolean>, k: string) => (k in extras ? extras[k] : padraoDoPerfil(perfil)[k] === true);
// Só grava o que difere do padrão do perfil.
export function diferencas(perfil: Perfil, estado: Record<string, boolean>): Record<string, boolean> {
  const pad = padraoDoPerfil(perfil); const r: Record<string, boolean> = {};
  for (const [k, v] of Object.entries(estado)) if ((pad[k] === true) !== v) r[k] = v; return r;
}
export function perfilDe(papel: string, atende: boolean): Perfil { return papel === 'tecnico' ? 'tecnico' : atende ? 'admin_tecnico' : 'administrador'; }
export function validaCriacao(f: { nome: string; login: string; senha: string; confirma: string; email: string }): string | null {
  if (f.nome.trim().length < 2) return 'Informe o nome completo.';
  if (!/^[a-z0-9._-]{3,30}$/.test(f.login.trim().toLowerCase())) return 'Login: 3 a 30 caracteres (letras, números, ponto, hífen ou sublinhado).';
  if (f.senha.length < 8 || !/[A-Za-z]/.test(f.senha) || !/\d/.test(f.senha)) return 'A senha inicial deve ter pelo menos 8 caracteres, com letras e números.';
  if (f.senha !== f.confirma) return 'A confirmação não confere com a senha.';
  if (f.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.email.trim())) return 'E-mail inválido.';
  return null;
}
