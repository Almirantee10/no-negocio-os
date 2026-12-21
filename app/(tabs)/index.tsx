import React, { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useSessao } from '../../src/lib/queries/sessao';
import { useDashboard } from '../../src/lib/queries/dashboard';
import { formatBRL } from '../../src/lib/money';
import { somaDias, ymd } from '../../src/lib/agenda';
import { Botao, Cartao, Carregando, Chip, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

const PERIODOS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['ano', 'Este ano']] as const;
function intervalo(p: string) { const h = ymd(new Date()); if (p === 'hoje') return [h, h]; if (p === '7d') return [somaDias(h, -6), h]; if (p === 'ano') return [`${h.slice(0, 4)}-01-01`, h]; return [`${h.slice(0, 7)}-01`, h]; }

function Kpi({ rotulo, valor, alerta, onPress, id }: { rotulo: string; valor: string; alerta?: boolean; onPress?: () => void; id?: string }) {
  return <Cartao onPress={onPress} style={{ flexBasis: '47%', flexGrow: 1 }}><Texto muted>{rotulo}</Texto><View testID={id}><Texto style={{ fontSize: 22, fontWeight: '800', color: alerta ? '#d33' : undefined }}>{valor}</Texto></View></Cartao>;
}
function Barras({ dados }: { dados: { rotulo: string; a: number; b: number }[] }) {
  const max = Math.max(1, ...dados.flatMap((d) => [d.a, d.b]));
  return (
    <View style={{ gap: 8 }}>
      {dados.map((d) => (
        <View key={d.rotulo} style={{ gap: 2 }}>
          <Texto muted>{d.rotulo}</Texto>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#22c55e', width: `${(d.a / max) * 100}%`, minWidth: d.a > 0 ? 4 : 0 }} />
          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#888', width: `${(d.b / max) * 100}%`, minWidth: d.b > 0 ? 4 : 0 }} />
        </View>))}
    </View>
  );
}

export default function Inicio() {
  const { empresa, pode, sair } = useSessao(); const [per, setPer] = useState<string>('mes'); const [ini, fim] = intervalo(per);
  const { data: d, isLoading, error, refetch } = useDashboard(ini, fim);
  const fin = d?.faturado !== undefined;
  return (
    <Tela>
      <Titulo>Olá, {empresa?.responsavel}</Titulo>
      <Texto muted>{empresa?.nome}</Texto>
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="+ Nova O.S." onPress={() => router.push('/os/nova')} style={{ flex: 1 }} />
        {pode('cliente.gerenciar') ? <Botao titulo="Novo cliente" variante="secundario" onPress={() => router.push('/clientes/novo')} style={{ flex: 1 }} /> : null}
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.map(([id, n]) => <Chip key={id} rotulo={n} ativo={per === id} onPress={() => setPer(id)} />)}</View>
      {isLoading ? <Carregando /> : error || !d ? <Erro mensagem="Não foi possível carregar o painel." onTentar={() => refetch()} /> : <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          <Kpi rotulo="O.S. abertas" valor={String(d.os_abertas)} onPress={() => router.push('/os')} id="kpi-abertas" />
          <Kpi rotulo="O.S. atrasadas" valor={String(d.os_atrasadas)} alerta={d.os_atrasadas > 0} />
          <Kpi rotulo="Concluídas no período" valor={String(d.os_concluidas)} />
          <Kpi rotulo="Agendadas hoje" valor={String(d.agendadas_hoje)} onPress={() => router.push('/agenda')} />
          {pode('os.ver_todas') ? <Kpi rotulo="Orçamentos pendentes" valor={String(d.orcamentos_pendentes)} onPress={() => router.push('/orcamentos')} /> : null}
          {fin ? <>
            <Kpi rotulo="Faturado (O.S. concluídas)" valor={formatBRL(d.faturado!)} id="kpi-faturado" />
            <Kpi rotulo="Recebido (dinheiro que entrou)" valor={formatBRL(d.recebido!)} id="kpi-recebido" />
            <Kpi rotulo="A receber" valor={formatBRL(d.a_receber!)} onPress={() => router.push('/financeiro')} />
            <Kpi rotulo="Vencido" valor={formatBRL(d.vencido!)} alerta={d.vencido! > 0} />
            <Kpi rotulo="Ticket médio" valor={formatBRL(d.ticket_medio!)} />
            <Kpi rotulo="Lucro estimado (caixa)" valor={formatBRL(d.lucro_estimado!)} />
          </> : null}
        </View>
        {fin && d.por_mes ? <Cartao>
          <Texto style={{ fontWeight: '800' }}>Receitas × despesas (6 meses)</Texto>
          <Texto muted>Verde: recebido · Cinza: despesas pagas</Texto>
          <Barras dados={d.por_mes.map((m) => ({ rotulo: `${m.mes.slice(5)}/${m.mes.slice(2, 4)} — ${formatBRL(m.recebido)} / ${formatBRL(m.despesas)}`, a: m.recebido, b: m.despesas }))} />
        </Cartao> : null}
        {fin && d.por_mes ? <Cartao>
          <Texto style={{ fontWeight: '800' }}>Faturamento por mês</Texto>
          <Barras dados={d.por_mes.map((m) => ({ rotulo: `${m.mes.slice(5)}/${m.mes.slice(2, 4)} — ${formatBRL(m.faturado)}`, a: m.faturado, b: 0 }))} />
        </Cartao> : null}
        {fin && d.por_categoria?.length ? <Cartao><Texto style={{ fontWeight: '800' }}>Faturamento por categoria</Texto>
          {d.por_categoria.map((c) => <Texto key={c.categoria}>{c.categoria}: {formatBRL(c.total)}</Texto>)}</Cartao> : null}
      </>}
      <Botao titulo="Sair" variante="secundario" onPress={sair} />
    </Tela>
  );
}
