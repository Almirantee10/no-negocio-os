import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useCadastro, useCadastroMut, type Tabela } from '../lib/queries/cadastros';
import { filtrarCad, mover, normNome, type CadItem } from '../lib/cadastros';
import { Botao, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Texto } from './ui';

// Lista editável (cartões): pesquisar, filtrar ativos/inativos, criar, editar, reordenar, desativar e excluir (só se nunca usado).
export function CadastroCrud({ tabela, cor, icone, singular, sugestoes, tiposVinculo }: { tabela: Tabela; cor: string; icone: any; singular: string; sugestoes: string[]; tiposVinculo?: CadItem[] }) {
  const t = useTheme(); const q = useCadastro(tabela); const m = useCadastroMut(tabela); const claro = t.bg === '#FFFFFF';
  const [busca, setBusca] = useState(''); const [estado, setEstado] = useState<'todos' | 'ativos' | 'inativos'>('todos');
  const [novo, setNovo] = useState(''); const [novoTipos, setNovoTipos] = useState<string[]>([]); const [edit, setEdit] = useState<string | null>(null); const [nomeEd, setNomeEd] = useState(''); const [tiposEd, setTiposEd] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const todos = q.data ?? []; const lista = filtrarCad(todos, busca, estado);
  const run = async (f: () => Promise<any>, msg?: string) => { setErro(null); setOk(null); try { await f(); if (msg) setOk(msg); } catch (e: any) { setErro(e.message); } };
  const alt = (l: string[], id: string) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id]);
  const nomesTipos = (ids?: string[]) => (ids ?? []).map((i) => tiposVinculo?.find((x) => x.id === i)?.nome).filter(Boolean).join(', ');
  const faltam = sugestoes.filter((s) => !todos.some((x) => x.nome.toLowerCase() === s.toLowerCase()));
  const Vinculo = ({ sel, onChange }: { sel: string[]; onChange: (v: string[]) => void }) => tiposVinculo?.length ? (
    <View style={{ gap: 6 }}><Texto muted>Vincular a tipos de equipamento (vazio = vale para todos):</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{tiposVinculo.filter((x) => x.ativo).map((x) => <Chip key={x.id} rotulo={x.nome} ativo={sel.includes(x.id)} onPress={() => onChange(alt(sel, x.id))} />)}</View></View>) : null;
  return (
    <View style={{ gap: 10 }}>
      <Cartao testID="cad-novo">
        <Campo rotulo={`Novo ${singular}`} value={novo} onChangeText={setNovo} testID="cad-nome" />
        {tabela === 'acessorios' ? <Vinculo sel={novoTipos} onChange={setNovoTipos} /> : null}
        <Botao titulo={`+ Adicionar ${singular}`} testID="cad-add" carregando={m.criar.isPending} onPress={() => run(async () => {
          const nome = normNome(novo); if (nome.length < 2) throw new Error('Informe o nome (mínimo 2 letras).');
          await m.criar.mutateAsync({ nome, ordem: todos.length, ...(tabela === 'acessorios' ? { tipos_ids: novoTipos } : {}) }); setNovo(''); setNovoTipos([]);
        }, 'Cadastro salvo.')} />
      </Cartao>
      {faltam.length ? <Botao titulo={`Adicionar sugestões (${faltam.length})`} variante="secundario" testID="cad-sugestoes" onPress={() => run(() => m.criarVarios.mutateAsync(faltam.map((n, i) => ({ nome: n, ordem: todos.length + i }))), 'Sugestões adicionadas. Edite, desative ou exclua como quiser.')} /> : null}
      <Campo rotulo="Pesquisar" value={busca} onChangeText={setBusca} testID="cad-busca" />
      <View style={{ flexDirection: 'row', gap: 8 }}>{(['todos', 'ativos', 'inativos'] as const).map((e) => <Chip key={e} rotulo={e === 'todos' ? 'Todos' : e === 'ativos' ? 'Ativos' : 'Inativos'} ativo={estado === e} onPress={() => setEstado(e)} testID={`cad-f-${e}`} />)}</View>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => q.refetch()} /> : !lista.length ? <Texto muted>{todos.length ? 'Nenhum resultado.' : 'Nada cadastrado ainda. Adicione o primeiro ou use as sugestões.'}</Texto> : lista.map((x) => (
        <View key={x.id} testID={`cad-item-${x.nome}`} style={{ borderRadius: 14, borderWidth: 1, borderColor: t.border, borderLeftWidth: 5, borderLeftColor: x.ativo ? cor : '#9CA3AF', backgroundColor: claro ? '#FFFFFF' : t.card, padding: 12, gap: 8, opacity: x.ativo ? 1 : 0.75 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: cor + (claro ? '1A' : '33'), alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone} size={20} color={cor} /></View>
            <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{x.nome}</Text>
              {tabela === 'acessorios' ? <Texto muted style={{ fontSize: 12 }}>{nomesTipos(x.tipos_ids) ? `Tipos: ${nomesTipos(x.tipos_ids)}` : 'Vale para todos os tipos'}</Texto> : null}</View>
            <View style={{ backgroundColor: (x.ativo ? '#16A34A' : '#6B7280') + '1F', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 }}><Text style={{ color: x.ativo ? '#16A34A' : '#6B7280', fontWeight: '700', fontSize: 12 }}>{x.ativo ? 'Ativo' : 'Inativo'}</Text></View>
          </View>
          {edit === x.id ? (<View style={{ gap: 8 }}>
            <Campo rotulo="Nome" value={nomeEd} onChangeText={setNomeEd} testID="cad-edit-nome" />
            {tabela === 'acessorios' ? <Vinculo sel={tiposEd} onChange={setTiposEd} /> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" style={{ flex: 1, minHeight: 44 }} onPress={() => setEdit(null)} />
              <Botao titulo="Salvar" style={{ flex: 1, minHeight: 44 }} testID="cad-edit-salvar" onPress={() => run(async () => { const nome = normNome(nomeEd); if (nome.length < 2) throw new Error('Informe o nome (mínimo 2 letras).'); await m.editar.mutateAsync({ id: x.id, nome, ...(tabela === 'acessorios' ? { tipos_ids: tiposEd } : {}) }); setEdit(null); }, 'Alterações salvas.')} /></View>
          </View>) : (<View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
            {([
              ['arrow-up', 'Subir', () => run(() => m.ordenar.mutateAsync(mover(todos, x.id, -1)))], ['arrow-down', 'Descer', () => run(() => m.ordenar.mutateAsync(mover(todos, x.id, 1)))],
              ['create-outline', 'Editar', () => { setEdit(x.id); setNomeEd(x.nome); setTiposEd(x.tipos_ids ?? []); }],
              [x.ativo ? 'eye-off-outline' : 'eye-outline', x.ativo ? 'Desativar' : 'Ativar', () => run(() => m.editar.mutateAsync({ id: x.id, ativo: !x.ativo }))],
              ['trash-outline', 'Excluir', () => run(() => m.excluir.mutateAsync(x.id), 'Cadastro excluído.')],
            ] as [any, string, () => void][]).map(([ic, rot, fn]) => (
              <Pressable key={rot} testID={`cad-${rot.toLowerCase()}-${x.nome}`} accessibilityLabel={`${rot} ${x.nome}`} onPress={fn} style={{ flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, minHeight: 36, borderRadius: 10, borderWidth: 1, borderColor: t.border }}>
                <Ionicons name={ic} size={16} color={rot === 'Excluir' ? '#DC2626' : t.muted} /><Text style={{ color: rot === 'Excluir' ? '#DC2626' : t.fg, fontSize: 13, fontWeight: '600' }}>{rot}</Text></Pressable>))}
          </View>)}
        </View>))}
    </View>
  );
}
