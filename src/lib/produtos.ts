// Produtos da plataforma NO NEGÓCIO. O servidor (RLS + core.tem_produto) é a autoridade; isto só direciona a interface.
export type Produto = 'os' | 'automotivo' | 'transportadora' | 'aluguel';
export const PRODUTOS_DISPONIVEIS: Produto[] = ['os']; // produtos com aplicativo liberado para clientes
export const produtoDaEmpresa = (e?: { produto?: string | null } | null): Produto => {
  const p = e?.produto;
  return p === 'automotivo' || p === 'transportadora' || p === 'aluguel' ? p : 'os';
};
export const rotaDoProduto = (p: Produto): string => (p === 'os' ? '/(tabs)' : `/${p === 'automotivo' ? 'auto' : p}`);
export const segmentoDoProduto = (p: Produto): string => (p === 'os' ? '(tabs)' : p === 'automotivo' ? 'auto' : p);
const SEG_OUTROS = ['auto', 'transportadora', 'aluguel'];
/** Rota para onde a interface deve redirecionar, ou null se o usuário já está no lugar certo. */
export function redirecionarProduto(p: Produto, seg0: string | undefined): string | null {
  const comuns = ['perfil', 'assinatura', 'suporte', 'seguranca', 'privacidade-dados', 'notificacoes', 'definir-senha', 'confirmar-email', 'contratar', 'contratacao', 'admin', '(auth)', 'bem-vindo'];
  if (seg0 && comuns.includes(seg0)) return null;
  if (p === 'os') return seg0 && SEG_OUTROS.includes(seg0) ? rotaDoProduto('os') : null; // rotas do O.S. são muitas; só barra as de outros produtos
  return seg0 === segmentoDoProduto(p) ? null : rotaDoProduto(p);
}
