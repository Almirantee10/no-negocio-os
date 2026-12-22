// Atalhos de teclado do computador (funções puras, testáveis). Teclas simples só valem fora de campos de texto.
export type TeclaEvento = { key: string; ctrl?: boolean; meta?: boolean; alt?: boolean; shift?: boolean; digitando: boolean };
export type AcaoAtalho = { tipo: 'buscar' | 'criar' | 'ajuda' | 'recolher' | 'fechar' } | { tipo: 'ir'; destino: string };
export const DESTINOS_G: Record<string, { destino: string; rotulo: string }> = {
  i: { destino: '/', rotulo: 'Início' }, o: { destino: '/os', rotulo: 'Ordens de serviço' }, c: { destino: '/clientes', rotulo: 'Clientes' },
  a: { destino: '/agenda', rotulo: 'Agenda' }, q: { destino: '/orcamentos', rotulo: 'Orçamentos' }, f: { destino: '/financeiro', rotulo: 'Financeiro' },
};
export const LISTA_ATALHOS: { teclas: string; descricao: string }[] = [
  { teclas: '/  ou  Ctrl+K', descricao: 'Pesquisar cliente ou nº da O.S.' },
  { teclas: 'N', descricao: 'Abrir o menu “Nova” (criar O.S., orçamento, cliente…)' },
  { teclas: 'Ctrl+B', descricao: 'Recolher ou expandir o menu lateral' },
  ...Object.entries(DESTINOS_G).map(([k, v]) => ({ teclas: `G depois ${k.toUpperCase()}`, descricao: `Ir para ${v.rotulo}` })),
  { teclas: '?', descricao: 'Mostrar esta lista de atalhos' },
  { teclas: 'Esc', descricao: 'Fechar menus e janelas' },
];
// Devolve a ação e se a próxima tecla deve completar a sequência "G + letra".
export function resolverAtalho(t: TeclaEvento, aguardandoG: boolean): { acao: AcaoAtalho | null; aguardandoG: boolean } {
  const k = t.key.length === 1 ? t.key.toLowerCase() : t.key; const mod = !!(t.ctrl || t.meta);
  if (k === 'Escape') return { acao: { tipo: 'fechar' }, aguardandoG: false };
  if (mod && !t.alt) { if (k === 'k') return { acao: { tipo: 'buscar' }, aguardandoG: false }; if (k === 'b') return { acao: { tipo: 'recolher' }, aguardandoG: false }; return { acao: null, aguardandoG: false }; }
  if (t.digitando || t.alt) return { acao: null, aguardandoG: false };
  if (aguardandoG) { const d = DESTINOS_G[k]; return { acao: d ? { tipo: 'ir', destino: d.destino } : null, aguardandoG: false }; }
  if (k === 'g') return { acao: null, aguardandoG: true };
  if (k === '/') return { acao: { tipo: 'buscar' }, aguardandoG: false };
  if (k === 'n') return { acao: { tipo: 'criar' }, aguardandoG: false };
  if (k === '?') return { acao: { tipo: 'ajuda' }, aguardandoG: false };
  return { acao: null, aguardandoG: false };
}
