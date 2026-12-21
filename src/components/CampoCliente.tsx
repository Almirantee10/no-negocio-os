import React, { useState } from 'react';
import { useClientes, type Cliente } from '../lib/queries/clientes';
import { FormCliente } from './FormCliente';
import { Botao, Cartao, Texto } from './ui';
import { Seletor } from './Seletor';

export function CampoCliente({ valor, onChange }: { valor: { id: string; nome: string } | null; onChange: (c: { id: string; nome: string } | null) => void }) {
  const [novo, setNovo] = useState(false);
  const { data, isLoading } = useClientes('');
  if (valor) return <Cartao><Texto muted>Cliente</Texto><Texto style={{ fontWeight: '700' }}>{valor.nome}</Texto><Botao titulo="Trocar cliente" variante="secundario" onPress={() => onChange(null)} style={{ minHeight: 40 }} /></Cartao>;
  if (novo) return <Cartao><Texto style={{ fontWeight: '700' }}>Novo cliente</Texto><FormCliente aoSalvar={(id) => { onChange({ id, nome: 'Cliente novo' }); setNovo(false); }} /><Botao titulo="Cancelar" variante="secundario" onPress={() => setNovo(false)} /></Cartao>;
  return (
    <Seletor rotulo="Cliente" obrigatorio titulo="Selecionar cliente" placeholder="Selecionar cliente" testID="busca-cliente" carregando={isLoading}
      opcoes={(data ?? []).map((c: Cliente) => ({ id: c.id, rotulo: c.nome, sub: c.whatsapp ?? c.telefone ?? undefined }))}
      valor={null} onChange={(id) => { const c = (data ?? []).find((x: Cliente) => x.id === id); if (c) onChange({ id: c.id, nome: c.nome }); }}
      onNovo={() => setNovo(true)} rotuloNovo="Cadastrar novo cliente" />
  );
}
