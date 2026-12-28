import { Platform } from 'react-native';
import { supabase } from './supabase';
import type { TipoPdf } from './pdfTexto';
import { nomeArquivoPdf } from './pdfTexto';
export { mensagemDocumento, nomeArquivoPdf } from './pdfTexto';
export type { TipoPdf } from './pdfTexto';
// modo 'manual' (só orçamento): inclui a área em branco para aprovação e assinatura em papel.
export async function gerarPdf(tipo: TipoPdf, id: string, modo?: 'manual'): Promise<{ url: string; nome: string }> {
  const { data, error } = await supabase.functions.invoke('pdf', { body: modo ? { tipo, id, modo } : { tipo, id } });
  if (error || !data?.url) throw new Error('Não foi possível gerar o PDF. Tente novamente.');
  return { url: data.url as string, nome: data.nome as string };
}
// Etiqueta do aparelho (80 x 50 mm) com QR que abre a O.S. no sistema.
export async function gerarEtiqueta(osId: string, base: string): Promise<{ url: string; nome: string }> {
  const { data, error } = await supabase.functions.invoke('etiqueta', { body: { id: osId, base } });
  if (error || !data?.url) throw new Error('Não foi possível gerar a etiqueta. Tente novamente.');
  return { url: data.url as string, nome: data.nome as string };
}
export const textoWhatsapp = (rotulo: string, url: string) => `${rotulo}\n${url}\n(o link expira em 10 minutos)`;

export type ResultadoEnvio = 'compartilhado' | 'baixado_e_aberto' | 'cancelado';
async function baixarBlob(url: string): Promise<Blob> { const r = await fetch(url); if (!r.ok) throw new Error('Não foi possível baixar o PDF.'); return r.blob(); }
function salvarNoNavegador(blob: Blob, arquivo: string) {
  const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = arquivo; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60_000);
}
export async function baixarPdf(url: string, nome: string): Promise<void> {
  const arquivo = nomeArquivoPdf(nome);
  if (Platform.OS === 'web') { salvarNoNavegador(await baixarBlob(url), arquivo); return; }
  await compartilharNativo(url, arquivo, undefined);
}
async function compartilharNativo(url: string, arquivo: string, texto?: string): Promise<ResultadoEnvio> {
  const FS = require('expo-file-system/legacy'); const Sharing = require('expo-sharing');
  const destino = `${FS.cacheDirectory}${arquivo}`; const r = await FS.downloadAsync(url, destino);
  if (r.status && r.status >= 400) throw new Error('Não foi possível baixar o PDF.');
  if (!(await Sharing.isAvailableAsync())) throw new Error('Compartilhamento indisponível neste dispositivo.');
  await Sharing.shareAsync(r.uri, { mimeType: 'application/pdf', dialogTitle: texto ?? 'Enviar PDF', UTI: 'com.adobe.pdf' });
  return 'compartilhado';
}
// Envia o ARQUIVO PDF (não um link): folha de compartilhamento do aparelho/navegador com o PDF anexado.
// Sem suporte a arquivos (ex.: navegador de computador), baixa o PDF e abre o WhatsApp na conversa do cliente com a mensagem pronta.
export async function enviarPdfWhatsapp(url: string, nome: string, texto: string, linkWhatsapp: string): Promise<ResultadoEnvio> {
  const arquivo = nomeArquivoPdf(nome);
  if (Platform.OS !== 'web') return compartilharNativo(url, arquivo, texto);
  const blob = await baixarBlob(url); const file = new File([blob], arquivo, { type: 'application/pdf' }); const nav: any = navigator;
  if (nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], text: texto, title: arquivo }); return 'compartilhado'; } catch (e: any) { if (e?.name === 'AbortError') return 'cancelado'; }
  }
  salvarNoNavegador(blob, arquivo); window.open(linkWhatsapp, '_blank', 'noopener'); return 'baixado_e_aberto';
}
