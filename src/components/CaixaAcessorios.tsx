import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { Botao } from './ui';

// Caixa "Selecionar acessórios": os itens não ficam soltos; abrem numa mini tela com bolinha que fica verde ("Ativado").
export function CaixaAcessorios({ lista, sel, onChange, testID = 'os-eq-ac' }: { lista: { id: string; nome: string }[]; sel: string[]; onChange: (ids: string[]) => void; testID?: string }) {
  const t = useTheme(); const [aberto, setAberto] = useState(false);
  const alt = (id: string) => onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  const nomes = lista.filter((a) => sel.includes(a.id)).map((a) => a.nome);
  return (<>
    <Pressable testID={`${testID}-abrir`} accessibilityRole="button" onPress={() => setAberto(true)} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: nomes.length ? '#16A34A' : t.border, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 }}>
      <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Selecionar acessórios</Text>
        <Text style={{ color: t.muted, fontSize: 13 }}>{nomes.length ? nomes.join(', ') : 'Nada selecionado'}</Text></View>
      {nomes.length ? <View style={{ minWidth: 28, height: 28, borderRadius: 14, backgroundColor: '#16A34A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 }}><Text style={{ color: '#FFFFFF', fontWeight: '800' }}>{nomes.length}</Text></View> : null}
      <Text style={{ color: t.muted, fontSize: 22 }}>›</Text>
    </Pressable>
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
      <View style={{ flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 16 }}>
        <View style={{ maxHeight: '88%', borderRadius: 18, backgroundColor: t.card, padding: 16, gap: 10, borderWidth: 1, borderColor: t.border }}>
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>Acessórios recebidos</Text>
          <Text style={{ color: t.muted }}>Toque no círculo para marcar o que veio junto. Toque de novo para desmarcar.</Text>
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {lista.map((a) => { const on = sel.includes(a.id); return (
              <Pressable key={a.id} testID={`${testID}-${a.nome}`} accessibilityRole="checkbox" accessibilityState={{ checked: on }} onPress={() => alt(a.id)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 54, paddingHorizontal: 12, borderRadius: 14, borderWidth: 1, borderColor: on ? '#16A34A' : t.border, backgroundColor: on ? '#16A34A14' : t.card }}>
                <View style={{ width: 28, height: 28, borderRadius: 14, borderWidth: 2, borderColor: on ? '#16A34A' : t.muted, backgroundColor: on ? '#16A34A' : '#FFFFFF', alignItems: 'center', justifyContent: 'center' }}>{on ? <Text style={{ color: '#FFFFFF', fontWeight: '800', fontSize: 16 }}>✓</Text> : null}</View>
                <Text style={{ color: t.fg, fontSize: 16, flex: 1, fontWeight: on ? '700' : '500' }}>{a.nome}</Text>
                {on ? <Text style={{ color: '#16A34A', fontWeight: '800', fontSize: 13 }}>Ativado</Text> : null}
              </Pressable>); })}
          </ScrollView>
          <Botao titulo={`Concluir${nomes.length ? ` (${nomes.length})` : ''}`} onPress={() => setAberto(false)} testID={`${testID}-concluir`} />
        </View>
      </View>
    </Modal></>);
}
