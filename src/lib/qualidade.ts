// Checklist de qualidade antes de liberar o aparelho (assistência interna): testes finais por tipo de equipamento.
export type EstadoQ = 'pendente' | 'ok' | 'falha' | 'nao_se_aplica';
export type ItemQ = { item: string; estado: EstadoQ; obs?: string };
export const ESTADOS_Q: { id: EstadoQ; rotulo: string }[] = [{ id: 'ok', rotulo: 'Aprovado' }, { id: 'falha', rotulo: 'Falhou' }, { id: 'nao_se_aplica', rotulo: 'Não se aplica' }, { id: 'pendente', rotulo: 'Pendente' }];
export const TESTES_PADRAO: Record<string, string[]> = {
  Celular: ['Liga e inicia o sistema', 'Tela e touch', 'Câmeras', 'Alto-falante e microfone', 'Carga da bateria', 'Wi-Fi e rede móvel', 'Botões e vibração'],
  Notebook: ['Liga e inicia o sistema', 'Tela', 'Teclado e touchpad', 'Portas USB e vídeo', 'Bateria e carregador', 'Wi-Fi', 'Temperatura em uso'],
  Computador: ['Liga e inicia o sistema', 'Vídeo', 'Portas', 'Fonte e cabos', 'Temperatura em uso'],
  Televisão: ['Liga e exibe imagem', 'Som', 'Entradas HDMI/AV', 'Controle remoto'],
  Eletrodoméstico: ['Liga e funciona', 'Painel e comandos', 'Cabo de energia', 'Sem ruídos ou aquecimento anormais'],
  Outro: ['Liga e funciona', 'Acessórios devolvidos', 'Aparência geral'],
};
export function itensIniciais(tipo: string, modelo?: string[] | null): ItemQ[] { return (modelo?.length ? modelo : TESTES_PADRAO[tipo] ?? TESTES_PADRAO.Outro).map((item) => ({ item, estado: 'pendente' as EstadoQ })); }
export function resumoQ(itens: ItemQ[]) { const c = { ok: 0, falha: 0, nao_se_aplica: 0, pendente: 0 }; for (const i of itens) c[i.estado]++; return c; }
// Devolve o motivo que impede aprovar, ou null quando pode liberar.
export function podeAprovar(itens: ItemQ[]): string | null {
  if (!itens.length) return 'O checklist está vazio.';
  const r = resumoQ(itens);
  if (r.falha) return `Há ${r.falha} teste(s) que falharam. Corrija e refaça o teste antes de liberar.`;
  if (r.pendente) return `Faltam ${r.pendente} teste(s) a conferir.`;
  return null;
}
