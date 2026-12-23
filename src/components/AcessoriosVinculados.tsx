import { router } from 'expo-router';
import { BotaoIcone } from './BotaoIcone';
import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useCadastro, useVinculos, useVinculosMut } from '../lib/queries/cadastros';
import { Erro, Texto } from './ui';

// Seção recolhível do cartão de tipo de equipamento: acessórios deste equipamento (independentes dos demais).
export function AcessoriosVinculados({ tipoId, categoriaId }: { tipoId: string; categoriaId: string | null | undefined }) {
  const t = useTheme(); const claro = t.bg === '#FFFFFF'; const ac = useCadastro('acessorios'); const vq = useVinculos(); const m = useVinculosMut();
  const [aberto, setAberto] = useState(false); const [modal, setModal] = useState(false); const [busca, setBusca] = useState(''); const [sel, setSel] = useState<string[]>([]); const [erro, setErro] = useState<string | null>(null);
  const todos = ac.data ?? []; const mine = (vq.data ?? []).filter((v) => v.tipo_id === tipoId).sort((a, b) => a.ordem - b.ordem);
  const linhas = mine.map((v) => ({ v, a: todos.find((x) => x.id === v.acessorio_id) })).filter((x) => x.a) as { v: { acessorio_id: string; ordem: number }; a: { id: string; nome: string; ativo: boolean } }[];
  const ja = new Set(mine.map((v) => v.acessorio_id));
  const disponiveis = todos.filter((x) => x.ativo && x.categoria_id === categoriaId && (!busca.trim() || x.nome.toLowerCase().includes(busca.trim().toLowerCase())));
  const run = async (f: () => Promise<any>) => { setErro(null); try { await f(); } catch (e: any) { setErro(e.message); } };
  const mover = (i: number, d: number) => { const j = i + d; if (j < 0 || j >= linhas.length) return; const n = [...linhas]; [n[i], n[j]] = [n[j], n[i]]; return run(() => m.ordenar.mutateAsync({ tipo_id: tipoId, lista: n.map((x, k) => ({ acessorio_id: x.a.id, ordem: k })) })); };
  const cor = '#EA580C'; const tint = cor + (claro ? '14' : '26');
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 4 }}>
      <Pressable testID={`vinc-toggle-${tipoId}`} accessibilityRole="button" accessibilityLabel="Acessórios vinculados" accessibilityState={{ expanded: aberto }} onPress={() => setAberto(!aberto)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="flash-outline" size={16} color={cor} /></View>
        <Text style={{ color: t.fg, fontWeight: '600', fontSize: 15, flex: 1 }}>Acessórios vinculados</Text>
        <View style={{ backgroundColor: tint, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 }}><Text style={{ color: cor, fontWeight: '800', fontSize: 13 }}>{mine.length}</Text></View>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} />
      </Pressable>
      {aberto ? (<View style={{ gap: 2, paddingBottom: 6 }}>
        {erro ? <Erro mensagem={erro} /> : null}
        {!linhas.length ? <Texto muted>Nenhum acessório vinculado a este equipamento. Na O.S. nenhum acessório será oferecido.</Texto> : linhas.map(({ a }, i) => (
          <View key={a.id} testID={`vinc-${tipoId}-${a.nome}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, opacity: a.ativo ? 1 : 0.55 }}>
            <Text style={{ color: t.fg, fontSize: 16, flex: 1 }}>{a.nome}{a.ativo ? '' : ' (inativo)'}</Text>
            <BotaoIcone tipo="subir" testID={`vinc-subir-${a.nome}`} rotulo={`Subir ${a.nome}`} desabilitado={i === 0} onPress={() => mover(i, -1)} />
            <BotaoIcone tipo="descer" testID={`vinc-descer-${a.nome}`} rotulo={`Descer ${a.nome}`} desabilitado={i === linhas.length - 1} onPress={() => mover(i, 1)} />
            <BotaoIcone tipo="editar" testID={`vinc-editar-${a.nome}`} rotulo={`Editar ${a.nome}`} onPress={() => router.push({ pathname: '/cadastros/acessorios' as any, params: categoriaId ? { cat: categoriaId } : {} })} />
            <BotaoIcone tipo="remover" testID={`vinc-remover-${a.nome}`} rotulo={`Remover vínculo ${a.nome}`} onPress={() => run(() => m.remover.mutateAsync({ tipo_id: tipoId, acessorio_id: a.id }))} />
          </View>))}
        <Pressable testID={`vinc-add-${tipoId}`} accessibilityRole="button" onPress={() => { setSel([]); setBusca(''); setModal(true); }} style={{ minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 }}>
          <Ionicons name="add" size={20} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '600' }}>Adicionar acessórios</Text></Pressable>
      </View>) : null}
      <Modal visible={modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: claro ? '#FFFFFF' : t.card, borderRadius: 18, padding: 16, gap: 10, maxHeight: '85%', maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            <Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>Adicionar acessórios</Text>
            <TextInput testID="vinc-busca" value={busca} onChangeText={setBusca} placeholder="Pesquisar acessório" placeholderTextColor={t.muted} style={{ minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, color: t.fg, fontSize: 16 }} />
            <ScrollView style={{ flexGrow: 0 }}>
              {!disponiveis.length ? <Texto muted>Nenhum acessório ativo encontrado nesta categoria. Cadastre na aba Acessórios.</Texto> : disponiveis.map((x) => { const jaV = ja.has(x.id); const on = jaV || sel.includes(x.id); return (
                <Pressable key={x.id} testID={`vinc-opt-${x.nome}`} disabled={jaV} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: jaV }} onPress={() => setSel((l) => (l.includes(x.id) ? l.filter((i) => i !== x.id) : [...l, x.id]))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, opacity: jaV ? 0.55 : 1 }}>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? '#16A34A' : t.muted} />
                  <Text style={{ color: t.fg, fontSize: 16, flex: 1 }}>{x.nome}</Text>{jaV ? <Text style={{ color: t.muted, fontSize: 12 }}>já vinculado</Text> : null}</Pressable>); })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setModal(false)} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Cancelar</Text></Pressable>
              <Pressable testID="vinc-salvar" onPress={() => run(async () => { await m.adicionar.mutateAsync({ tipo_id: tipoId, ids: sel, ordemInicial: mine.reduce((mx, v) => Math.max(mx, v.ordem + 1), 0) }); setModal(false); })} style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Salvar vínculos{sel.length ? ` (${sel.length})` : ''}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
