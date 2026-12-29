import React, { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { BotaoIcone, ToggleAtivo, type TipoAcao } from './BotaoIcone';
import { useCadastro, useCadastroMut, type Tabela } from '../lib/queries/cadastros';
import { filtrarCad, mover, normNome, type CadItem } from '../lib/cadastros';
import { AcessoriosVinculados } from './AcessoriosVinculados';
import { VinculosAgro, VinculosEquipamento } from './VinculosEquipamento';
import { useSessao } from '../lib/queries/sessao';
import { modoAgro } from '../lib/categoriasSeg';
import { Campo, Carregando, Chip, Erro, Sucesso, Texto } from './ui';

// Lista padrão dos cadastros (cartões): registros da categoria/escopo, ativar, subir, descer, editar, excluir e adicionar.
// A ordem definida aqui é a ordem usada na abertura da O.S.
export function CadastroCrud({ tabela, cor, icone, singular, escopo, tiposVinculo, filtro, titulo }: { tabela: Tabela; cor: string; icone: any; singular: string; escopo?: { col: 'categoria_id' | 'marca_id'; valor: string | null }; tiposVinculo?: CadItem[]; filtro?: (x: CadItem) => boolean; titulo?: string }) {
  const { empresa } = useSessao(); const agro = modoAgro(empresa as any); const t = useTheme(); const q = useCadastro(tabela); const m = useCadastroMut(tabela); const claro = t.claro;
  const [busca, setBusca] = useState(''); const [estado, setEstado] = useState<'todos' | 'ativos' | 'inativos'>('todos');
  const catsQ = useCadastro('categorias_equipamento'); const [catEd, setCatEd] = useState<string | null>(null); const [novo, setNovo] = useState(''); const [novoTipos, setNovoTipos] = useState<string[]>([]); const [edit, setEdit] = useState<string | null>(null); const [nomeEd, setNomeEd] = useState(''); const [tiposEd, setTiposEd] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const doEscopo = (q.data ?? []).filter((x) => !escopo || (x as any)[escopo.col] === escopo.valor); // ordem e posições valem dentro do escopo
  const lista = filtrarCad(doEscopo.filter((x) => !filtro || filtro(x)), busca, estado);
  const semEscopo = !!escopo && !escopo.valor;
  const emAcao = React.useRef(false);   // trava clique duplo: ignora novos toques enquanto uma ação está em andamento
  const run = async (f: () => Promise<any>, msg?: string) => { if (emAcao.current) return; emAcao.current = true; setErro(null); setOk(null); try { await f(); if (msg) setOk(msg); } catch (e: any) { setErro(e.message); } finally { emAcao.current = false; } };
  const alt = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  const nomesTipos = (ids?: string[]) => (ids ?? []).map((i) => tiposVinculo?.find((x) => x.id === i)?.nome).filter(Boolean).join(', ');
  const Vinculo = ({ sel, onChange }: { sel: string[]; onChange: (v: string[]) => void }) => tiposVinculo?.length ? (
    <View style={{ gap: 6 }}><Texto muted>Vincular a tipos de equipamento da categoria (vazio = vale para todos):</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tiposVinculo.filter((x) => x.ativo).map((x) => <Chip key={x.id} rotulo={x.nome} ativo={sel.includes(x.id)} onPress={() => onChange(alt(sel, x.id))} />)}</View></View>) : null;
  const borda = { borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: claro ? '#FFFFFF' : t.card } as const;
  async function adicionar() { await run(async () => {
    const nome = normNome(novo); if (nome.length < 1 || (tabela !== 'marcas_equipamento' && tabela !== 'modelos_equipamento' && nome.length < 2)) throw new Error('Informe o nome (mínimo 2 letras).');
    if (semEscopo) throw new Error('Selecione antes a categoria (ou marca) acima.');
    const ordem = doEscopo.reduce((mx, x) => Math.max(mx, x.ordem + 1), 0);
    await m.criar.mutateAsync({ nome, ordem, ...(escopo ? { [escopo.col]: escopo.valor } : {}) }); setNovo(''); setNovoTipos([]);
  }, 'Cadastro salvo.'); }
  return (
    <View style={{ gap: 10 }}>
      <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} testID="cad-busca" />
      <View style={{ flexDirection: 'row', gap: 8 }}>{(['todos', 'ativos', 'inativos'] as const).map((e) => <Chip key={e} rotulo={e === 'todos' ? 'Todos' : e === 'ativos' ? 'Ativos' : 'Inativos'} ativo={estado === e} onPress={() => setEstado(e)} testID={`cad-f-${e}`} />)}</View>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 }}>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>{titulo ?? 'Registros cadastrados'}</Text><Texto muted>{lista.length} {lista.length === 1 ? 'item' : 'itens'}</Texto></View>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      {semEscopo ? <Texto muted>Selecione uma opção acima para ver os registros.</Texto> : q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => q.refetch()} /> : !lista.length ? <Texto muted>{doEscopo.length ? 'Nenhum resultado.' : 'Nada cadastrado aqui ainda. Adicione abaixo.'}</Texto> : lista.map((x) => (
        <View key={x.id} testID={`cad-item-${x.nome}`} style={{ ...borda, padding: 12, gap: 8, opacity: x.ativo ? 1 : 0.7 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: cor + (claro ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone} size={22} color={cor} /></View>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '700', fontSize: 17 }}>{x.nome}</Text>
              <Text style={{ color: x.ativo ? '#16A34A' : t.muted, fontSize: 14 }}>{x.ativo ? 'Ativo' : 'Inativo'}</Text></View>
            <ToggleAtivo ativo={x.ativo} testID={`cad-${x.ativo ? 'desativar' : 'ativar'}-${x.nome}`} rotulo={`${x.ativo ? 'Desativar' : 'Ativar'} ${x.nome}`} onPress={() => run(() => m.editar.mutateAsync({ id: x.id, ativo: !x.ativo }))} />
          </View>
          {edit === x.id ? (<View style={{ gap: 8 }}>
            <Campo rotulo="Nome" value={nomeEd} onChangeText={setNomeEd} testID="cad-edit-nome" />
            {tabela === 'tipos_equipamento' ? <View style={{ gap: 6 }}><Texto muted>Categoria:</Texto><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{(catsQ.data ?? []).filter((c) => c.ativo).map((c) => <Chip key={c.id} testID={`cad-cat-${c.nome}`} rotulo={c.nome} ativo={catEd === c.id} onPress={() => setCatEd(c.id)} />)}</View></View> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Pressable onPress={() => setEdit(null)} style={{ flex: 1, minHeight: 44, borderRadius: 12, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Cancelar</Text></Pressable>
              <Pressable testID="cad-edit-salvar" onPress={() => run(async () => { const nome = normNome(nomeEd); if (nome.length < 1) throw new Error('Informe o nome.'); await m.editar.mutateAsync({ id: x.id, nome, ...(tabela === 'tipos_equipamento' && catEd ? { categoria_id: catEd } : {}) }); setEdit(null); }, 'Alterações salvas.')} style={{ flex: 1, minHeight: 44, borderRadius: 12, backgroundColor: t.primary, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Salvar</Text></Pressable></View>
          </View>) : (<View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 4 }}>
            {([
              ['subir', 'Subir', () => run(() => m.ordenar.mutateAsync(mover(doEscopo, x.id, -1)))],
              ['descer', 'Descer', () => run(() => m.ordenar.mutateAsync(mover(doEscopo, x.id, 1)))],
              ['editar', 'Editar', () => { setEdit(x.id); setNomeEd(x.nome); setTiposEd(x.tipos_ids ?? []); setCatEd(x.categoria_id ?? null); }],
              ['excluir', 'Excluir', () => run(() => m.excluir.mutateAsync(x.id), 'Cadastro excluído.')],
            ] as [TipoAcao, string, () => void][]).map(([tp, rot, fn]) => <BotaoIcone key={rot} tipo={tp} testID={`cad-${rot.toLowerCase()}-${x.nome}`} rotulo={`${rot} ${x.nome}`} onPress={fn} />)}
          </View>)}
          {tabela === 'tipos_equipamento' && edit !== x.id ? (agro ? <VinculosAgro tipoId={x.id} tipoNome={x.nome} categoriaId={x.categoria_id} /> : <><VinculosEquipamento tipoId={x.id} tipoNome={x.nome} categoriaId={x.categoria_id} /><AcessoriosVinculados tipoId={x.id} categoriaId={x.categoria_id} /></>) : null}
        </View>))}
      {!semEscopo ? (<View style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <TextInput testID="cad-nome" accessibilityLabel={`Nome do novo ${singular}`} value={novo} onChangeText={setNovo} onSubmitEditing={adicionar} placeholder={`Nome do novo ${singular}`} placeholderTextColor={t.muted} style={{ flex: 1, minHeight: 48, borderRadius: 999, borderWidth: 1, borderColor: t.border, paddingHorizontal: 16, color: t.fg, fontSize: 16 }} />
          <Pressable testID="cad-add" accessibilityRole="button" onPress={adicionar} style={{ minHeight: 48, paddingHorizontal: 16, borderRadius: 999, backgroundColor: t.primary, flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name="add" size={20} color={t.onPrimary} /><Text style={{ color: t.onPrimary, fontWeight: '700' }}>Adicionar</Text></Pressable>
        </View></View>) : null}
    </View>
  );
}
