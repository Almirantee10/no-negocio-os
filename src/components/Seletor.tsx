import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../lib/useTheme';
import { Texto } from './ui';

export type Opcao = { id: string; rotulo: string; sub?: string };

type Base = { rotulo: string; titulo?: string; opcoes: Opcao[]; obrigatorio?: boolean; placeholder?: string; erro?: string; testID?: string; onNovo?: () => void; rotuloNovo?: string; carregando?: boolean; travado?: boolean; dica?: string };
type Props = Base & ({ multiplo?: false; valor: string | null; onChange: (id: string | null) => void } | { multiplo: true; valor: string[]; onChange: (ids: string[]) => void });

// Campo compacto que abre um painel deslizante (bottom sheet) com busca, itens, marca de selecionado e "novo".
export function Seletor(p: Props) {
  const t = useTheme(); const ins = useSafeAreaInsets(); const { height, width } = useWindowDimensions(); const desk = width >= 1024;
  const [aberto, setAberto] = useState(false); const [busca, setBusca] = useState('');
  const [rasc, setRasc] = useState<string[]>([]);
  const sel = p.multiplo ? p.valor : p.valor ? [p.valor] : [];
  const nomes = p.opcoes.filter((o) => sel.includes(o.id)).map((o) => o.rotulo);
  const lista = useMemo(() => { const q = busca.trim().toLowerCase(); return q ? p.opcoes.filter((o) => (o.rotulo + ' ' + (o.sub ?? '')).toLowerCase().includes(q)) : p.opcoes; }, [busca, p.opcoes]);
  const abrir = () => { setBusca(''); setRasc(p.multiplo ? [...p.valor] : []); setAberto(true); };
  const fechar = () => setAberto(false);
  const escolher = (id: string) => {
    if (p.multiplo) setRasc((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
    else { p.onChange(id === p.valor ? null : id); fechar(); }
  };
  const marcados = p.multiplo ? rasc : sel;
  return (
    <View style={{ gap: 6 }}>
      <Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>{p.rotulo}{p.obrigatorio ? ' *' : ''}</Text>
      <Pressable testID={p.testID} accessibilityRole="button" accessibilityLabel={p.rotulo} onPress={p.travado ? undefined : abrir} disabled={p.travado}
        style={{ minHeight: 46, borderRadius: 8, borderWidth: 1, borderColor: p.erro ? t.danger : t.bordaCampo, backgroundColor: t.card, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ flex: 1, color: nomes.length ? t.fg : t.muted, fontSize: 16 }} numberOfLines={1}>{nomes.length ? nomes.join(', ') : (p.placeholder ?? 'Selecionar')}</Text>
        <Ionicons name={p.travado ? 'lock-closed' : 'chevron-down'} size={p.travado ? 18 : 20} color={t.muted} />
      </Pressable>
      {p.dica ? <Text style={{ color: t.muted, fontSize: 12 }}>{p.dica}</Text> : null}
      {p.erro ? <Text style={{ color: t.danger, fontSize: 13 }}>{p.erro}</Text> : null}
      <Modal visible={aberto} transparent animationType={desk ? 'fade' : 'slide'} onRequestClose={fechar} supportedOrientations={['portrait', 'landscape']}>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: desk ? 'center' : 'flex-end', alignItems: desk ? 'center' : undefined }}>
          {desk ? <Pressable style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as any} onPress={fechar} accessibilityLabel="Fechar" /> : <Pressable style={{ flex: 1 }} onPress={fechar} accessibilityLabel="Fechar" />}
          <View testID="seletor-painel" style={{ backgroundColor: t.card, borderTopLeftRadius: 20, borderTopRightRadius: 20, ...(desk ? { borderBottomLeftRadius: 20, borderBottomRightRadius: 20, borderWidth: 1, borderColor: t.border } : {}), maxHeight: height * 0.8, paddingBottom: ins.bottom + 12, width: '100%', maxWidth: desk ? 520 : 720, alignSelf: 'center' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', padding: 16, paddingBottom: 8 }}>
              <Text style={{ flex: 1, color: t.fg, fontSize: 18, fontWeight: '700' }}>{p.titulo ?? p.rotulo}</Text>
              <Pressable onPress={fechar} accessibilityRole="button" accessibilityLabel="Fechar painel" hitSlop={10}><Ionicons name="close" size={26} color={t.fg} /></Pressable>
            </View>
            <View style={{ paddingHorizontal: 16, paddingBottom: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, borderRadius: 10, borderWidth: 1, borderColor: t.bordaCampo, backgroundColor: t.campo, paddingHorizontal: 12 }}>
                <Ionicons name="search" size={18} color={t.muted} />
                <TextInput value={busca} onChangeText={setBusca} placeholder="Pesquisar" placeholderTextColor={t.muted} accessibilityLabel="Pesquisar" autoCapitalize="none" style={{ flex: 1, minHeight: 44, color: t.fg, fontSize: 16 }} />
              </View>
            </View>
            <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0 }}>
              {p.carregando ? <Texto muted>Carregando…</Texto> : null}
              {lista.map((o) => { const on = marcados.includes(o.id); return (
                <Pressable key={o.id} accessibilityRole="button" accessibilityLabel={o.rotulo} onPress={() => escolher(o.id)} style={{ paddingHorizontal: 16, paddingVertical: 12, flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, borderTopColor: t.border, backgroundColor: on ? (t.claro ? '#F0F6F2' : '#20372A') : 'transparent' }}>
                  <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 16, fontWeight: on ? '600' : '400' }}>{o.rotulo}</Text>{o.sub ? <Text style={{ color: t.muted, fontSize: 13 }}>{o.sub}</Text> : null}</View>
                  {on ? <Ionicons name="checkmark-circle" size={24} color={t.claro ? '#166534' : t.primary} /> : <Ionicons name="ellipse-outline" size={24} color={t.border} />}
                </Pressable>); })}
              {!lista.length && !p.carregando ? <View style={{ padding: 16 }}><Texto muted>Nenhum item encontrado.</Texto></View> : null}
            </ScrollView>
            <View style={{ paddingHorizontal: 16, paddingTop: p.onNovo || p.multiplo ? 10 : 0, gap: 8, borderTopWidth: p.onNovo || p.multiplo ? 1 : 0, borderTopColor: t.border }}>
              {p.onNovo ? <Pressable accessibilityRole="button" onPress={() => { fechar(); p.onNovo!(); }} style={{ minHeight: 46, borderRadius: 10, borderWidth: 1, borderColor: t.claro ? '#166534' : t.primary, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 }}>
                <Ionicons name="add" size={20} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700' }}>{p.rotuloNovo ?? 'Cadastrar novo'}</Text></Pressable> : null}
              {p.multiplo ? <Pressable accessibilityRole="button" onPress={() => { p.onChange(rasc); fechar(); }} style={{ minHeight: 46, borderRadius: 10, backgroundColor: t.claro ? t.premium : t.primary, alignItems: 'center', justifyContent: 'center' }}>
                <Text style={{ color: t.claro ? '#FFFFFF' : t.onPrimary, fontWeight: '600', fontSize: 15 }}>Confirmar{rasc.length ? ` (${rasc.length})` : ''}</Text></Pressable> : null}
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
