export type FormaAprovacao = 'presencial' | 'whatsapp' | 'telefone';
// A aprovação do orçamento é só um registro informativo: nada é obrigatório (assinatura, nome ou descrição) e ela nunca bloqueia a O.S.
export function validarAprovacao(_v: { forma: FormaAprovacao; nome: string; obs: string; temAssinatura: boolean }): string | null { return null; }
export const ROTULO_FORMA: Record<string, string> = { presencial: 'presencial', whatsapp: 'por WhatsApp', telefone: 'por telefone', portal: 'pelo link do cliente' };

// Mensagem do WhatsApp com o link para o cliente conferir e assinar o orçamento. Enviar o link NÃO aprova o orçamento.
export function mensagemLinkAssinatura(p: { cliente?: string | null; numero: number | string; total: string; link: string; empresa?: string | null }): string {
  return `Olá${p.cliente ? `, ${p.cliente}` : ''}!\n\nSeu orçamento nº ${p.numero} está disponível para conferência e aprovação.\n\nValor total: ${p.total}\n\nPara visualizar os serviços, conferir os valores e assinar o orçamento, acesse o link abaixo:\n\n${p.link}\n\nObrigado pela confiança!${p.empresa ? `\n\n${p.empresa}` : ''}`;
}
export type SituacaoAssinatura = 'nao_solicitada' | 'aguardando' | 'eletronica' | 'presencial' | 'manual' | 'expirado';
export const ROTULO_ASSINATURA: Record<SituacaoAssinatura, string> = { nao_solicitada: 'Não solicitada', aguardando: 'Aguardando assinatura', eletronica: 'Assinatura eletrônica concluída', presencial: 'Assinatura presencial concluída', manual: 'Documento manual anexado', expirado: 'Link expirado' };
export const ROTULO_COMERCIAL: Record<string, string> = { rascunho: 'Em elaboração', enviado: 'Aguardando aprovação', visualizado: 'Aguardando aprovação', aprovado: 'Aprovado', recusado: 'Reprovado', vencido: 'Vencido', convertido: 'Aprovado' };
export const TIPOS_ANEXO = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAX_ANEXO = 10 * 1024 * 1024;
export function validarAnexo(mime: string, tamanho: number): string | null {
  if (!TIPOS_ANEXO.includes(mime)) return 'Envie uma foto (JPG, PNG ou WEBP) ou um arquivo PDF.';
  if (!(tamanho > 0)) return 'Arquivo vazio.';
  if (tamanho > MAX_ANEXO) return 'O arquivo deve ter até 10 MB.';
  return null;
}
