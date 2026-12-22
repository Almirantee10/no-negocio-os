import React, { useState } from 'react';
import { View } from 'react-native';
import { Botao, Erro, Texto } from './ui';

// Exclusão com confirmação em duas etapas (funciona igual no celular e no navegador).
export function BotaoExcluir({ rotulo, aviso, onExcluir, inicial = false, onCancelar, semBotao = false }: { rotulo: string; aviso: string; onExcluir: () => Promise<void>; inicial?: boolean; onCancelar?: () => void; semBotao?: boolean }) {
  const [confirmando, setConfirmando] = useState(inicial); const [carregando, setCarregando] = useState(false); const [erro, setErro] = useState<string | null>(null);
  async function excluir() {
    setCarregando(true); setErro(null);
    try { await onExcluir(); } catch (e: any) { setErro(e?.message ?? 'Não foi possível excluir.'); setConfirmando(false); } finally { setCarregando(false); }
  }
  if (!confirmando) return semBotao ? (erro ? <Erro mensagem={erro} /> : null) : <><Botao titulo={rotulo} variante="perigo" onPress={() => { setErro(null); setConfirmando(true); }} />{erro ? <Erro mensagem={erro} /> : null}</>;
  return (
    <View style={{ gap: 8 }} testID="confirma-exclusao">
      <Texto style={{ fontWeight: '700' }}>{aviso}</Texto>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => { setConfirmando(false); onCancelar?.(); }} style={{ flex: 1 }} />
        <Botao titulo="Confirmar exclusão" variante="perigo" onPress={excluir} carregando={carregando} style={{ flex: 1 }} />
      </View>
    </View>
  );
}
