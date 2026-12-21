import { supabase } from './supabase';
export type TipoPdf = 'os' | 'orcamento' | 'recibo';
export async function gerarPdf(tipo: TipoPdf, id: string): Promise<{ url: string; nome: string }> {
  const { data, error } = await supabase.functions.invoke('pdf', { body: { tipo, id } });
  if (error || !data?.url) throw new Error('Não foi possível gerar o PDF. Tente novamente.');
  return { url: data.url as string, nome: data.nome as string };
}
export const textoWhatsapp = (rotulo: string, url: string) => `${rotulo}\n${url}\n(o link expira em 10 minutos)`;
