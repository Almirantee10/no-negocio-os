import { Ionicons } from '@expo/vector-icons';

export type Item = { t: string; i: keyof typeof Ionicons.glyphMap; r?: string; perm?: string; gestao?: boolean; acao?: 'sair' | 'fotos' };
export const GRUPOS: { g: string; itens: Item[] }[] = [
  { g: 'Operacional', itens: [
    { t: 'Ordens de serviço', i: 'construct-outline', r: '/os' }, { t: 'Orçamentos', i: 'document-text-outline', r: '/orcamentos' },
    { t: 'Agenda', i: 'calendar-outline', r: '/agenda' }, { t: 'Clientes e equipamentos', i: 'people-outline', r: '/clientes' } ] },
  { g: 'Cadastros', itens: [
    { t: 'Produtos, peças e serviços', i: 'cube-outline', r: '/produtos' },
    { t: 'Tipos de atendimento', i: 'pricetags-outline', r: '/cadastros/tipos', perm: 'config.editar' }, { t: 'Categorias de serviço', i: 'albums-outline', r: '/cadastros/tipos?aba=categorias', perm: 'config.editar' }, { t: 'Modelos de checklist', i: 'checkbox-outline', r: '/cadastros/checklists', perm: 'config.editar' } ] },
  { g: 'Gestão', itens: [{ t: 'Financeiro', i: 'wallet-outline', r: '/financeiro', perm: 'financeiro.ver' }, { t: 'Minha equipe', i: 'people-circle-outline', r: '/equipe', perm: 'equipe.gerenciar' }, { t: 'Manutenção preventiva', i: 'repeat-outline', r: '/manutencao' }, { t: 'Garantias', i: 'shield-checkmark-outline', r: '/garantias' }, { t: 'Relatórios', i: 'stats-chart-outline', r: '/relatorios', perm: 'relatorios.ver', gestao: true }] },
  { g: 'Configurações', itens: [{ t: 'Meu negócio', i: 'storefront-outline', r: '/negocio', perm: 'config.editar', gestao: true }, { t: 'Sair', i: 'log-out-outline', acao: 'sair' }] },
];

