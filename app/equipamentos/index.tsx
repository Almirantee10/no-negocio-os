import React, { useMemo, useState } from 'react';
import { router } from 'expo-router';
import { useEquipamentos } from '../../src/lib/queries/clientes';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { Cabecalho, Campo, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { BotaoCartao, BotaoMais, CartaoPadrao, casa, useLimite } from '../../src/components/ListaPadrao';

const rotulo = (e: any) => [e.nome, e.marca, e.modelo].filter(Boolean).join(' ');
export default function Equipamentos() {
  const t = useTheme();
  const [busca, setBusca] = useState(''); const L = useLayout();
  const { data, isLoading, error, refetch } = useEquipamentos('');
  const todos = data ?? []; const [ordem, setOrdem] = useState('az');
  const filtrados = useMemo(() => { const l = todos.filter((e: any) => !busca.trim() || casa(busca, [e.nome, e.marca, e.modelo, e.serie, e.clientes?.nome])); return [...l].sort((a: any, b: any) => (ordem === 'cliente' ? String(a.clientes?.nome ?? '').localeCompare(String(b.clientes?.nome ?? ''), 'pt-BR') : String(a.nome).localeCompare(String(b.nome), 'pt-BR'))); }, [todos, busca, ordem]);
  const { limite, mais } = useLimite([busca, ordem]); const pagina = filtrados.slice(0, limite);
  return (
    <Tela>
      <Cabecalho titulo="Equipamentos" />
      <Campo rotulo="Buscar: nome, marca, modelo, série ou cliente" value={busca} onChangeText={setBusca} testID="busca-equipamento" />
      <View style={{ maxWidth: 260 }}><Seletor rotulo="Ordenar" opcoes={[{ id: 'az', rotulo: 'Equipamento (A–Z)' }, { id: 'cliente', rotulo: 'Cliente (A–Z)' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'az')} testID="eq-ordem" /></View>
      <Texto muted>Para cadastrar um equipamento, abra o cliente.</Texto>
      {isLoading ? <EsqueletoCartoesOs /> : error && !data ? <EstadoLista testID="eq-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => refetch()} /> :
        !todos.length ? <EstadoLista testID="eq-vazio" icone="hardware-chip-outline" titulo="Nenhum equipamento cadastrado" texto="Os equipamentos cadastrados nos clientes aparecem aqui." /> :
        !filtrados.length ? <EstadoLista testID="eq-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa." acao="Limpar filtros" onAcao={() => setBusca('')} /> :
        L.desktop ? <Tabela testID="tabela-equipamentos" linhas={filtrados} onAbrir={(e: any) => router.push(`/clientes/${e.cliente_id}`)} rotuloAbrir="Abrir cliente" ordemInicial={{ coluna: 'nome' }} colunas={[
          { id: 'nome', titulo: 'Equipamento', flex: 3, render: (e: any) => e.nome, valor: (e: any) => e.nome },
          { id: 'marca', titulo: 'Marca / modelo', flex: 2, render: (e: any) => [e.marca, e.modelo].filter(Boolean).join(' ') || '—', valor: (e: any) => e.marca },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (e: any) => e.clientes?.nome ?? '—', valor: (e: any) => e.clientes?.nome },
        ]} /> :
        <>
          {pagina.map((e: any) => {
            const abrir = () => router.push(`/clientes/${e.cliente_id}`);
            return (
              <CartaoPadrao key={e.id} testID={`equip-card-${e.id}`} onPress={abrir}
                topoEsq={<View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="hardware-chip-outline" size={18} color={t.muted} /><Texto muted style={{ fontSize: 13 }}>Equipamento</Texto></View>}
                menu={<MenuAcoes itens={[{ rotulo: 'Abrir cliente e histórico', onPress: abrir }, { rotulo: 'Criar O.S. para este equipamento', onPress: () => router.push(`/os/nova?cliente=${e.cliente_id}` as any) }]} />}
                titulo={e.nome}
                campos={[{ rotulo: 'Marca / modelo', valor: [e.marca, e.modelo].filter(Boolean).join(' ') || null }, { rotulo: 'Cliente', valor: e.clientes?.nome }, { rotulo: 'Série / chassi', valor: e.serie }]}
                rodapeEsq={<BotaoCartao principal testID={`equip-abrir-${e.id}`} rotulo="Detalhes" icone="document-text-outline" onPress={abrir} />} />);
          })}
          <BotaoMais total={filtrados.length} limite={limite} onMais={mais} />
        </>}
    </Tela>
  );
}
