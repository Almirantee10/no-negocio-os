import React, { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useDadosPagamento } from '../lib/queries/negocio';
import { Seletor } from './Seletor';
import { Erro } from './ui';

// Escolhe qual conta de "Dados para pagamento" aparece neste documento (em branco = conta padrão).
export function ContaDoDocumento({ tabela, id, atual }: { tabela: 'ordens_servico' | 'orcamentos'; id: string; atual: string | null }) {
  const contas = useDadosPagamento(); const qc = useQueryClient(); const [erro, setErro] = useState<string | null>(null); const [valor, setValor] = useState<string | null>(atual);
  const lista = (contas.data ?? []).filter((c) => c.ativa);
  if (lista.length < 2) return null; // com uma só conta não há o que escolher
  async function mudar(v: string | null) {
    setErro(null); const ant = valor; setValor(v);
    const { error } = await supabase.from(tabela).update({ dados_pagamento_id: v }).eq('id', id);
    if (error) { setValor(ant); setErro('Não foi possível trocar a conta deste documento.'); } else void qc.invalidateQueries({ queryKey: [tabela === 'orcamentos' ? 'orcamento' : 'os'] });
  }
  return <>
    <Seletor rotulo="Conta para pagamento neste documento" opcoes={lista.map((c) => ({ id: c.id, rotulo: c.apelido + (c.padrao ? ' (padrão)' : ''), sub: c.pix_chave ?? c.banco ?? undefined }))} valor={valor} onChange={mudar} placeholder="Conta padrão" testID="sel-conta-doc" />
    {erro ? <Erro mensagem={erro} /> : null}
  </>;
}
