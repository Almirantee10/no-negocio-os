import React from 'react';
import { ScrollView, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useCadastro, useSemearCadastros } from '../lib/queries/cadastros';
import { Cabecalho, Chip, Texto } from './ui';
import { Seletor } from './Seletor';
import { useSessao } from '../lib/queries/sessao';
import { catsVisiveis, modoAgro } from '../lib/categoriasSeg';

const ABAS_AGRO = ['equipamentos', 'marcas', 'tipos', 'servicos'];
const ABAS = [['categorias', 'Categoria principal'], ['equipamentos', 'Equipamentos'], ['marcas', 'Marcas e modelos'], ['tipos', 'Atendimentos'], ['servicos', 'Serviços'], ['acessorios', 'Acessórios'], ['checklists', 'Checklist']] as const;
// Categoria escolhida fica na URL (?cat=) e acompanha o usuário entre as abas.
export function useCategoriaSel() {
  const { cat } = useLocalSearchParams<{ cat?: string }>(); const q = useCadastro('categorias_equipamento'); const { empresa } = useSessao();
  const ativas = catsVisiveis((q.data ?? []) as any[], empresa as any).filter((c: any) => c.ativo) as typeof q.data & any[]; const sel = ativas.find((c) => c.id === cat) ?? (modoAgro(empresa as any) ? ativas.find((c: any) => c.nome === 'Agrícola') : null) ?? ativas[0] ?? null;
  return { categorias: ativas, catId: sel?.id ?? null, carregando: q.isLoading, setCat: (id: string | null) => router.setParams({ cat: id ?? undefined } as any) };
}
export function CadastrosCabecalho({ aba, semCategoria }: { aba: (typeof ABAS)[number][0]; semCategoria?: boolean }) {
  useSemearCadastros(); const { categorias, catId, setCat } = useCategoriaSel(); const { empresa } = useSessao(); const agro = modoAgro(empresa as any);
  return (
    <View style={{ gap: 10 }}>
      <Cabecalho titulo="Cadastros" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
        {ABAS.filter(([id]) => !agro || ABAS_AGRO.includes(id)).map(([id, nome]) => <Chip key={id} testID={`aba-${id}`} rotulo={nome} ativo={aba === id} onPress={() => aba !== id && router.replace({ pathname: `/cadastros/${id}` as any, params: catId ? { cat: catId } : {} })} />)}
      </ScrollView>
      {semCategoria || agro ? null : categorias.length ? <Seletor rotulo="Categoria" titulo="Categoria de equipamentos" opcoes={categorias.map((c) => ({ id: c.id, rotulo: c.nome }))} valor={catId} onChange={(id) => id && setCat(id)} testID="cad-categoria" /> : <Texto muted>Preparando os cadastros da sua empresa…</Texto>}
    </View>
  );
}
