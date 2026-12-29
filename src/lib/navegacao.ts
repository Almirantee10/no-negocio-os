// Fonte ÚNICA da navegação: o menu "Mais" do celular, o menu lateral do computador e a tela /mais leem daqui.
// A visibilidade depende só de permissão, tipo de negócio e plano — nunca do modo de visão do painel ("Meu trabalho"/"Gestão").
export type Categoria = 'Operacional' | 'Gestão' | 'Cadastros' | 'Configurações';
export const CATEGORIAS: Categoria[] = ['Operacional', 'Gestão', 'Cadastros', 'Configurações'];
export type ItemNav = {
  id: string; nome: string; icone: string; rota?: string; categoria: Categoria;
  perm?: string;                 // permissão necessária
  segmentos?: string[];          // tipos de negócio compatíveis (vazio = todos)
  planos?: string[];             // planos que incluem o item (vazio = todos)
  acao?: 'sair';
};
export const ITENS_NAV: ItemNav[] = [
  { id: 'dashboard', nome: 'Dashboard', icone: 'speedometer-outline', rota: '/', categoria: 'Operacional' },
  { id: 'os', nome: 'Ordens de serviço', icone: 'construct-outline', rota: '/os', categoria: 'Operacional' },
  { id: 'orcamentos', nome: 'Orçamentos', icone: 'document-text-outline', rota: '/orcamentos', categoria: 'Operacional' },
  { id: 'agenda', nome: 'Agenda', icone: 'calendar-outline', rota: '/agenda', categoria: 'Operacional' },
  { id: 'clientes', nome: 'Clientes e equipamentos', icone: 'people-outline', rota: '/clientes', categoria: 'Operacional' },
  { id: 'equipamentos', nome: 'Equipamentos', icone: 'hardware-chip-outline', rota: '/equipamentos', categoria: 'Operacional' },
  { id: 'garantias', nome: 'Garantias', icone: 'shield-checkmark-outline', rota: '/garantias', categoria: 'Operacional' },

  { id: 'financeiro', nome: 'Financeiro', icone: 'wallet-outline', rota: '/financeiro', categoria: 'Gestão', perm: 'financeiro.ver' },
  { id: 'produtos', nome: 'Produtos, peças e serviços', icone: 'cube-outline', rota: '/produtos', categoria: 'Gestão' },
  { id: 'equipe', nome: 'Minha equipe', icone: 'people-circle-outline', rota: '/equipe', categoria: 'Gestão', perm: 'equipe.gerenciar' },
  { id: 'relatorios', nome: 'Relatórios', icone: 'stats-chart-outline', rota: '/relatorios', categoria: 'Gestão', perm: 'relatorios.ver' },
  { id: 'manutencao', nome: 'Manutenção preventiva', icone: 'repeat-outline', rota: '/manutencao', categoria: 'Gestão' },

  { id: 'tipos', nome: 'Tipos de atendimento', icone: 'pricetags-outline', rota: '/cadastros/tipos', categoria: 'Cadastros', perm: 'os.editar' },
  { id: 'servicos-cat', nome: 'Serviços específicos', icone: 'construct-outline', rota: '/cadastros/servicos', categoria: 'Cadastros', perm: 'catalogo.gerenciar' },
  { id: 'fornecedores', nome: 'Fornecedores', icone: 'business-outline', rota: '/cadastros/fornecedores', categoria: 'Cadastros', perm: 'catalogo.gerenciar' },
  { id: 'tipos-equip', nome: 'Tipos de equipamento', icone: 'hardware-chip-outline', rota: '/cadastros/equipamentos', categoria: 'Cadastros', perm: 'config.editar', segmentos: ['interna', 'agro'] },
  { id: 'marcas-modelos', nome: 'Marcas e modelos', icone: 'pricetag-outline', rota: '/cadastros/marcas', categoria: 'Cadastros', perm: 'config.editar', segmentos: ['agro'] },
  { id: 'acessorios', nome: 'Acessórios recebidos', icone: 'flash-outline', rota: '/cadastros/acessorios', categoria: 'Cadastros', perm: 'config.editar', segmentos: ['interna'] },
  { id: 'checklists', nome: 'Modelos de checklist', icone: 'checkbox-outline', rota: '/cadastros/checklists', categoria: 'Cadastros', perm: 'config.editar', segmentos: ['interna'] },

  { id: 'negocio', nome: 'Meu negócio', icone: 'storefront-outline', rota: '/negocio', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'segmento', nome: 'Segmento de atuação', icone: 'git-branch-outline', rota: '/negocio?aba=segmento', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'atendimento', nome: 'Horas, km e cobrança', icone: 'time-outline', rota: '/negocio/atendimento', categoria: 'Configurações', perm: 'config.editar', segmentos: ['agro', 'urbano'] },
  { id: 'visual', nome: 'Personalização do aplicativo', icone: 'color-palette-outline', rota: '/negocio?aba=visual', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'documentos', nome: 'Personalização dos documentos', icone: 'document-outline', rota: '/negocio?aba=documentos', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'pagamento', nome: 'Dados bancários e Pix', icone: 'card-outline', rota: '/negocio?aba=pagamento', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'formas', nome: 'Formas de pagamento', icone: 'cash-outline', rota: '/cadastros/formas-pagamento', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'perfil', nome: 'Meu perfil', icone: 'person-circle-outline', rota: '/perfil', categoria: 'Configurações' },
  { id: 'assinatura', nome: 'Minha assinatura', icone: 'ribbon-outline', rota: '/assinatura', categoria: 'Configurações', perm: 'config.editar' },
  { id: 'suporte', nome: 'Suporte', icone: 'help-buoy-outline', rota: '/suporte', categoria: 'Configurações' },
  { id: 'notificacoes', nome: 'Notificações', icone: 'notifications-outline', rota: '/notificacoes', categoria: 'Configurações' },
  { id: 'privacidade', nome: 'Privacidade e meus dados', icone: 'finger-print-outline', rota: '/privacidade-dados', categoria: 'Configurações' },
  { id: 'seguranca', nome: 'Segurança', icone: 'lock-closed-outline', rota: '/seguranca', categoria: 'Configurações' },
  { id: 'admin', nome: 'Administração da plataforma', icone: 'shield-checkmark-outline', rota: '/admin', categoria: 'Configurações', perm: '__admin__' },
  { id: 'sair', nome: 'Sair', icone: 'log-out-outline', categoria: 'Configurações', acao: 'sair' },
];

