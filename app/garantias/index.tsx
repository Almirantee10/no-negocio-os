import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { diasRestantes, fimGarantia, situacaoGarantia } from '../../src/lib/garantias';
import { Cabecalho, Campo, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { AbasContador, BotaoCartao, BotaoMais, CartaoPadrao, Pilula, casa, useLimite } from '../../src/components/ListaPadrao';

const ROT = { vigente: 'Vigente', vencendo: 'Vence em até 30 dias', vencida: 'Vencida' } as const;
export default function Garantias() {
  const L = useLayout();
  const [f, setF] = useState<'todas' | 'vigente' | 'vencendo' | 'vencida'>('todas');
  const q = useQuery({ queryKey: ['garantias'], queryFn: async () => {
    const { data, error } = await supabase.from('ordens_servico').select('id,numero,finalizado_em,garantia_dias,clientes(nome),equipamentos(nome,marca,modelo)').eq('status', 'concluida').gt('garantia_dias', 0).not('finalizado_em', 'is', null).order('finalizado_em', { ascending: false }).limit(300);
    if (error) throw error; return (data ?? []) as any[]; } });
  const [busca, setBusca] = useState(''); const [ordem, setOrdem] = useState('vence');
  const todas = (q.data ?? []).map((o) => ({ o, s: situacaoGarantia(o.finalizado_em, o.garantia_dias), r: diasRestantes(o.finalizado_em, o.garantia_dias) }));
  const lista = todas.filter((x) => (f === 'todas' || x.s === f) && (!busca.trim() || casa(busca, [x.o.numero, x.o.clientes?.nome, x.o.equipamentos?.nome, x.o.equipamentos?.marca, x.o.equipamentos?.modelo]))).sort((a, b) => ordem === 'cliente' ? String(a.o.clientes?.nome ?? '').localeCompare(String(b.o.clientes?.nome ?? ''), 'pt-BR') : a.r - b.r);
  const { limite, mais } = useLimite([f, busca, ordem]);
  return (
    <Tela>
      <Cabecalho titulo="Garantias" />
      <Texto muted>Calculadas a partir das O.S. concluídas com prazo de garantia.</Texto>
      {!q.isLoading && todas.length ? <>
        <AbasContador abas={[['todas', 'Todas'], ['vigente', 'Vigentes'], ['vencendo', 'Vencendo'], ['vencida', 'Vencidas']].map(([id, rotulo]) => ({ id: id!, rotulo: rotulo!, n: todas.filter((x) => id === 'todas' || x.s === id).length }))} ativa={f} onChange={(v) => setF(v as any)} />
        <Campo rotulo="Buscar: nº da O.S., cliente ou equipamento" value={busca} onChangeText={setBusca} testID="gar-busca" />
        <View style={{ maxWidth: 260 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'vence', rotulo: 'Vencimento mais próximo' }, { id: 'cliente', rotulo: 'Nome do cliente' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'vence')} testID="gar-ordem" /></View>
      </> : null}
      {q.isLoading ? <EsqueletoCartoesOs /> : q.error && !q.data ? <EstadoLista testID="gar-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => q.refetch()} /> : !todas.length ? <EstadoLista testID="gar-vazio" icone="shield-checkmark-outline" titulo="Nenhuma garantia" texto="Informe o prazo de garantia (dias) ao concluir uma O.S." /> : !lista.length ? <EstadoLista testID="gar-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou escolher outra aba." acao="Limpar filtros" onAcao={() => { setBusca(''); setF('todas'); }} /> :
        L.desktop ? <Tabela testID="tabela-garantias" linhas={lista.map((x) => ({ ...x, id: x.o.id }))} onAbrir={(x: any) => router.push(`/os/${x.o.id}`)} rotuloAbrir="Abrir O.S." ordemInicial={{ coluna: 'ate' }} colunas={[
          { id: 'os', titulo: 'O.S.', largura: 90, render: (x: any) => `#${x.o.numero}`, valor: (x: any) => x.o.numero },
          { id: 'cliente', titulo: 'Cliente', flex: 2, render: (x: any) => x.o.clientes?.nome ?? '—', valor: (x: any) => x.o.clientes?.nome },
          { id: 'aparelho', titulo: 'Equipamento', flex: 2, render: (x: any) => [x.o.equipamentos?.nome, x.o.equipamentos?.marca, x.o.equipamentos?.modelo].filter(Boolean).join(' ') || '—' },
          { id: 'prazo', titulo: 'Prazo', largura: 90, render: (x: any) => `${x.o.garantia_dias} dias`, valor: (x: any) => x.o.garantia_dias },
          { id: 'ate', titulo: 'Válida até', flex: 1, render: (x: any) => fimGarantia(x.o.finalizado_em, x.o.garantia_dias).toLocaleDateString('pt-BR'), valor: (x: any) => fimGarantia(x.o.finalizado_em, x.o.garantia_dias).getTime() },
          { id: 'situacao', titulo: 'Situação', flex: 2, render: (x: any) => `${ROT[x.s as keyof typeof ROT]}${x.s !== 'vencida' ? ` · ${x.r} dia(s)` : ''}`, valor: (x: any) => x.r },
        ]} /> :
        <>
          {lista.slice(0, limite).map(({ o, s, r }) => (
            <CartaoPadrao key={o.id} testID={`gar-card-${o.numero}`} onPress={() => router.push(`/os/${o.id}`)}
              topoEsq={<Pilula rotulo={s === 'vencida' ? 'Vencida' : s === 'vencendo' ? `Vence em ${r} dia(s)` : `Vigente · ${r} dia(s)`} cor={s === 'vencida' ? '#DC2626' : s === 'vencendo' ? '#A16207' : '#15803D'} fundo={s === 'vencida' ? '#DC26261F' : s === 'vencendo' ? '#EAB3081F' : '#16A34A1F'} icone={s === 'vencida' ? 'alert-circle-outline' : 'shield-checkmark-outline'} />}
              topoDir={<Texto muted style={{ fontSize: 13 }}>até {fimGarantia(o.finalizado_em, o.garantia_dias).toLocaleDateString('pt-BR')}</Texto>}
              titulo={`O.S. Nº ${String(o.numero).padStart(6, '0')}`}
              campos={[{ rotulo: 'Cliente', valor: o.clientes?.nome }, { rotulo: 'Equipamento', valor: [o.equipamentos?.nome, o.equipamentos?.marca, o.equipamentos?.modelo].filter(Boolean).join(' ') || null }, { rotulo: 'Prazo', valor: `${o.garantia_dias} dias` }, { rotulo: 'Início', valor: new Date(o.finalizado_em).toLocaleDateString('pt-BR') }]}
              rodapeEsq={<BotaoCartao principal testID={`gar-${o.numero}`} rotulo="Abrir O.S." icone="document-text-outline" onPress={() => router.push(`/os/${o.id}`)} />} />))}
          <BotaoMais total={lista.length} limite={limite} onMais={mais} />
        </>}
    </Tela>
  );
}
