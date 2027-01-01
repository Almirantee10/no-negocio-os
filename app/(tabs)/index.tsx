import { AcessoSuporte } from '../../src/components/AcessoSuporte';
import { useTheme } from '../../src/lib/useTheme';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { Entrada } from '../../src/components/Animacao';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSessao } from '../../src/lib/queries/sessao';
import { useDashboard, useIndicadoresAssistencia, useDesempenhoTecnicos } from '../../src/lib/queries/dashboard';
import { GestaoNegocio } from '../../src/components/GestaoNegocio';
import { formatBRL } from '../../src/lib/money';
import { somaDias, ymd } from '../../src/lib/agenda';
import { useEquipe, useMeuTrabalho, useModoApp, useNotificacoes } from '../../src/lib/queries/equipe';
import { Botao, Cartao, Carregando, Chip, Erro, Grade, Tela, Texto, Titulo } from '../../src/components/ui';
import { perfilPainel } from '../../src/lib/painelSegmento';
import { tiposDaEmpresa } from '../../src/lib/tiposNegocio';
import { useLayout } from '../../src/lib/useLayout';
import { Kpi } from '../../src/components/gestao/Cartoes';

const PERIODOS = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['ano', 'Este ano']] as const;
function intervalo(p: string) { const h = ymd(new Date()); if (p === 'hoje') return [h, h]; if (p === '7d') return [somaDias(h, -6), h]; if (p === 'ano') return [`${h.slice(0, 4)}-01-01`, h]; return [`${h.slice(0, 7)}-01`, h]; }

function MeuTrabalhoPainel({ ini, fim }: { ini: string; fim: string }) {
  const L = useLayout(); const minKpi = L.desktop ? 210 : 150; const m = useMeuTrabalho(ini, fim); const { empresa } = useSessao(); const perfil = perfilPainel(tiposDaEmpresa(empresa)); const rec = perfil.rec; const R = perfil.rotulos; const n = useNotificacoes();
  const novas = (n.data ?? []).filter((x) => !x.lida);
  return (
    <View style={{ gap: 10 }} testID="painel-meu-trabalho">
      {m.isLoading ? <Carregando /> : m.error || !m.data ? <Erro mensagem="Não foi possível carregar o seu painel." onTentar={() => m.refetch()} /> : <Grade min={minKpi} gap={10}>
        {perfil.agenda ? <Kpi i={0} rotulo="Atendimentos de hoje" valor={String(m.data.hoje)} onPress={() => router.push('/agenda')} id="mt-hoje" /> : null}
        {perfil.agenda ? <Kpi i={1} rotulo="Próximos atendimentos" valor={String(m.data.proximos)} onPress={() => router.push('/agenda')} /> : null}
        <Kpi i={2} rotulo={perfil.oficina ? R.sobResponsabilidade : perfil.segmento === 'urbano' ? 'Meus atendimentos' : 'Minhas O.S. abertas'} valor={String(m.data.abertas)} onPress={() => router.push('/os')} id="mt-abertas" />
        <Kpi i={3} rotulo={perfil.oficina ? 'Em diagnóstico e reparo' : R.emAtendimento} valor={String(m.data.em_atendimento)} onPress={() => router.push('/os')} />
        <Kpi i={4} rotulo="Minhas pendências" valor={String(m.data.pendentes)} id="mt-pendentes" />
        <Kpi i={5} rotulo="Atrasadas" valor={String(m.data.atrasadas)} alerta={m.data.atrasadas > 0} />
        <Kpi i={6} rotulo={perfil.oficina ? 'Finalizadas no período' : R.finalizadas + ' no período'} valor={String(m.data.finalizadas)} id="mt-finalizadas" />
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
  const { empresa, sair } = useSessao(); const [per, setPer] = useState<string>('mes'); const [ini, fim] = intervalo(per);
  const L = useLayout(); const { modo, setModo, podeAlternar } = useModoApp();
  return (
    <Tela>
      <Titulo>Olá, {empresa?.responsavel}</Titulo>
      <AcessoSuporte />
      {podeAlternar ? <View style={{ flexDirection: 'row', gap: 8 }} testID="alternar-modo"><Chip rotulo="Meu trabalho" ativo={modo === 'meu'} onPress={() => setModo('meu')} /><Chip rotulo="Gestão do negócio" ativo={modo === 'gestao'} onPress={() => setModo('gestao')} /></View> : null}
      {modo === 'meu' ? <>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PERIODOS.map(([id, n]) => <Chip key={id} rotulo={n} ativo={per === id} onPress={() => setPer(id)} />)}</View>
        <MeuTrabalhoPainel ini={ini} fim={fim} />
      </> : <GestaoNegocio />}
      {L.desktop ? null : <Botao titulo="Sair" variante="secundario" onPress={sair} />}
    </Tela>
  );
}
