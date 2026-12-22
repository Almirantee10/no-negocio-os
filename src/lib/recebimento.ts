// Recebimento de equipamento na assistência técnica interna: checklists, estados e mensagem ao cliente.
export type EstadoItem = 'boa' | 'avaria' | 'nao_testado' | 'nao_se_aplica';
export type ItemChecklist = { item: string; estado: EstadoItem; obs?: string };
export const ESTADOS: { id: EstadoItem; rotulo: string }[] = [
  { id: 'boa', rotulo: 'Boas condições' }, { id: 'avaria', rotulo: 'Avaria' }, { id: 'nao_testado', rotulo: 'Não testado' }, { id: 'nao_se_aplica', rotulo: 'Não se aplica' },
];
export const TIPOS_EQUIPAMENTO = ['Celular', 'Notebook', 'Computador', 'Televisão', 'Eletrodoméstico', 'Outro'] as const;
export const MODELOS_PADRAO: Record<string, string[]> = {
  Celular: ['Tela', 'Touch', 'Carcaça e botões', 'Câmeras', 'Alto-falante e microfone', 'Bateria', 'Conector de carga', 'Liga normalmente'],
  Notebook: ['Tela', 'Teclado', 'Touchpad', 'Carcaça e dobradiças', 'Portas USB e vídeo', 'Bateria', 'Carregador', 'Liga normalmente'],
  Computador: ['Gabinete', 'Fonte', 'Portas frontais', 'Cabos', 'Liga normalmente', 'Vídeo'],
  Televisão: ['Tela', 'Carcaça', 'Controle remoto', 'Entradas HDMI/AV', 'Cabo de energia', 'Liga normalmente'],
  Eletrodoméstico: ['Carcaça', 'Cabo de energia', 'Painel e comandos', 'Acessórios', 'Liga normalmente'],
  Outro: ['Aparência geral', 'Cabo de energia', 'Acessórios', 'Liga normalmente'],
};
export function itensDoModelo(nomes: string[]): ItemChecklist[] { return nomes.map((item) => ({ item, estado: 'nao_testado' as EstadoItem })); }
export function normalizaModelo(texto: string): string[] { const vistos = new Set<string>(); const r: string[] = []; for (const l of texto.split('\n')) { const t = l.trim(); if (t && !vistos.has(t.toLowerCase())) { vistos.add(t.toLowerCase()); r.push(t); } } return r; }
export function resumoItens(itens: ItemChecklist[]) { const c = { boa: 0, avaria: 0, nao_testado: 0, nao_se_aplica: 0 }; for (const i of itens) c[i.estado]++; return c; }
export function validaRecebimento(v: { tipo_equipamento: string; itens: ItemChecklist[]; bloqueio_tela: boolean }): string | null {
  if (!v.tipo_equipamento.trim()) return 'Informe o tipo do equipamento.';
  if (!v.itens.length) return 'O checklist de recebimento está vazio.';
  const sem = v.itens.filter((i) => i.estado === 'avaria' && !(i.obs ?? '').trim());
  if (sem.length) return `Descreva a avaria em: ${sem.map((i) => i.item).join(', ')}.`;
  return null;
}
// Mensagem do comprovante (nunca inclui senha ou código de desbloqueio).
export function mensagemRecebimento(d: { cliente: string; empresa: string; protocolo: string; equipamento: string; avarias: string[]; acessorios?: string | null }): string {
  const l = [`Olá, ${d.cliente}! Recebemos o seu equipamento na ${d.empresa}.`, `Protocolo: ${d.protocolo}`, `Equipamento: ${d.equipamento}`];
  if (d.acessorios?.trim()) l.push(`Acessórios recebidos: ${d.acessorios.trim()}`);
  l.push(d.avarias.length ? `Avarias registradas na entrada: ${d.avarias.join('; ')}.` : 'Nenhuma avaria visível registrada na entrada.');
  l.push('Esta confirmação é só o comprovante de recebimento: não é aprovação de orçamento. Avisaremos assim que o diagnóstico estiver pronto.');
  return l.join('\n');
}
