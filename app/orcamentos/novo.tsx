import React from 'react';
import { useLocalSearchParams } from 'expo-router';
import { useCliente } from '../../src/lib/queries/clientes';
import { Cabecalho, Carregando, Tela } from '../../src/components/ui';
import { FormOrcamento } from '../../src/components/FormOrcamento';
export default function NovoOrcamento() {
  const { cliente } = useLocalSearchParams<{ cliente?: string }>();
  const { data, isLoading } = useCliente(cliente);
  if (cliente && isLoading) return <Tela><Cabecalho titulo="Novo orçamento" /><Carregando /></Tela>;
  return <Tela colunas><Cabecalho titulo="Novo orçamento" /><FormOrcamento clienteInicial={data ? { id: data.cliente.id, nome: data.cliente.nome } : null} /></Tela>;
}
