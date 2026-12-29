import { AcessoSuporte } from '../../src/components/AcessoSuporte';
import { useTheme } from '../../src/lib/useTheme';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { Entrada } from '../../src/components/Animacao';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSessao } from '../../src/lib/queries/sessao';
import { useDashboard, useIndicadoresAssistencia, useDesempenhoTecnicos } from '../../src/lib/queries/dashboard';
import { GRUPO_OS, colunasDesempenho, fmtDesempenho } from '../../src/lib/desempenho';
import { formatBRL } from '../../src/lib/money';
import { somaDias, ymd } from '../../src/lib/agenda';
import { useEquipe, useMeuTrabalho, useModoApp, useNotificacoes } from '../../src/lib/queries/equipe';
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
const SUAVE: Record<string, [string, string]> = { // [fundo claro, fundo escuro] por cor-base
  '#DC2626': ['#F4E9E7', '#3A2422'], '#7C3AED': ['#EDEAF2', '#2B2640'], '#CA8A04': ['#FAF5E9', '#3A3220'], '#EA580C': ['#FAF0E6', '#3A2B1D'],
  '#0284C7': ['#E8EEF4', '#1F3040'], '#2563EB': ['#E8EEF4', '#1F3040'], '#16A34A': ['#E5EFE8', '#1F3A2A'], '#15803D': ['#E5EFE8', '#1F3A2A'],
};
function Kpi({ rotulo, valor, alerta, onPress, id, i = 0, cor }: { rotulo: string; valor: string; alerta?: boolean; onPress?: () => void; id?: string; i?: number; cor?: string }) {
  const t = useTheme(); const m = ICONE_KPI.find(([r]) => r.test(rotulo)); const c = alerta ? '#DC2626' : cor ?? m?.[2] ?? '#16A34A';
  const suave = (SUAVE[c] ?? SUAVE['#16A34A'])[t.claro ? 0 : 1]; const cIcone = t.claro ? c : '#E7F5EC';
  return (
    <Entrada indice={i} style={{ flexBasis: '47%', flexGrow: 1, minWidth: 150 }}>
      <Pressable testID={id ? `${id}-cartao` : undefined} disabled={!onPress} onPress={onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
        style={({ pressed }: any) => [{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: alerta ? c + '55' : t.border, padding: 14, gap: 10, opacity: pressed ? 0.92 : 1 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: suave, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={(m?.[1] ?? 'stats-chart-outline') as any} size={19} color={cIcone} /></View>
          {onPress ? <Ionicons name="chevron-forward" size={15} color={t.muted} /> : null}
        </View>
        <View testID={id}><Text style={{ fontSize: 24, fontWeight: '700', color: alerta ? c : t.fg, fontVariant: ['tabular-nums'], letterSpacing: -0.3 }} adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1}>{valor}</Text></View>
        <Text style={{ color: t.muted, fontSize: 13, lineHeight: 17 }} numberOfLines={2}>{rotulo}</Text>
      </Pressable>
    </Entrada>);
}
/** Cartão de receita em destaque: largura total, verde Premium. */
function CartaoReceita({ rotulo, valor, onPress, id }: { rotulo: string; valor: string; onPress?: () => void; id?: string }) {
  const t = useTheme();
  return (
    <Pressable testID={id ? `${id}-cartao` : undefined} onPress={onPress} disabled={!onPress} accessibilityRole={onPress ? 'button' : undefined} accessibilityLabel={`${rotulo}: ${valor}`}
      style={{ backgroundColor: t.premium, borderRadius: 14, padding: 18, gap: 6, borderWidth: t.claro ? 0 : 1, borderColor: '#2C4636' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ color: '#CFE3D6', fontSize: 14, fontWeight: '500' }}>{rotulo}</Text>
        <Ionicons name="trending-up-outline" size={20} color="#86EFAC" />
      </View>
      <View testID={id}><Text style={{ color: '#FFFFFF', fontSize: 32, fontWeight: '700', fontVariant: ['tabular-nums'], letterSpacing: -0.6 }} adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1}>{valor}</Text></View>
    </Pressable>);
}
/** A receber e vencido lado a lado, no mesmo cartão (com divisória). */
function CartaoReceber({ aReceber, vencido, onPress }: { aReceber: string; vencido: string; onPress?: () => void }) {
  const t = useTheme(); const venc = vencido !== formatBRL(0);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={`A receber ${aReceber}. Vencido ${vencido}`} style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, flexDirection: 'row' }}>
      <View style={{ flex: 1, padding: 14, gap: 4 }}>
        <Text style={{ color: t.muted, fontSize: 13 }}>A receber</Text>
        <Text style={{ color: t.fg, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1}>{aReceber}</Text>
      </View>
      <View style={{ width: 1, backgroundColor: t.border, marginVertical: 12 }} />
      <View style={{ flex: 1, padding: 14, gap: 4 }}>
        <Text style={{ color: t.muted, fontSize: 13 }}>Vencido</Text>
        <Text style={{ color: venc ? t.danger : t.fg, fontSize: 20, fontWeight: '700', fontVariant: ['tabular-nums'] }} adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1}>{vencido}</Text>
      </View>
    </Pressable>);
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


