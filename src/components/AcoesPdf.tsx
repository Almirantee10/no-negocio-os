import React, { useState } from 'react';
import { Linking, Share, View, Platform } from 'react-native';
import { gerarPdf, textoWhatsapp, type TipoPdf } from '../lib/pdf';
import { whatsappLink } from '../lib/schemas/cliente';
import { Botao, Erro } from './ui';

export function AcoesPdf({ tipo, id, rotulo, whatsapp }: { tipo: TipoPdf; id: string; rotulo: string; whatsapp?: string | null }) {
  const [busy, setBusy] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  async function acao(qual: 'abrir' | 'whats' | 'compartilhar') {
    setErro(null); setBusy(qual);
    try {
      const { url } = await gerarPdf(tipo, id);
      if (qual === 'abrir') await Linking.openURL(url);
      else if (qual === 'whats') await Linking.openURL(whatsappLink(whatsapp ?? '', textoWhatsapp(rotulo, url)));
      else await Share.share({ message: textoWhatsapp(rotulo, url), url });
    } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } finally { setBusy(null); }
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Botao titulo="Gerar PDF" variante="secundario" onPress={() => acao('abrir')} carregando={busy === 'abrir'} style={{ flex: 1, minHeight: 44 }} />
        {whatsapp ? <Botao titulo="Enviar por WhatsApp" variante="secundario" onPress={() => acao('whats')} carregando={busy === 'whats'} style={{ flex: 1, minHeight: 44 }} /> : null}
        {Platform.OS !== 'web' ? <Botao titulo="Compartilhar" variante="secundario" onPress={() => acao('compartilhar')} carregando={busy === 'compartilhar'} style={{ flex: 1, minHeight: 44 }} /> : null}
      </View>
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
