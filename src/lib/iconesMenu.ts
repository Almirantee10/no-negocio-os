import type { NomeIcone } from '../components/Icone';

// Ícone Phosphor de cada item do menu (por id). Itens novos sem entrada usam o círculo genérico.
export const ICONE_MENU: Record<string, NomeIcone> = {
  dashboard: 'SquaresFour', os: 'ClipboardText', orcamentos: 'FileText', agenda: 'CalendarBlank', clientes: 'Users', equipamentos: 'Cpu', garantias: 'ShieldCheck',
  financeiro: 'Wallet', produtos: 'Cube', equipe: 'UsersThree', relatorios: 'ChartBar', manutencao: 'ArrowsClockwise',
  tipos: 'Tag', 'servicos-cat': 'Wrench', fornecedores: 'Buildings', 'tipos-equip': 'Cpu', acessorios: 'Lightning', checklists: 'CheckSquare',
  negocio: 'Storefront', segmento: 'GitBranch', atendimento: 'Clock', visual: 'Palette', documentos: 'File', pagamento: 'CreditCard', formas: 'Money',
  perfil: 'UserCircle', assinatura: 'Medal', suporte: 'Lifebuoy', notificacoes: 'Bell', privacidade: 'Fingerprint', seguranca: 'Lock', admin: 'ShieldCheck', sair: 'SignOut',
};
export const iconeDoMenu = (id: string): NomeIcone => ICONE_MENU[id] ?? 'Info';