const CORES_TEC = ['#16A34A', '#2563EB', '#EA580C', '#7C3AED', '#0D9488', '#DB2777', '#CA8A04', '#475569'];
// Parâmetro visual entre técnicos: uma barra por técnico em cada indicador (não é ranking, só referência).
function GraficosTecnicos({ ini, fim, op }: { ini: string; fim: string; op: { financeiro: boolean; horas: boolean; km: boolean } }) {
  const t = useTheme(); const L = useLayout(); const q = useDesempenhoTecnicos(ini, fim, null, true); const d = (q.data ?? []).filter((x) => x.ativo || x.finalizadas > 0 || x.responsavel > 0);
  if (q.isLoading) return <Carregando />; if (q.error) return <Erro mensagem="Não foi possível carregar os gráficos." onTentar={() => q.refetch()} />; if (d.length < 2) return null;
  const def: { titulo: string; k: keyof typeof d[number]; f: (n: number) => string }[] = [
    { titulo: 'O.S. finalizadas no período', k: 'finalizadas', f: (n) => String(n) },
    { titulo: 'O.S. sob responsabilidade', k: 'responsavel', f: (n) => String(n) },
    { titulo: 'O.S. atrasadas', k: 'atrasadas', f: (n) => String(n) },
    ...(op.horas ? [{ titulo: 'Horas trabalhadas', k: 'horas' as const, f: (n: number) => `${String(Math.round(n * 10) / 10).replace('.', ',')} h` }] : []),
    ...(op.km ? [{ titulo: 'KM percorridos', k: 'km' as const, f: (n: number) => `${String(Math.round(n)).replace('.', ',')} km` }] : []),
    ...(op.financeiro ? [{ titulo: 'Valor atendido (O.S. finalizadas)', k: 'valor_total' as const, f: (n: number) => formatBRL(n) }, { titulo: 'Recebido no período', k: 'recebido' as const, f: (n: number) => formatBRL(n) }] : []),
  ];
  return (
    <View testID="graficos-tecnicos" style={{ gap: 10 }}>
      <Texto style={{ fontWeight: '800' }}>Atendimentos por técnico</Texto>
      <Grade min={L.desktop ? 340 : 280} gap={10}>
        {def.map((g) => { const max = Math.max(1, ...d.map((x) => Number(x[g.k] ?? 0))); return (
          <Cartao key={g.titulo} testID={`graf-${String(g.k)}`}>
            <Texto style={{ fontWeight: '700' }}>{g.titulo}</Texto>
            {d.map((x, i) => { const v = Number(x[g.k] ?? 0); return (
              <View key={x.user_id} style={{ gap: 3 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}><Text style={{ color: t.fg, fontSize: 13, flexShrink: 1 }} numberOfLines={1}>{x.nome}{x.ativo ? '' : ' (desativado)'}</Text><Text style={{ color: t.fg, fontSize: 13, fontWeight: '700' }}>{g.f(v)}</Text></View>
                <View style={{ height: 10, borderRadius: 5, backgroundColor: t.claro ? '#E9ECEA' : '#20372A' }}><View style={{ height: 10, borderRadius: 5, backgroundColor: CORES_TEC[i % CORES_TEC.length], width: `${(v / max) * 100}%`, minWidth: v > 0 ? 6 : 0 }} /></View>
              </View>); })}
          </Cartao>); })}
      </Grade>
    </View>);
}

function PainelTecnico({ ini, fim }: { ini: string; fim: string }) {
  const { empresa, pode } = useSessao(); const t = useTheme(); const L = useLayout(); const eqp = useEquipe(); const [tec, setTec] = useState<string | null>(null);
  const rec = recursosDaEmpresa(tiposDaEmpresa(empresa)); const tecnicos = (eqp.data ?? []).filter((m) => m.ativo && m.atende);
  const q = useDesempenhoTecnicos(ini, fim, tec, !!tec); const lin = q.data?.[0];
  if (tecnicos.length < 2 || !pode('os.ver_todas')) return null;
  const cols = colunasDesempenho({ financeiro: pode('financeiro.ver'), horas: rec.horas, km: rec.km });
  return (
    <View testID="painel-tecnico" style={{ gap: 10 }}>
      <Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>Técnico</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        <Chip testID="dash-tec-todos" rotulo="Todos os técnicos" ativo={!tec} onPress={() => setTec(null)} />
        {tecnicos.map((m) => <Chip key={m.user_id} testID={`dash-tec-${m.user_id}`} rotulo={m.nome.trim().split(/\s+/)[0] || m.nome} ativo={tec === m.user_id} onPress={() => setTec(m.user_id)} />)}
      </ScrollView>
      {!tec ? <GraficosTecnicos ini={ini} fim={fim} op={{ financeiro: pode('financeiro.ver'), horas: rec.horas, km: rec.km }} /> : null}
      {tec ? (q.isLoading ? <Carregando /> : q.error || !lin ? <Erro mensagem="Não foi possível carregar o desempenho do técnico." onTentar={() => q.refetch()} /> :
        <Cartao testID="dash-tec-indicadores"><Texto style={{ fontWeight: '800' }}>{lin.nome}{lin.ativo ? '' : ' (desativado)'}</Texto>
          <Grade min={L.desktop ? 210 : 150} gap={10}>{cols.map((c, i) => <Kpi key={String(c.id)} i={30 + i} rotulo={c.rotulo} valor={fmtDesempenho(c, lin[c.id])} alerta={c.id === 'atrasadas' && lin.atrasadas > 0} onPress={() => router.push(`/os?${GRUPO_OS[c.id as string] ? `grupo=${GRUPO_OS[c.id as string]}&` : c.tipo === 'int' ? '' : 'grupo=concluidas&'}tec=${lin.user_id}` as any)} />)}</Grade>
        </Cartao>) : null}
    </View>);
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
      {modo === 'gestao' ? <PainelTecnico ini={ini} fim={fim} /> : null}
      {modo === 'meu' ? <MeuTrabalhoPainel ini={ini} fim={fim} /> : isLoading ? <Carregando /> : error || !d ? <Erro mensagem="Não foi possível carregar o painel." onTentar={() => refetch()} /> : <>
        {fin ? <CartaoReceita rotulo="Faturado (O.S. concluídas)" valor={formatBRL(d.faturado!)} onPress={() => router.push('/financeiro')} id="kpi-faturado" /> : null}
        {fin ? <CartaoReceber aReceber={formatBRL(d.a_receber!)} vencido={formatBRL(d.vencido!)} onPress={() => router.push('/financeiro')} /> : null}
        <Grade min={minKpi} gap={10}>
          <Kpi i={10} rotulo="Agendadas hoje" cor="#7C3AED" valor={String(d.agendadas_hoje)} onPress={() => router.push('/agenda')} />
          <Kpi i={11} rotulo="O.S. abertas" cor="#2563EB" valor={String(d.os_abertas)} onPress={() => router.push('/os?grupo=abertas')} id="kpi-abertas" />
          <Kpi i={12} rotulo="O.S. atrasadas" valor={String(d.os_atrasadas)} alerta={d.os_atrasadas > 0} onPress={() => router.push('/os?grupo=atrasadas')} />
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
