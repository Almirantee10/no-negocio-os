import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { Icone } from './Icone';
import { entrarComGoogle, loginSocialDisponivel } from '../lib/oauth';

/** "Continuar com Google". `antes` roda antes de sair para o Google (validar aceite dos termos); retorne false para cancelar. */
export function BotaoGoogle({ antes, onErro, testID = 'entrar-google' }: { antes?: () => boolean; onErro: (m: string) => void; testID?: string }) {
  const t = useTheme(); const [carregando, setCarregando] = useState(false);
  if (!loginSocialDisponivel()) return null;
  const ir = async () => { if (carregando) return; if (antes && !antes()) return; setCarregando(true); const e = await entrarComGoogle(); if (e) { setCarregando(false); onErro(e); } };
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel="Continuar com Google" onPress={ir} disabled={carregando} style={{ minHeight: 60, borderRadius: 14, borderWidth: 2, borderColor: t.claro ? '#1F2937' : '#FFFFFF', backgroundColor: '#FFFFFF', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, marginBottom: 14, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4, opacity: carregando ? 0.6 : 1 }}>
      <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: '#E5E7EB' }}><Text style={{ fontWeight: '900', fontSize: 20, color: '#4285F4' }}>G</Text></View>
      <Text style={{ color: '#1F2937', fontWeight: '800', fontSize: 17 }}>{carregando ? 'Abrindo o Google…' : 'Continuar com Google'}</Text>
    </Pressable>
  );
}
