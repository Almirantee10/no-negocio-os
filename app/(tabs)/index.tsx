import { AcessoSuporte } from '../../src/components/AcessoSuporte';
import { useTheme } from '../../src/lib/useTheme';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { Entrada } from '../../src/components/Animacao';
import { Platform, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSessao } from '../../src/lib/queries/sessao';
import { useDashboard, useIndicadoresAssistencia } from '../../src/lib/queries/dashboard';
import { formatBRL } from '../../src/lib/money';
import { somaDias, ymd } from '../../src/lib/agenda';
import { useMeuTrabalho, useModoApp, useNotificacoes } from '../../src/lib/queries/equipe';
import { Botao, Cartao, Carregando, Chip, Erro, Grade, Tela, Texto, Titulo } from '../../src/components/ui';
import { recursosDaEmpresa } from '../../src/lib/recursos';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { useLayout } from '../../src/lib/useLayout';
import { Recolhivel } from '../../src/components/Recolhivel';

const PERIODOS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['ano', 'Este ano']] as const;
function intervalo(p: string) { const h = ymd(new Date()); if (p === 'hoje') return [h, h]; if (p === '7d') return [somaDias(h, -6), h]; if (p === 'ano') return [`${h.slice(0, 4)}-01-01`, h]; return [`${h.slice(0, 7)}-01`, h]; }

const ICONE_KPI: [RegExp, string, string][] = [
  [/atrasad|vencid|prazos/i, 'alert-circle-outline', '#DC2626'], [/agendad|hoje|próximos/i, 'calendar-outline', '#7C3AED'], [/pausad/i, 'pause-circle-outline', '#CA8A04'],
  [/peças|pend/i, 'cube-outline', '#EA580C'], [/aprova|orçament/i, 'document-text-outline', '#0284C7'], [/receber/i, 'wallet-outline', '#2563EB'],
  [/faturad|recebido|lucro|ticket/i, 'trending-up-outline', '#16A34A'], [/conclu|finaliz|entregues|prontos/i, 'checkmark-circle-outline', '#15803D'],
  [/andamento|reparo|atendimento/i, 'play-circle-outline', '#16A34A'], [/abertas|recebidos/i, 'clipboard-outline', '#2563EB'], [/hora|km/i, 'time-outline', '#16A34A'],
];
function Kpi({ rotulo, valor, alerta, onPress, id, i = 0, cor }: { rotulo: string; valor: string; alerta?: boolean; onPress?: () => void; id?: string; i?: number; cor?: string }) {
  const t = useTheme(); const m = ICONE_KPI.find(([r]) => r.test(rotulo)); const c = alerta ? '#DC2626' : cor ?? m?.[2] ?? '#16A34A'; const claro = t.bg === '#FFFFFF';
  return (
    <Entrada indice={i} style={{ flexBasis: '47%', flexGrow: 1, minWidth: 150 }}>
      <Pressable testID={id ? `${id}-cartao` : undefined} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
        style={({ pressed }: any) => [{ backgroundColor: c + (claro ? '14' : '26'), borderRadius: 16, borderWidth: 1, borderColor: c + '33', padding: 14, gap: 4, opacity: pressed ? 0.9 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] }, Platform.OS === 'web' ? ({ transitionProperty: 'transform, opacity', transitionDuration: '120ms', cursor: onPress ? 'pointer' : 'default' } as any) : null]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Ionicons name={(m?.[1] ?? 'stats-chart-outline') as any} size={22} color={c} />
          {onPress ? <Ionicons name="arrow-up-outline" size={14} color={c} style={{ transform: [{ rotate: '45deg' }] }} /> : null}
        </View>
        <View testID={id}><Text style={{ fontSize: 26, fontWeight: '800', color: c }} numberOfLines={1} adjustsFontSizeToFit>{valor}</Text></View>
        <Text style={{ color: c, fontSize: 14 }} numberOfLines={2}>{rotulo}</Text>
      </Pressable>
    </Entrada>);
}
function Barras({ dados }: { dados: { rotulo: string; a: number; b: number }[] }) {
  const t = useTheme(); const max = Math.max(1, ...dados.flatMap((d) => [d.a, d.b]));
  return (
    <View style={{ gap: 8 }}>
      {dados.map((d) => (
        <View key={d.rotulo} style={{ gap: 2 }}>
          <Texto muted>{d.rotulo}</Texto>
          <View style={{ height: 10, borderRadius: 5, backgroundColor: t.primary, width: `${(d.a / max) * 100}%`, minWidth: d.a > 0 ? 4 : 0 }} />
          <View style={{ height: 10, borderRadius: 5, backgroundColor: '#888', width: `${(d.b / max) * 100}%`, minWidth: d.b > 0 ? 4 : 0 }} />
        </View>))}
    </View>
  );
}

