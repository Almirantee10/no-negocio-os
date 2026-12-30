import React, { useState } from 'react';
import { Modal, Pressable, SafeAreaView, Text, View } from 'react-native';
import { SvgUri } from 'react-native-svg';
import { useTheme } from '../lib/useTheme';
import { useUrlArquivo } from '../lib/queries/negocio';
import { Icone } from './Icone';
import { Botao } from './ui';

// Cartão de uma assinatura (cliente ou técnico): status, prévia compacta depois de salva e, abaixo, a área de captura de sempre (children).
export function CartaoAssinatura({ titulo, icone, path, quando, children, testID }: { titulo: string; icone: 'User' | 'Wrench'; path?: string | null; quando?: string | null; children: React.ReactNode; testID?: string }) {
  const t = useTheme(); const [ver, setVer] = useState(false); const url = useUrlArquivo(path); const feita = !!path;
  const verde = t.claro ? '#15803D' : '#86EFAC';
  const prev = (w: number) => (url.data ? <View style={{ width: w, height: w / 2, backgroundColor: '#fff', borderRadius: 8, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}><SvgUri uri={url.data} width={w} height={w / 2} /></View> : null);
  return (
    <View testID={testID} style={{ borderWidth: 1, borderColor: t.border, backgroundColor: t.card, borderRadius: 12, padding: 14, gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: t.claro ? '#E5EFE8' : '#1F3A2A', alignItems: 'center', justifyContent: 'center' }}><Icone nome={icone} tamanho={20} cor={t.claro ? '#143D2C' : '#86EFAC'} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 15 }}>{titulo}</Text>
          {feita ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}><Icone nome="CheckCircle" tamanho={14} cor={verde} ativo /><Text testID={`${testID}-status`} style={{ color: verde, fontSize: 12, fontWeight: '600' }}>Assinatura realizada{quando ? ` · ${quando}` : ''}</Text></View>
            : <Text testID={`${testID}-status`} style={{ color: t.muted, fontSize: 12 }}>Pendente de assinatura.</Text>}
        </View>
      </View>
      {feita ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>{prev(120)}<Botao titulo="Visualizar assinatura" variante="secundario" testID={`${testID}-ver`} onPress={() => setVer(true)} style={{ flexGrow: 1, flexBasis: 150 }} /></View> : null}
      {children}
      <Modal visible={ver} transparent animationType="fade" onRequestClose={() => setVer(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: t.card, borderRadius: 12, padding: 14, gap: 10, width: '100%', maxWidth: 480 }}>
            <Text style={{ color: t.fg, fontWeight: '800' }}>{titulo}</Text>
            <View style={{ alignSelf: 'center' }}>{prev(Math.min(440, 300))}</View>
            <Botao titulo="Fechar" variante="secundario" onPress={() => setVer(false)} />
          </View>
        </SafeAreaView>
      </Modal>
    </View>);
}
