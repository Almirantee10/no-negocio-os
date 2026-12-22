import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { baixarPdf, gerarEtiqueta } from '../lib/pdf';
import { baseWeb } from '../lib/links';
import { Botao, Cartao, Erro, Sucesso, Texto } from './ui';

// Etiqueta 80x50 mm para colar no aparelho: protocolo, O.S. e QR que abre a O.S. (só quem tem login entra).
export function EtiquetaAparelho({ osId }: { osId: string }) {
  const [busy, setBusy] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [aviso, setAviso] = useState<string | null>(null);
  async function acao(qual: 'ver' | 'baixar') {
    setErro(null); setAviso(null); setBusy(qual);
    try { const { url, nome } = await gerarEtiqueta(osId, baseWeb()); if (qual === 'ver') await Linking.openURL(url); else { await baixarPdf(url, nome); setAviso('Etiqueta baixada.'); } }
    catch (e: any) { setErro(e.message ?? 'Falha ao gerar a etiqueta.'); } finally { setBusy(null); }
  }
  return (
    <Cartao testID="etiqueta">
      <Texto style={{ fontWeight: '800' }}>Etiqueta do aparelho</Texto>
      <Texto muted>Imprima (80 x 50 mm) e cole no aparelho. O QR abre a O.S. no sistema; sem login, ninguém vê nada.</Texto>
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        <Botao titulo="Visualizar etiqueta" variante="secundario" onPress={() => acao('ver')} carregando={busy === 'ver'} style={{ flex: 1, minHeight: 44, minWidth: 140 }} testID="etiqueta-ver" />
        <Botao titulo="Baixar etiqueta" variante="secundario" onPress={() => acao('baixar')} carregando={busy === 'baixar'} style={{ flex: 1, minHeight: 44, minWidth: 140 }} testID="etiqueta-baixar" />
      </View>
      {aviso ? <Sucesso mensagem={aviso} /> : null}{erro ? <Erro mensagem={erro} /> : null}
    </Cartao>
  );
}