function MeuTrabalhoPainel({ ini, fim }: { ini: string; fim: string }) {
  const L = useLayout(); const minKpi = L.desktop ? 210 : 150; const m = useMeuTrabalho(ini, fim); const { empresa } = useSessao(); const rec = recursosDaEmpresa(tiposDaEmpresa(empresa)); const n = useNotificacoes();
  const novas = (n.data ?? []).filter((x) => !x.lida);
  return (
    <View style={{ gap: 10 }} testID="painel-meu-trabalho">
      {m.isLoading ? <Carregando /> : m.error || !m.data ? <Erro mensagem="Não foi possível carregar o seu painel." onTentar={() => m.refetch()} /> : <Grade min={minKpi} gap={10}>
        <Kpi i={0} rotulo="Atendimentos de hoje" valor={String(m.data.hoje)} onPress={() => router.push('/agenda')} id="mt-hoje" />
        <Kpi i={1} rotulo="Próximos atendimentos" valor={String(m.data.proximos)} onPress={() => router.push('/agenda')} />
        <Kpi i={2} rotulo="Minhas O.S. abertas" valor={String(m.data.abertas)} onPress={() => router.push('/os')} id="mt-abertas" />
        <Kpi i={3} rotulo="Em atendimento" valor={String(m.data.em_atendimento)} onPress={() => router.push('/os')} />
        <Kpi i={4} rotulo="Minhas pendências" valor={String(m.data.pendentes)} id="mt-pendentes" />
        <Kpi i={5} rotulo="Atrasadas" valor={String(m.data.atrasadas)} alerta={m.data.atrasadas > 0} />
        <Kpi i={6} rotulo="Finalizadas no período" valor={String(m.data.finalizadas)} id="mt-finalizadas" />
        {rec.horas ? <Kpi i={7} rotulo="Horas trabalhadas" valor={`${String(m.data.horas).replace('.', ',')} h`} /> : null}
        {rec.km ? <Kpi i={8} rotulo="Km registrados" valor={`${String(m.data.km).replace('.', ',')} km`} /> : null}
        <Kpi i={9} rotulo="Meus orçamentos em aberto" valor={String(m.data.orcamentos_meus)} onPress={() => router.push('/orcamentos')} />
      </Grade>}
      <Cartao testID="notificacoes">
        <Texto style={{ fontWeight: '800' }}>Notificações{novas.length ? ` (${novas.length} nova${novas.length > 1 ? 's' : ''})` : ''}</Texto>
        {!(n.data ?? []).length ? <Texto muted>Nenhuma notificação por enquanto.</Texto> : (n.data ?? []).slice(0, 5).map((x) => (
          <Pressable key={x.id} onPress={x.os_id ? () => router.push(`/os/${x.os_id}`) : undefined}><Texto style={{ fontWeight: x.lida ? '400' : '700' }}>{x.titulo}{x.corpo ? ` — ${x.corpo}` : ''}</Texto></Pressable>))}
        {novas.length ? <Botao titulo="Marcar como lidas" variante="secundario" onPress={() => n.lerTodas.mutate()} style={{ minHeight: 40 }} /> : null}
      </Cartao>
    </View>
  );
}

