import React, { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { MENU } from '../lib/menuCores';
import { Texto } from './ui';

/** Botões do relógio (flutuante e cartão do Início): Pausar (pede o motivo) ⇄ Retomar, e Finalizar atendimento. */
export function AcoesCronometro({ pausado, prefixo, onPausar, onRetomar, onFinalizar, onMotivando }: { pausado: boolean; prefixo: 'cron' | 'card'; onPausar: (motivo: string) => void | Promise<any>; onRetomar: () => void | Promise<any>; onFinalizar: () => void | Promise<any>; onMotivando?: (v: boolean) => void }) {
  const [motivando, setMotivando] = useState(false); const [motivo, setMotivo] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const abre = (v: boolean) => { setMotivando(v); setErro(null); onMotivando?.(v); };
  const Btn = ({ t, onPress, id, forte, ic, perigo }: { t: string; onPress: () => void; id: string; forte?: boolean; ic?: any; perigo?: boolean }) => (
    <Pressable testID={id} accessibilityRole="button" onPress={onPress} style={{ flex: 1, minHeight: 46, borderRadius: 23, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8, backgroundColor: forte ? MENU.verde : 'transparent', borderWidth: forte ? 0 : 1.5, borderColor: perigo ? '#EF4444' : MENU.linha }}>
      {ic ? <Ionicons name={ic} size={18} color={forte ? MENU.sobreVerde : perigo ? '#EF4444' : MENU.texto} /> : null}
      <Texto style={{ color: forte ? MENU.sobreVerde : perigo ? '#EF4444' : MENU.texto, fontWeight: '800', fontSize: 14, textAlign: 'center' }}>{t}</Texto>
    </Pressable>);
  if (motivando && !pausado) {
    const confirmar = () => { const m = motivo.trim(); if (!m) { setErro('Informe o motivo da pausa.'); return; } setErro(null); void Promise.resolve(onPausar(m)).then(() => { setMotivo(''); abre(false); }); };
    return (
      <View style={{ gap: 8, width: '100%' }}>
        <Texto style={{ color: MENU.texto, fontWeight: '700' }}>Motivo da pausa</Texto>
        <TextInput testID={`${prefixo}-motivo`} value={motivo} onChangeText={(v) => { setMotivo(v); setErro(null); }} placeholder="Ex.: almoço, aguardando peça…" placeholderTextColor={MENU.suave} autoFocus maxLength={200}
          style={{ minHeight: 46, borderRadius: 12, borderWidth: 1.5, borderColor: erro ? '#F87171' : MENU.linha, paddingHorizontal: 12, color: MENU.texto, fontSize: 16 } as any} />
        {erro ? <Texto style={{ color: '#F87171', fontSize: 12 }}>{erro}</Texto> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Btn id={`${prefixo}-pausa-cancelar`} t="Cancelar" onPress={() => abre(false)} />
          <Btn id={`${prefixo}-pausa-confirmar`} t="Confirmar pausa" forte ic="pause" onPress={confirmar} />
        </View>
      </View>);
  }
  return (
    <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
      {pausado ? <Btn id={`${prefixo}-retomar`} t="Retomar O.S." ic="play" forte onPress={() => void onRetomar()} /> : <Btn id={`${prefixo}-pausar`} t="Pausar" ic="pause-circle-outline" onPress={() => abre(true)} />}
      <Btn id={`${prefixo}-encerrar`} t="Finalizar atendimento" perigo ic="stop-outline" onPress={() => void onFinalizar()} />
    </View>);
}
