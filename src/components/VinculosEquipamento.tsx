import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { useCadastro } from '../lib/queries/cadastros';
import { BotaoIcone } from './BotaoIcone';
import { useAlterarVinculo, useMoverVinculo, useVincTab, type LinhaVinc, type TabVinc } from '../lib/queries/vinculos';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { Erro, Texto } from './ui';

type Item = { id: string; nome: string; ativo: boolean; sub?: string };
// Seção recolhível (mesmo padrão dos acessórios vinculados): contagem, lista, remover vínculo e adicionar em lote.
function Secao({ id, titulo, icone, cor, itens, disponiveis, vazio, onAdd, onRemove, onMover, onEditar, extra, leitura }: { leitura?: boolean; id: string; titulo: string; icone: any; cor: string; itens: Item[]; disponiveis: Item[]; vazio: string; onAdd: (ids: string[]) => Promise<void>; onRemove: (id: string) => Promise<void>; onMover?: (id: string, dir: -1 | 1) => Promise<void>; onEditar?: (id: string) => void; extra?: React.ReactNode }) {
  const t = useTheme(); const claro = t.claro; const tint = cor + (claro ? '14' : '26');
  const [aberto, setAberto] = useState(false); const [modal, setModal] = useState(false); const [busca, setBusca] = useState(''); const [sel, setSel] = useState<string[]>([]); const [erro, setErro] = useState<string | null>(null);
  const run = async (f: () => Promise<void>) => { setErro(null); try { await f(); } catch (e: any) { setErro(e.message); } };
  const ja = new Set(itens.map((x) => x.id)); const lista = disponiveis.filter((x) => x.ativo && (!busca.trim() || x.nome.toLowerCase().includes(busca.trim().toLowerCase())));
  return (
    <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 4 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable testID={`vs-toggle-${id}`} accessibilityRole="button" accessibilityLabel={titulo} accessibilityState={{ expanded: aberto }} onPress={() => setAberto(!aberto)} style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 }}>
        <View style={{ width: 28, height: 28, borderRadius: 8, backgroundColor: tint, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone} size={16} color={cor} /></View>
        <Text style={{ color: t.fg, fontWeight: '600', fontSize: 15, flex: 1 }}>{titulo}</Text>
        <View style={{ backgroundColor: tint, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 2 }}><Text style={{ color: cor, fontWeight: '800', fontSize: 13 }}>{itens.length}</Text></View>
        <Ionicons name={aberto ? 'chevron-up' : 'chevron-down'} size={18} color={t.muted} />
      </Pressable>
        {leitura ? null : <BotaoIcone tipo="adicionar" testID={`vs-add-topo-${id}`} rotulo={`Adicionar em ${titulo}`} onPress={() => { setSel([]); setBusca(''); setModal(true); }} />}
      </View>
      {aberto ? (<View style={{ gap: 2, paddingBottom: 6 }}>
        {erro ? <Erro mensagem={erro} /> : null}
        {!itens.length ? <Texto muted>{vazio}</Texto> : itens.map((x, pos) => (
          <View key={x.id} testID={`vs-${id}-${x.nome}`} style={{ flexDirection: 'row', alignItems: 'center', minHeight: 44, opacity: x.ativo ? 1 : 0.55 }}>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 16 }}>{x.nome}{x.ativo ? '' : ' (inativo)'}</Text>{x.sub ? <Text style={{ color: t.muted, fontSize: 13 }}>{x.sub}</Text> : null}</View>
            {!leitura && onMover && itens.length > 1 ? (<>
              <BotaoIcone tipo="subir" testID={`vs-sobe-${id}-${x.nome}`} rotulo={`Subir ${x.nome}`} desabilitado={pos === 0} onPress={() => run(() => onMover(x.id, -1))} />
              <BotaoIcone tipo="descer" testID={`vs-desce-${id}-${x.nome}`} rotulo={`Descer ${x.nome}`} desabilitado={pos === itens.length - 1} onPress={() => run(() => onMover(x.id, 1))} />
            </>) : null}
            {leitura && !onEditar ? null : <BotaoIcone tipo="editar" testID={`vs-editar-${id}-${x.nome}`} rotulo={`Editar ${x.nome}`} onPress={() => onEditar?.(x.id)} />}
            {leitura || id.startsWith('modelos') || id.startsWith('chk') ? null : <BotaoIcone tipo="remover" testID={`vs-remover-${id}-${x.nome}`} rotulo={`Remover vínculo ${x.nome}`} onPress={() => run(() => onRemove(x.id))} />}
          </View>))}
        {extra}
        {leitura ? null : <Pressable testID={`vs-add-${id}`} accessibilityRole="button" onPress={() => { setSel([]); setBusca(''); setModal(true); }} style={{ minHeight: 44, borderRadius: 999, borderWidth: 1, borderColor: t.border, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginTop: 4 }}>
          <Ionicons name="add" size={20} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '600' }}>Adicionar</Text></Pressable>}
      </View>) : null}
      <Modal visible={modal} transparent animationType="fade" onRequestClose={() => setModal(false)}>
        <View style={{ flex: 1, backgroundColor: '#0008', justifyContent: 'center', padding: 16 }}>
          <View style={{ backgroundColor: claro ? '#FFFFFF' : t.card, borderRadius: 18, padding: 16, gap: 10, maxHeight: '85%', maxWidth: 520, width: '100%', alignSelf: 'center' }}>
            <Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>{titulo}</Text>
            <TextInput testID="vs-busca" value={busca} onChangeText={setBusca} placeholder="Pesquisar" placeholderTextColor={t.muted} style={{ minHeight: 46, borderRadius: 999, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, color: t.fg, fontSize: 16 }} />
            <ScrollView style={{ flexGrow: 0 }}>
              {!lista.length ? <Texto muted>Nenhum registro ativo desta categoria. Cadastre-o na área correspondente.</Texto> : lista.map((x) => { const jaV = ja.has(x.id); const on = jaV || sel.includes(x.id); return (
                <Pressable key={x.id} testID={`vs-opt-${x.nome}`} disabled={jaV} accessibilityRole="checkbox" accessibilityState={{ checked: on, disabled: jaV }} onPress={() => setSel((l) => (l.includes(x.id) ? l.filter((i) => i !== x.id) : [...l, x.id]))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46, opacity: jaV ? 0.55 : 1 }}>
                  <Ionicons name={on ? 'checkbox' : 'square-outline'} size={24} color={on ? '#16A34A' : t.muted} />
                  <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 16 }}>{x.nome}</Text>{x.sub ? <Text style={{ color: t.muted, fontSize: 12 }}>{x.sub}</Text> : null}</View>{jaV ? <Text style={{ color: t.muted, fontSize: 12 }}>já vinculado</Text> : null}</Pressable>); })}
            </ScrollView>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setModal(false)} style={{ flex: 1, minHeight: 46, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Cancelar</Text></Pressable>
              <Pressable testID="vs-salvar" onPress={() => run(async () => { if (sel.length) await onAdd(sel); setModal(false); })} style={{ flex: 1, minHeight: 46, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Vincular{sel.length ? ` (${sel.length})` : ''}</Text></Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const ETAPAS: [string, string][] = [['entrada', 'Recebimento'], ['diagnostico', 'Diagnóstico'], ['reparo', 'Reparo'], ['qualidade', 'Testes e qualidade'], ['entrega', 'Entrega']];
// Todos os relacionamentos de um tipo de equipamento (marcas, modelos, atendimentos, serviços e checklists); acessórios ficam no componente próprio.
export function VinculosEquipamento({ tipoId, tipoNome, categoriaId }: { tipoId: string; tipoNome: string; categoriaId: string | null | undefined }) {
  const { empresa } = useSessao(); const marcas = useVincTab('marcas_equipamento'); const atend = useVincTab('tipos_atendimento'); const serv = useVincTab('servicos_catalogo'); const modelos = useCadastro('modelos_equipamento');
  const vM = useMoverVinculo('marcas_equipamento'); const vA = useMoverVinculo('tipos_atendimento'); const vS = useMoverVinculo('servicos_catalogo'); const mM = useAlterarVinculo('marcas_equipamento'); const mA = useAlterarVinculo('tipos_atendimento'); const mS = useAlterarVinculo('servicos_catalogo');
  const chk = useQuery({ queryKey: ['checklist-modelos-tipo', empresa?.id, tipoNome], enabled: !!empresa, queryFn: async () => { const { data, error } = await supabase.from('checklist_modelos').select('finalidade,itens').eq('tipo_equipamento', tipoNome); if (error) throw error; return (data ?? []) as { finalidade: string; itens: unknown[] }[]; } });
  const dosMarcas = (marcas.data ?? []).filter((m) => m.categoria_id === categoriaId); const marcasV = dosMarcas.filter((m) => m.tipos_ids?.includes(tipoId));
  const dosAt = (atend.data ?? []).filter((a) => a.categorias_ids?.includes(categoriaId ?? '')); const atV = dosAt.filter((a) => a.tipos_equipamento_ids?.includes(tipoId));
  const dosSv = (serv.data ?? []).filter((s) => s.categorias_ids?.includes(categoriaId ?? '')); const svV = dosSv.filter((s) => s.tipos_equipamento_ids?.includes(tipoId));
  const nomeAt = (ids?: string[]) => (ids ?? []).map((i) => (atend.data ?? []).find((a) => a.id === i)?.nome).filter(Boolean).join(', ');
  const modelosV = (modelos.data ?? []).filter((mo: any) => marcasV.some((m) => m.id === mo.marca_id));
  const it = (l: LinhaVinc[], sub?: (x: LinhaVinc) => string | undefined): Item[] => l.map((x) => ({ id: x.id, nome: x.nome, ativo: x.ativo, sub: sub?.(x) }));
  const porId = (l: LinhaVinc[], ids: string[]) => l.filter((x) => ids.includes(x.id));
  const cfgChk = new Set((chk.data ?? []).filter((c) => Array.isArray(c.itens) && c.itens.length).map((c) => c.finalidade));
  return (
    <View testID={`vinculos-${tipoNome}`}>
      <Secao id={`marcas-${tipoId}`} onEditar={() => router.push({ pathname: '/cadastros/marcas' as any, params: categoriaId ? { cat: categoriaId } : {} })} titulo="Marcas vinculadas" icone="pricetag-outline" cor="#7C3AED" itens={it(marcasV)} disponiveis={it(dosMarcas)} vazio="Nenhuma marca vinculada a este equipamento. Na O.S. nenhuma marca será oferecida."
        onAdd={(ids) => mM.mutateAsync({ tipoId, linhas: porId(dosMarcas, ids), add: true })} onRemove={(id) => mM.mutateAsync({ tipoId, linhas: porId(dosMarcas, [id]), add: false })} onMover={(id, dir) => vM.mutateAsync({ lista: marcasV, id, dir })} />
      <Secao id={`modelos-${tipoId}`} onEditar={() => router.push({ pathname: '/cadastros/marcas' as any, params: categoriaId ? { cat: categoriaId } : {} })} titulo="Modelos vinculados (pelas marcas)" icone="phone-portrait-outline" cor="#0284C7" itens={modelosV.map((m: any) => ({ id: m.id, nome: m.nome, ativo: m.ativo, sub: marcasV.find((x) => x.id === m.marca_id)?.nome }))} disponiveis={[]} vazio="Sem modelos: cadastre modelos nas marcas vinculadas (aba Marcas e modelos)."
        onAdd={async () => { router.push({ pathname: '/cadastros/marcas' as any, params: categoriaId ? { cat: categoriaId } : {} }); }} onRemove={async () => { router.push({ pathname: '/cadastros/marcas' as any, params: categoriaId ? { cat: categoriaId } : {} }); }} />
      <Secao id={`atend-${tipoId}`} onEditar={() => router.push({ pathname: '/cadastros/tipos' as any, params: categoriaId ? { cat: categoriaId } : {} })} titulo="Tipos de atendimento vinculados" icone="construct-outline" cor="#D97706" itens={it(atV)} disponiveis={it(dosAt)} vazio="Nenhum tipo de atendimento vinculado a este equipamento."
        onAdd={(ids) => mA.mutateAsync({ tipoId, linhas: porId(dosAt, ids), add: true })} onRemove={(id) => mA.mutateAsync({ tipoId, linhas: porId(dosAt, [id]), add: false })} onMover={(id, dir) => vA.mutateAsync({ lista: atV, id, dir })} />
      <Secao id={`serv-${tipoId}`} onEditar={() => router.push({ pathname: '/cadastros/servicos' as any, params: categoriaId ? { cat: categoriaId } : {} })} titulo="Serviços específicos vinculados" icone="clipboard-outline" cor="#9333EA" itens={it(svV, (s) => { const n = nomeAt((s.tipos_ids ?? []).filter((i) => atV.some((a) => a.id === i))); return n ? `Atendimento: ${n}` : 'Sem tipo de atendimento (não aparecerá na O.S.)'; })} disponiveis={it(dosSv, (s) => nomeAt(s.tipos_ids))} vazio="Nenhum serviço vinculado a este equipamento."
        onAdd={(ids) => mS.mutateAsync({ tipoId, linhas: porId(dosSv, ids), add: true })} onRemove={(id) => mS.mutateAsync({ tipoId, linhas: porId(dosSv, [id]), add: false })} onMover={(id, dir) => vS.mutateAsync({ lista: svV, id, dir })} />
      <Secao id={`chk-${tipoId}`} onEditar={() => router.push({ pathname: '/cadastros/checklists' as any, params: categoriaId ? { cat: categoriaId } : {} })} titulo="Checklists vinculados" icone="checkbox-outline" cor="#2563EB" itens={ETAPAS.filter(([k]) => cfgChk.has(k)).map(([k, n]) => ({ id: k, nome: n, ativo: true, sub: 'Modelo configurado' }))} disponiveis={[]} vazio="Nenhum checklist configurado para este equipamento. Crie na aba Checklist."
        onAdd={async () => { router.push({ pathname: '/cadastros/checklists' as any, params: categoriaId ? { cat: categoriaId } : {} }); }} onRemove={async () => { router.push({ pathname: '/cadastros/checklists' as any, params: categoriaId ? { cat: categoriaId } : {} }); }} />
    </View>
  );
}

// Mesma apresentação do atendimento urbano, para o agro. Só leitura: mostra o que já vale hoje (nada é vinculado nem alterado aqui);
// cada item tem o botão Editar que abre a aba correspondente. Atendimentos e serviços sem vínculo com equipamento valem para todos.
export function VinculosAgro({ tipoId, tipoNome, categoriaId }: { tipoId: string; tipoNome: string; categoriaId: string | null | undefined }) {
  const marcas = useCadastro('marcas_equipamento'); const modelos = useCadastro('modelos_equipamento'); const atend = useVincTab('tipos_atendimento'); const serv = useVincTab('servicos_catalogo');
  const ir = (rota: string) => () => router.push({ pathname: rota as any, params: categoriaId ? { cat: categoriaId } : {} });
  const doAgro = (l: LinhaVinc[]) => l.filter((x) => (x.segmentos ?? []).includes('agro') && (!(x.tipos_equipamento_ids ?? []).length || (x.tipos_equipamento_ids ?? []).includes(tipoId)));
  const marcasV = (marcas.data ?? []).filter((m: any) => m.categoria_id === categoriaId && (!(m.tipos_ids ?? []).length || (m.tipos_ids ?? []).includes(tipoId)));
  const modelosV = (modelos.data ?? []).filter((mo: any) => marcasV.some((m: any) => m.id === mo.marca_id));
  const atV = doAgro(atend.data ?? []); const svV = doAgro(serv.data ?? []); const nada = async () => {};
  const it = (l: { id: string; nome: string; ativo: boolean }[], sub?: (x: any) => string | undefined): Item[] => l.map((x) => ({ id: x.id, nome: x.nome, ativo: x.ativo, sub: sub?.(x) }));
  const nMod = (id: string) => (modelos.data ?? []).filter((mo: any) => mo.marca_id === id).length;
  return (
    <View testID={`vinculos-${tipoNome}`}>
      <Secao leitura id={`marcas-${tipoId}`} onEditar={ir('/cadastros/marcas')} titulo="Marcas" icone="pricetag-outline" cor="#7C3AED" itens={it(marcasV as any, (m) => { const n = nMod(m.id); return n ? `${n} modelo${n > 1 ? 's' : ''}` : undefined; })} disponiveis={[]} vazio="Nenhuma marca cadastrada." onAdd={nada} onRemove={nada} />
      <Secao leitura id={`modelos-${tipoId}`} onEditar={ir('/cadastros/marcas')} titulo="Modelos cadastrados (pelas marcas)" icone="phone-portrait-outline" cor="#0284C7" itens={it(modelosV as any, (mo) => (marcasV as any[]).find((m) => m.id === mo.marca_id)?.nome)} disponiveis={[]} vazio="Nenhum modelo cadastrado." onAdd={nada} onRemove={nada} />
      <Secao leitura id={`atend-${tipoId}`} onEditar={ir('/cadastros/tipos')} titulo="Tipos de atendimento" icone="construct-outline" cor="#D97706" itens={it(atV)} disponiveis={[]} vazio="Nenhum tipo de atendimento agrícola cadastrado." onAdd={nada} onRemove={nada} />
      <Secao leitura id={`serv-${tipoId}`} onEditar={ir('/cadastros/servicos')} titulo="Serviços específicos" icone="clipboard-outline" cor="#9333EA" itens={it(svV)} disponiveis={[]} vazio="Nenhum serviço específico agrícola cadastrado." onAdd={nada} onRemove={nada} />
    </View>
  );
}
