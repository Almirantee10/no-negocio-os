export type TipoPdf = 'os' | 'orcamento' | 'recibo' | 'retirada' | 'entrada';
const DOC: Record<TipoPdf, { artigo: string; nome: string; complemento: string }> = {
  os: { artigo: 'a', nome: 'ordem de serviço', complemento: ', referente ao atendimento realizado' },
  orcamento: { artigo: 'o', nome: 'orçamento', complemento: ', conforme combinado' },
  recibo: { artigo: 'o', nome: 'recibo', complemento: ', referente ao pagamento recebido' },
  entrada: { artigo: 'o', nome: 'recibo de entrada', complemento: ', referente ao aparelho recebido para análise' },
  retirada: { artigo: 'o', nome: 'termo de retirada', complemento: ', referente ao aparelho retirado' },
};
// Mensagem padrão do envio do documento (cliente, número e empresa preenchidos automaticamente).
export function mensagemDocumento(tipo: TipoPdf, cliente: string | null | undefined, numero: string | number | null | undefined, empresa: string | null | undefined): string {
  const d = DOC[tipo]; const nome = (cliente ?? '').trim(); const n = numero != null && `${numero}` !== '' ? ` nº ${numero}` : '';
  return `Olá${nome ? `, ${nome}` : ''}!\n\nSegue em anexo ${d.artigo} ${d.nome}${n}${d.complemento}.\n\nAgradecemos pela confiança!\n${(empresa ?? '').trim()}`.trim();
}
export const nomeArquivoPdf = (nome: string) => (nome.toLowerCase().endsWith('.pdf') ? nome : `${nome}.pdf`).replace(/[^\w.\-]+/g, '_');

