import React, { useState } from 'react';
import { Linking, Platform } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { assinaturaOsUrl } from '../lib/links';
import { whatsappLink } from '../lib/schemas/cliente';
import { baixarPdf, gerarPdf } from '../lib/pdf';
import { Botao, Cartao, Erro, Texto } from './ui';

// Assinatura remota: o cliente abre o link no celular, vê o relatório final e assina sem criar conta.
export function AssinaturaRemota({ os, empresa }: { os: { id: string; numero: number; clientes: { nome: string; whatsapp: string | null } }; empresa?: string }) {
  const qc = useQueryClient(); const [link, setLink] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [copiado, setCopiado] = useState(false); const [baixando, setBaixando] = useState(false);
  const gerar = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'os_assinar', p_alvo: os.id, p_dias: 7 }); if (error || !data) throw new Error('Não foi possível gerar o link de assinatura.'); return assinaturaOsUrl(String(data)); },
    onSuccess: (u) => { setLink(u); setErro(null); setCopiado(false); }, onError: (e: any) => setErro(e.message) });
  async function copiar() { try { if (Platform.OS === 'web' && (navigator as any).clipboard) await (navigator as any).clipboard.writeText(link!); setCopiado(true); } catch { setCopiado(false); } }
  const msg = link ? `Olá, ${os.clientes.nome}! Segue o relatório final da O.S. #${os.numero}${empresa ? ` de ${empresa}` : ''} para você conferir e assinar pelo celular: ${link}` : '';
  return (
    <Cartao testID="assinatura-remota">
      <Texto style={{ fontWeight: '800' }}>Assinatura remota por link</Texto>
      <Texto muted>O cliente abre o link no celular, confere serviços, peças e valor total e assina sem criar conta. O link vale 7 dias.</Texto>
      {link ? <>
        <Texto testID="assin-link">{link}</Texto>
        {os.clientes.whatsapp ? <Botao titulo="Enviar por WhatsApp" variante="secundario" testID="assin-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp!, msg))} /> : null}
        <Botao titulo={copiado ? 'Link copiado' : 'Copiar link'} variante="secundario" testID="assin-copiar" onPress={copiar} />
        <Botao titulo="Já assinou? Atualizar" variante="secundario" testID="assin-atualizar" onPress={() => { void qc.invalidateQueries({ queryKey: ['os'] }); }} />
      </> : null}
      <Botao titulo={link ? 'Gerar novo link' : 'Gerar link de assinatura'} variante={link ? 'secundario' : 'primario'} onPress={() => gerar.mutate()} carregando={gerar.isPending} testID="assin-gerar" />
      <Botao titulo="Baixar PDF para assinatura manual" variante="secundario" icone="download-outline" testID="assin-pdf-manual" carregando={baixando} onPress={async () => { setBaixando(true); setErro(null); try { const { url, nome } = await gerarPdf('os', os.id); await baixarPdf(url, nome); } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } finally { setBaixando(false); } }} />
      {erro ? <Erro mensagem={erro} /> : null}
    </Cartao>
  );
}
