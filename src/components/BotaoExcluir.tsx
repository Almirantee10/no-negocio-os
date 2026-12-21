import React, { useState } from 'react';
import { View } from 'react-native';
import { Botao, Erro, Texto } from './ui';

// Exclusão com confirmação em duas etapas (funciona igual no celular e no navegador).
export function BotaoExcluir({ rotulo, aviso, onExcluir }: { rotulo: string; aviso: string; onExcluir: () => Promise<void> }) {
  const [confirmando, setConfirmando] = useState(false); const [carregando, setCarregando] = useState(false); const [erro, setErro] = useState<string | null>(null);
  async function excluir() {
    setCarregando(true); setErro(null);
    try { await onExcluir(); } catch (e: any) { setErro(e?.message ?? 'Não foi possível excluir.'); setConfirmando(false); } finally { setCarregando(false); }
  }
  if (!confirmando) return <><Botao titulo={rotulo} variante="perigo" onPress={() => { setErro(null); setConfirmando(true); }} />{erro ? <Erro mensagem={erro} /> : null}</>;
  return (
    <View style={{ gap: 8 }} testID="confirma-exclusao">
      <Texto style={{ fontWeight: '700' }}>{aviso}</Texto>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => setConfirmando(false)} style={{ flex: 1 }} />
        <Botao titulo="Confirmar exclusão" variante="perigo" onPress={excluir} carregando={carregando} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
