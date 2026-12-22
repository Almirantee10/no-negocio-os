import React, { useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { celulasDoMes, mesDe, mudarMes, MESES, SEMANA } from '../lib/calendario';
import { hojeISO } from '../lib/preventiva';
import { Botao, Campo } from './ui';

// Campo de data: aceita digitar AAAA-MM-DD e também escolher no calendário. O valor é sempre ISO.
export function CampoData({ rotulo, value, onChangeText, testID, erro }: { rotulo: string; value: string; onChangeText: (v: string) => void; testID?: string; erro?: string }) {
  const t = useTheme(); const [aberto, setAberto] = useState(false); const hoje = hojeISO(); const [vis, setVis] = useState(mesDe(value, hoje));
  const abrir = () => { setVis(mesDe(value, hoje)); setAberto(true); };
  return (
    <View>
      <Campo rotulo={rotulo} value={value} onChangeText={onChangeText} testID={testID} erro={erro} placeholder="AAAA-MM-DD" />
      <Pressable accessibilityRole="button" accessibilityLabel={`Escolher data: ${rotulo}`} testID={testID ? `${testID}-cal` : undefined} onPress={abrir} hitSlop={8}
        style={{ position: 'absolute', right: 0, bottom: 0, width: 50, height: 50, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="calendar-outline" size={24} color={t.muted} />
      </Pressable>
      <Modal transparent animationType="fade" visible={aberto} onRequestClose={() => setAberto(false)}>
        <Pressable onPress={() => setAberto(false)} style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 20 }}>
          <Pressable onPress={() => {}} style={{ backgroundColor: t.card, borderRadius: 16, padding: 16, gap: 10, maxWidth: 380, width: '100%', alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Pressable accessibilityRole="button" accessibilityLabel="Mês anterior" onPress={() => setVis(mudarMes(vis.ano, vis.mes, -1))} hitSlop={10} style={{ padding: 8 }}><Ionicons name="chevron-back" size={24} color={t.fg} /></Pressable>
              <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{MESES[vis.mes - 1]} {vis.ano}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel="Próximo mês" onPress={() => setVis(mudarMes(vis.ano, vis.mes, 1))} hitSlop={10} style={{ padding: 8 }}><Ionicons name="chevron-forward" size={24} color={t.fg} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row' }}>{SEMANA.map((d, i) => <Text key={i} style={{ flex: 1, textAlign: 'center', color: t.muted, fontWeight: '700' }}>{d}</Text>)}</View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
              {celulasDoMes(vis.ano, vis.mes).map((c, i) => (
                <View key={i} style={{ width: `${100 / 7}%`, aspectRatio: 1, padding: 2 }}>
                  {c ? <Pressable accessibilityRole="button" accessibilityLabel={`Dia ${+c.slice(8)}`} onPress={() => { onChangeText(c); setAberto(false); }}
                    style={{ flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', backgroundColor: c === value ? t.primary : 'transparent', borderWidth: c === hoje ? 1.5 : 0, borderColor: t.primary }}>
                    <Text style={{ color: c === value ? t.onPrimary ?? '#fff' : t.fg, fontWeight: '600' }}>{+c.slice(8)}</Text></Pressable> : null}
                </View>))}
            </View>
            <Botao titulo="Hoje" variante="secundario" onPress={() => { onChangeText(hoje); setAberto(false); }} style={{ minHeight: 44 }} />
            <Botao titulo="Fechar" variante="secundario" onPress={() => setAberto(false)} style={{ minHeight: 44 }} />
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
