import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { diasRestantes, fimGarantia, situacaoGarantia } from '../../src/lib/garantias';
import { Botao, Cabecalho, Cartao, Carregando, Chip, Erro, EstadoVazio, Tela, Texto } from '../../src/components/ui';

const ROT = { vigente: 'Vigente', vencendo: 'Vence em até 30 dias', vencida: 'Vencida' } as const;
export default function Garantias() {
  const L = useLayout();
  const [f, setF] = useState<'todas' | 'vigente' | 'vencendo' | 'vencida'>('todas');
  const q = useQuery({ queryKey: ['garantias'], queryFn: async () => {
    const { data, error } = await supabase.from('ordens_servico').select('id,numero,finalizado_em,garantia_dias,clientes(nome),equipamentos(nome,marca,modelo)').eq('status', 'concluida').gt('garantia_dias', 0).not('finalizado_em', 'is', null).order('finalizado_em', { ascending: false }).limit(300);
    if (error) throw error; return (data ?? []) as any[]; } });
  const lista = (q.data ?? []).map((o) => ({ o, s: situacaoGarantia(o.finalizado_em, o.garantia_dias), r: diasRestantes(o.finalizado_em, o.garantia_dias) })).filter((x) => f === 'todas' || x.s === f);
  return (
    <Tela>
      <Cabecalho titulo="Garantias" />
      <Texto muted>Calculadas a partir das O.S. concluídas com prazo de garantia.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{([['todas', 'Todas'], ['vigente', 'Vigentes'], ['vencendo', 'Vencendo'], ['vencida', 'Vencidas']] as const).map(([id, n]) => <Chip key={id} rotulo={n} ativo={f === id} onPress={() => setF(id)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar as garantias." onTentar={() => q.refetch()} /> : !lista.length ? <EstadoVazio titulo="Nenhuma garantia" texto="Informe o prazo de garantia (dias) ao concluir uma O.S." /> :
        L.desktop ? <Tabela testID="tabela-garantias" linhas={lista.map((x) => ({ ...x, id: x.o.id }))} onAbrir={(x: any) => router.push(`/os/${x.o.id}`)} rotuloAbrir="Abrir O.S." ordemInicial={{ coluna: 'ate' }} colunas={[
          { id: 'os', titulo: 'O.S.', largura: 90, render: (x: any) => `#${x.o.numero}`, valor: (x: any) => x.o.numero },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (x: any) => x.o.clientes?.nome ?? '—', valor: (x: any) => x.o.clientes?.nome },
          { id: 'aparelho', titulo: 'Equipamento', flex: 2, render: (x: any) => [x.o.equipamentos?.nome, x.o.equipamentos?.marca, x.o.equipamentos?.modelo].filter(Boolean).join(' ') || '—' },
          { id: 'prazo', titulo: 'Prazo', largura: 90, render: (x: any) => `${x.o.garantia_dias} dias`, valor: (x: any) => x.o.garantia_dias },
          { id: 'ate', titulo: 'Válida até', flex: 1, render: (x: any) => fimGarantia(x.o.finalizado_em, x.o.garantia_dias).toLocaleDateString('pt-BR'), valor: (x: any) => fimGarantia(x.o.finalizado_em, x.o.garantia_dias).getTime() },
          { id: 'situacao', titulo: 'Situação', flex: 2, render: (x: any) => `${ROT[x.s as keyof typeof ROT]}${x.s !== 'vencida' ? ` · ${x.r} dia(s)` : ''}`, valor: (x: any) => x.r },
        ]} /> :
        lista.map(({ o, s, r }) => (
          <Cartao key={o.id}>
            <Texto style={{ fontWeight: '700' }} testID={`gar-${o.numero}`}>O.S. #{o.numero} · {o.clientes?.nome ?? '—'}</Texto>
            {o.equipamentos?.nome ? <Texto muted>{[o.equipamentos.nome, o.equipamentos.marca, o.equipamentos.modelo].filter(Boolean).join(' ')}</Texto> : null}
            <Texto>{o.garantia_dias} dias · até {fimGarantia(o.finalizado_em, o.garantia_dias).toLocaleDateString('pt-BR')}</Texto>
            <Texto style={{ fontWeight: '800', color: s === 'vencida' ? '#d33' : undefined }}>{ROT[s]}{s !== 'vencida' ? ` · ${r} dia(s)` : ''}</Texto>
            <Botao titulo="Abrir O.S." variante="secundario" onPress={() => router.push(`/os/${o.id}`)} style={{ minHeight: 44 }} />
          </Cartao>))}
    </Tela>
  );
}