export type ContextoNav = { pode: (chave: string) => boolean; tipos: string[]; plano?: string | null; admin?: boolean };
export function itemVisivel(i: ItemNav, c: ContextoNav): boolean {
  if (i.perm === '__admin__') return !!c.admin; // área exclusiva dos donos da plataforma
  if (i.perm && !c.pode(i.perm)) return false;
  if (i.segmentos?.length && !i.segmentos.some((s) => c.tipos.includes(s))) return false;
  if (i.planos?.length && c.plano && !i.planos.includes(c.plano)) return false;
  return true;
}
export function menuVisivel(c: ContextoNav, itens: ItemNav[] = ITENS_NAV): { categoria: Categoria; itens: ItemNav[] }[] {
  return CATEGORIAS.map((categoria) => ({ categoria, itens: itens.filter((i) => i.categoria === categoria && itemVisivel(i, c)) })).filter((g) => g.itens.length > 0);
}
// Item selecionado: mesma página e, quando a rota tem ?aba=, a mesma aba.
export function itemAtivo(i: ItemNav, pathname: string, params: Record<string, string | string[] | undefined> = {}): boolean {
  if (!i.rota) return false;
  const [base, qs] = i.rota.split('?'); const aba = qs ? new URLSearchParams(qs).get('aba') : null;
  const atual = typeof params.aba === 'string' ? params.aba : null;
  if (base === '/') return pathname === '/' || pathname === '/index';
  if (!(pathname === base || pathname.startsWith(base + '/'))) return false;
  const maisEspecifico = ITENS_NAV.some((o) => { const b = o.rota?.split('?')[0]; return o.id !== i.id && !!b && b.length > base.length && b !== '/' && (pathname === b || pathname.startsWith(b + '/')); });
  if (maisEspecifico) return false;
  if (aba) return atual === aba;
  // item sem aba (ex.: "Meu negócio") só fica ativo quando nenhuma aba específica de outro item está aberta
  const irmaoComAba = ITENS_NAV.some((o) => o.id !== i.id && o.rota?.startsWith(base + '?'));
  return !(irmaoComAba && atual);
}
