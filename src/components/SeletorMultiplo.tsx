import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { Folha } from './Apontar';
import { Botao, Campo, Texto } from './ui';

export type OpcaoMulti = { id: string; rotulo: string; sub?: string };

// Seleção múltipla compacta: a tela principal mostra só o que foi escolhido; a lista abre numa janela com busca, contador e confirmação.
export function SeletorMultiplo({ rotulo, titulo, opcoes, valor, onChange, vazio = 'Selecionar serviços', testID, desabilitado }: {
  rotulo: string; titulo?: string; opcoes: OpcaoMulti[]; valor: string[]; onChange: (ids: string[]) => void; vazio?: string; testID?: string; desabilitado?: boolean;
}) {
  const t = useTheme(); const [aberto, setAberto] = useState(false); const [busca, setBusca] = useState(''); const [sel, setSel] = useState<string[]>(valor);
  const escolhidas = useMemo(() => valor.map((id) => opcoes.find((o) => o.id === id)).filter(Boolean) as OpcaoMulti[], [valor, opcoes]);
  const filtradas = useMemo(() => { const q = busca.trim().toLowerCase(); return q ? opcoes.filter((o) => o.rotulo.toLowerCase().includes(q)) : opcoes; }, [busca, opcoes]);
  const abrir = () => { setSel(valor.filter((id) => opcoes.some((o) => o.id === id))); setBusca(''); setAberto(true); };
  const alterna = (id: string) => setSel((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]));
  return (
    <View style={{ gap: 6 }} testID={testID}>
      <Texto muted>{rotulo}</Texto>
      <Pressable onPress={abrir} disabled={desabilitado} accessibilityRole="button" testID={testID ? `${testID}-abrir` : undefined} style={{ minHeight: 48, borderRadius: 12, borderWidth: 1, borderColor: t.border, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', opacity: desabilitado ? 0.5 : 1 }}>
        <Text style={{ color: escolhidas.length ? t.fg : t.muted, fontSize: 16 }}>{escolhidas.length ? `${escolhidas.length} selecionado${escolhidas.length > 1 ? 's' : ''}` : vazio}</Text>
        <Ionicons name="chevron-down" size={20} color={t.muted} />
      </Pressable>
      {escolhidas.length ? <View style={{ gap: 4 }} testID={testID ? `${testID}-lista` : undefined}>
        {escolhidas.map((o) => (
          <View key={o.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
            <Ionicons name="checkmark-circle" size={18} color="#16A34A" />
            <Text style={{ color: t.fg, flex: 1, fontSize: 15 }}>{o.rotulo}</Text>
            {desabilitado ? null : <Pressable onPress={() => onChange(valor.filter((x) => x !== o.id))} accessibilityRole="button" accessibilityLabel={`Remover ${o.rotulo}`} hitSlop={10}><Ionicons name="close" size={20} color={t.muted} /></Pressable>}
          </View>))}
      </View> : null}
      {aberto ? <Folha titulo={titulo ?? rotulo} onFechar={() => setAberto(false)} testID={testID ? `${testID}-folha` : undefined}>
        <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} placeholder="Digite o nome do serviço" />
        <Text style={{ color: t.muted, fontWeight: '600' }} testID={testID ? `${testID}-contador` : undefined}>{sel.length} selecionado{sel.length === 1 ? '' : 's'}</Text>
        {filtradas.length ? filtradas.map((o) => { const on = sel.includes(o.id);
          return (
            <Pressable key={o.id} onPress={() => alterna(o.id)} accessibilityRole="checkbox" accessibilityState={{ checked: on }} testID={testID ? `${testID}-op-${o.rotulo}` : undefined} style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, borderBottomWidth: 1, borderBottomColor: t.border }}>
              <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? '#16A34A' : t.muted} />
              <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: on ? '700' : '400' }}>{o.rotulo}</Text>{o.sub ? <Text style={{ color: t.muted, fontSize: 13 }}>{o.sub}</Text> : null}</View>
            </Pressable>); }) : <Texto muted>Nenhum serviço encontrado.</Texto>}
        <Botao titulo={`Confirmar seleção${sel.length ? ` (${sel.length})` : ''}`} onPress={() => { onChange(sel); setAberto(false); }} testID={testID ? `${testID}-confirmar` : undefined} />
      </Folha> : null}
    </View>);
}
