import React, { useState } from 'react';
import { router } from 'expo-router';
import { useEquipamentos } from '../../src/lib/queries/clientes';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Cabecalho, Campo, Cartao, Carregando, EstadoVazio, Erro, Tela, Texto } from '../../src/components/ui';

const rotulo = (e: any) => [e.nome, e.marca, e.modelo].filter(Boolean).join(' ');
export default function Equipamentos() {
  const [busca, setBusca] = useState(''); const L = useLayout();
  const { data, isLoading, error, refetch } = useEquipamentos(busca);
  return (
    <Tela>
      <Cabecalho titulo="Equipamentos" />
      <Campo rotulo="Buscar por nome, marca ou modelo" value={busca} onChangeText={setBusca} testID="busca-equipamento" />
      <Texto muted>Para cadastrar um equipamento, abra o cliente.</Texto>
      {isLoading ? <Carregando /> : error ? <Erro mensagem="Não foi possível carregar os equipamentos." onTentar={() => refetch()} /> :
        !data?.length ? <EstadoVazio titulo="Nenhum equipamento" texto={busca ? 'Nada encontrado para esta busca.' : 'Os equipamentos cadastrados nos clientes aparecem aqui.'} /> :
        L.desktop ? <Tabela testID="tabela-equipamentos" linhas={data} onAbrir={(e: any) => router.push(`/clientes/${e.cliente_id}`)} rotuloAbrir="Abrir cliente" ordemInicial={{ coluna: 'nome' }} colunas={[
          { id: 'nome', titulo: 'Equipamento', flex: 3, render: (e: any) => e.nome, valor: (e: any) => e.nome },
          { id: 'marca', titulo: 'Marca / modelo', flex: 2, render: (e: any) => [e.marca, e.modelo].filter(Boolean).join(' ') || '—', valor: (e: any) => e.marca },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (e: any) => e.clientes?.nome ?? '—', valor: (e: any) => e.clientes?.nome },
        ]} /> :
        data.map((e: any) => (
          <Cartao key={e.id} onPress={() => router.push(`/clientes/${e.cliente_id}`)}>
            <Texto style={{ fontWeight: '700' }}>{rotulo(e)}</Texto>
            <Texto muted>Cliente: {e.clientes?.nome ?? '—'}</Texto>
          </Cartao>))}
    </Tela>
  );
}