export default function Inicio() {
  const { empresa, pode, sair } = useSessao(); const [per, setPer] = useState<string>('mes'); const [ini, fim] = intervalo(per);
  const { data: d, isLoading, error, refetch } = useDashboard(ini, fim);
  const tiposEmp = tiposDaEmpresa(empresa); const ia = useIndicadoresAssistencia(ini, tiposEmp.includes('interna'));
  const L = useLayout(); const minKpi = L.desktop ? 210 : 150; const fin = d?.faturado !== undefined; const { modo, setModo, podeAlternar } = useModoApp();
  return (
    <Tela>
      <Titulo>Olá, {empresa?.responsavel}</Titulo>
      <AcessoSuporte />
      {podeAlternar ? <View style={{ flexDirection: 'row', gap: 8 }} testID="alternar-modo"><Chip rotulo="Meu trabalho" ativo={modo === 'meu'} onPress={() => setModo('meu')} /><Chip rotulo="Gestão do negócio" ativo={modo === 'gestao'} onPress={() => setModo('gestao')} /></View> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.map(([id, n]) => <Chip key={id} rotulo={n} ativo={per === id} onPress={() => setPer(id)} />)}</View>
      {modo === 'meu' ? <MeuTrabalhoPainel ini={ini} fim={fim} /> : isLoading ? <Carregando /> : error || !d ? <Erro mensagem="Não foi possível carregar o painel." onTentar={() => refetch()} /> : <>
        <Grade min={minKpi} gap={10}>
          <Kpi i={10} rotulo="Agendadas hoje" cor="#7C3AED" valor={String(d.agendadas_hoje)} onPress={() => router.push('/agenda')} />
          <Kpi i={11} rotulo="O.S. abertas" cor="#2563EB" valor={String(d.os_abertas)} onPress={() => router.push('/os?grupo=abertas')} id="kpi-abertas" />
          <Kpi i={12} rotulo="O.S. atrasadas" valor={String(d.os_atrasadas)} alerta={d.os_atrasadas > 0} onPress={() => router.push('/os?grupo=atrasadas')} />
          {fin ? <>
            <Kpi i={13} rotulo="Faturado (O.S. concluídas)" valor={formatBRL(d.faturado!)} cor="#15803D" onPress={() => router.push('/financeiro')} id="kpi-faturado" />
            <Kpi i={14} rotulo="A receber" cor="#2563EB" valor={formatBRL(d.a_receber!)} onPress={() => router.push('/financeiro')} />
            <Kpi i={15} rotulo="Vencido" valor={formatBRL(d.vencido!)} alerta={d.vencido! > 0} onPress={() => router.push('/financeiro')} />
          </> : null}
        </Grade>
        <Recolhivel titulo="Mais indicadores" aberto={L.desktop} testID="mais-indicadores">
          <Grade min={minKpi} gap={10}>
            <Kpi i={16} rotulo="Concluídas no período" valor={String(d.os_concluidas)} cor="#15803D" onPress={() => router.push('/os?grupo=concluidas')} />
            {pode('os.ver_todas') ? <Kpi i={17} rotulo="Orçamentos pendentes" valor={String(d.orcamentos_pendentes)} onPress={() => router.push('/orcamentos')} /> : null}
            {fin ? <>
              <Kpi i={18} rotulo="Recebido (dinheiro que entrou)" valor={formatBRL(d.recebido!)} cor="#16A34A" onPress={() => router.push('/financeiro')} id="kpi-recebido" />
              <Kpi i={19} rotulo="Ticket médio" valor={formatBRL(d.ticket_medio!)} />
              <Kpi i={20} rotulo="Lucro estimado (caixa)" valor={formatBRL(d.lucro_estimado!)} />
            </> : null}
          </Grade>
        </Recolhivel>
        {ia.data ? <Cartao testID="painel-assistencia">
          <Texto style={{ fontWeight: '800' }}>Assistência técnica</Texto>
          <Grade min={minKpi} gap={10}>
            <Kpi i={21} rotulo="Equipamentos recebidos" valor={String(ia.data.recebidos)} onPress={() => router.push('/os')} id="ia-recebidos" />
            <Kpi i={22} rotulo="Aguardando aprovação" valor={String(ia.data.aguardando_aprovacao)} cor="#0284C7" onPress={() => router.push('/os?grupo=aprovacao')} />
            <Kpi i={23} rotulo="Aguardando peças" valor={String(ia.data.aguardando_pecas)} cor="#EA580C" onPress={() => router.push('/os?grupo=pecas')} />
            <Kpi i={24} rotulo="Em reparo" valor={String(ia.data.em_reparo)} cor="#16A34A" onPress={() => router.push('/os?grupo=andamento')} />
            <Kpi i={25} rotulo="Prontos para retirada" valor={String(ia.data.prontos)} cor="#15803D" onPress={() => router.push('/os')} id="ia-prontos" />
            <Kpi i={26} rotulo="Entregues no período" valor={String(ia.data.entregues)} />
            <Kpi i={27} rotulo="Prazos vencidos" valor={String(ia.data.atrasados)} alerta={ia.data.atrasados > 0} />
          </Grade>
        </Cartao> : null}
        {fin ? <Recolhivel titulo="Gráficos e análises" aberto={L.desktop} testID="graficos-dashboard">
        <Grade min={L.desktop ? 440 : 300} gap={12}>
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
        </Grade>
        </Recolhivel> : null}
      </>}
      {L.desktop ? null : <Botao titulo="Sair" variante="secundario" onPress={sair} />}
    </Tela>
  );
}
