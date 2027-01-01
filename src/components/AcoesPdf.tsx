import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { baixarPdf, enviarPdfWhatsapp, gerarPdf, mensagemDocumento, type TipoPdf } from '../lib/pdf';
import { whatsappLink } from '../lib/schemas/cliente';
import { Botao, Erro, Sucesso, Texto } from './ui';

// Visualizar, baixar e enviar o PDF (arquivo, não link) por WhatsApp / compartilhamento nativo.
export function AcoesPdf({ tipo, id, rotulo, whatsapp, cliente, numero, empresa, rotuloVer, destaque }: { destaque?: boolean; rotuloVer?: string; tipo: TipoPdf; id: string; rotulo: string; whatsapp?: string | null; cliente?: string | null; numero?: string | number | null; empresa?: string | null }) {
  const [busy, setBusy] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [aviso, setAviso] = useState<string | null>(null);
  async function acao(qual: 'ver' | 'baixar' | 'whats') {
    setErro(null); setAviso(null); setBusy(qual);
    try {
      const { url, nome } = await gerarPdf(tipo, id);
      if (qual === 'ver') await Linking.openURL(url);
      else if (qual === 'baixar') { await baixarPdf(url, nome); setAviso('PDF baixado.'); }
      else {
        const texto = mensagemDocumento(tipo, cliente, numero, empresa);
        const link = whatsapp ? whatsappLink(whatsapp, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`;
        const r = await enviarPdfWhatsapp(url, nome, texto, link);
        if (r === 'baixado_e_aberto') setAviso('Este navegador não anexa arquivos automaticamente: o PDF foi baixado e o WhatsApp foi aberto com a mensagem pronta. Anexe o arquivo baixado na conversa.');
        else if (r === 'compartilhado') setAviso('PDF pronto para enviar.');
      }
    } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } finally { setBusy(null); }
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Botao titulo={rotuloVer ?? "Visualizar PDF"} variante={destaque ? 'primario' : 'secundario'} icone={destaque ? 'eye-outline' : undefined} onPress={() => acao('ver')} carregando={busy === 'ver'} style={{ flex: 1, minHeight: destaque ? 54 : 44, minWidth: 140 }} testID="pdf-ver" />
        <Botao titulo="Baixar PDF" variante="secundario" icone={destaque ? 'download-outline' : undefined} onPress={() => acao('baixar')} carregando={busy === 'baixar'} style={destaque ? { flex: 1, minHeight: 54, minWidth: 140, borderWidth: 2, borderColor: '#166534' } : { flex: 1, minHeight: 44, minWidth: 140 }} testID="pdf-baixar" />
        <Botao titulo="Enviar pelo WhatsApp" variante={destaque ? 'primario' : 'secundario'} icone={destaque ? 'logo-whatsapp' : undefined} onPress={() => acao('whats')} carregando={busy === 'whats'} style={destaque ? { flex: 1, minHeight: 54, minWidth: '100%', backgroundColor: '#128C4A', borderColor: '#128C4A' } : { flex: 1, minHeight: 44, minWidth: 140 }} testID="pdf-whats" />
      </View>
      {aviso ? <Sucesso mensagem={aviso} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
