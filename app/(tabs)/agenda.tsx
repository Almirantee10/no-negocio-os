import { CampoData } from '../../src/components/CampoData';
import { Seletor } from '../../src/components/Seletor';
import { useEquipe } from '../../src/lib/queries/equipe';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useModoApp } from '../../src/lib/queries/equipe';
import { useAgenda, useAgendar, useCancelarAgendamento, useOsAgendaveis } from '../../src/lib/queries/agenda';
import { diaDe, hhmm, intervaloVisao, mensagemConflito, paraIso, somaDias, ymd } from '../../src/lib/agenda';
import { useSessao } from '../../src/lib/queries/sessao';
import { corStatus } from '../../src/lib/statusCor';
import { ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { Botao, Campo, Cartao, Carregando, Chip, Erro, EstadoVazio, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const VISOES = [['dia', 'Dia'], ['semana', 'Semana'], ['mes', 'Mês']] as const;
const dataBR = (d: string) => new Date(`${d}T12:00:00-03:00`).toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });

export default function Agenda() {
  const { pode } = useSessao();
  const [visao, setVisao] = useState<'dia' | 'semana' | 'mes'>('dia'); const [dia, setDia] = useState(ymd(new Date()));
  const { ini, fim } = intervaloVisao(visao, dia);
  const ag0 = useAgenda(ini, fim); const { modo: modoApp } = useModoApp(); const { session: sessaoAg } = useSessao();
  const [fTecAg, setFTecAg] = useState<string | null>(null); const { pode: podeAg } = useSessao(); const eqAg = useEquipe(); const verEquipe = modoApp !== 'meu' && podeAg('equipe.gerenciar');
  const ag = { ...ag0, data: modoApp === 'meu' ? (ag0.data ?? []).filter((a) => a.tecnico_id === sessaoAg?.user.id) : verEquipe && fTecAg ? (ag0.data ?? []).filter((a) => a.tecnico_id === fTecAg) : ag0.data }; const agendar = useAgendar(); const cancelar = useCancelarAgendamento(); const oss = useOsAgendaveis();
  const [novo, setNovo] = useState(false); const [osSel, setOsSel] = useState<string | null>(null);
  const [data, setData] = useState(dia); const [hora, setHora] = useState('09:00'); const [dur, setDur] = useState('60');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);

  const passo = visao === 'dia' ? 1 : visao === 'semana' ? 7 : 30;
  async function salvar() {
    setErro(null); setOk(null);
    if (!osSel) return setErro('Escolha a O.S. que será agendada.');
    const i = paraIso(data, hora); if (!i) return setErro('Informe a data (AAAA-MM-DD) e a hora (HH:MM) válidas.');
    const min = Math.round(Number(dur)); if (!(min >= 15 && min <= 720)) return setErro('Duração entre 15 e 720 minutos.');
    try { await agendar.mutateAsync({ os_id: osSel, inicio: i, fim: new Date(new Date(i).getTime() + min * 60000).toISOString() }); setOk('Atendimento agendado.'); setNovo(false); setOsSel(null); setDia(data); }
    catch (e: any) { setErro(mensagemConflito(String(e.message ?? e.code ?? '')) ?? (e.code === '23P01' ? mensagemConflito('23P01')! : e.message ?? 'Não foi possível agendar.')); }
  }
  const porDia = new Map<string, NonNullable<typeof ag.data>>();
  (ag.data ?? []).forEach((a) => { const k = diaDe(a.inicio); porDia.set(k, [...(porDia.get(k) ?? []), a]); });

  return (
    <Tela>
      <Titulo>Agenda</Titulo>
      {verEquipe && (eqAg.data ?? []).length > 1 ? <Seletor rotulo="Agenda individual por técnico" opcoes={(eqAg.data ?? []).map((m) => ({ id: m.user_id, rotulo: m.nome }))} valor={fTecAg} onChange={setFTecAg} placeholder="Toda a equipe" testID="agenda-tecnico" /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>{VISOES.map(([v, n]) => <Chip key={v} rotulo={n} ativo={visao === v} onPress={() => setVisao(v)} />)}</View>
      <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
        <Botao titulo="‹" variante="secundario" onPress={() => setDia(somaDias(dia, -passo))} style={{ minHeight: 44, minWidth: 56 }} />
        <Texto style={{ flex: 1, textAlign: 'center', fontWeight: '700' }}>{visao === 'dia' ? dataBR(dia) : `${dataBR(ini)} – ${dataBR(somaDias(fim, -1))}`}</Texto>
        <Botao titulo="›" variante="secundario" onPress={() => setDia(somaDias(dia, passo))} style={{ minHeight: 44, minWidth: 56 }} />
      </View>
      <Botao titulo="Hoje" variante="secundario" onPress={() => setDia(ymd(new Date()))} style={{ minHeight: 44 }} />
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}

      {pode('os.criar') ? (novo ? (
        <Cartao>
          <Texto style={{ fontWeight: '700' }}>Novo agendamento</Texto>
          {!oss.data?.length ? <Texto muted>Nenhuma O.S. disponível para agendar. Abra uma O.S. primeiro.</Texto> :
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{oss.data.map((o) => <Chip key={o.id} rotulo={`#${o.numero} ${o.clientes?.nome ?? ''}`} ativo={osSel === o.id} onPress={() => setOsSel(o.id)} />)}</View>}
          <CampoData rotulo="Data (AAAA-MM-DD)" value={data} onChangeText={setData} />
          <Campo rotulo="Hora (HH:MM)" value={hora} onChangeText={setHora} />
          <Campo rotulo="Duração (minutos)" value={dur} onChangeText={setDur} keyboardType="number-pad" />
          <Botao titulo="Confirmar agendamento" onPress={salvar} carregando={agendar.isPending} />
          <Botao titulo="Cancelar" variante="secundario" onPress={() => { setNovo(false); setErro(null); }} />
        </Cartao>) : <Botao titulo="+ Agendar atendimento" onPress={() => { setNovo(true); setData(dia); setOk(null); }} />) : null}

      {ag.isLoading ? <Carregando /> : ag.error ? <Erro mensagem="Não foi possível carregar a agenda." onTentar={() => ag.refetch()} /> :
        !ag.data?.length ? <EstadoVazio titulo="Nada agendado" texto="Não há atendimentos neste período." /> :
        [...porDia.entries()].map(([k, lista]) => (
          <View key={k} style={{ gap: 8 }}>
            {visao !== 'dia' ? <Texto style={{ fontWeight: '800' }}>{dataBR(k)} · {lista.length} atendimento(s)</Texto> : null}
            {lista.map((a) => (
              <Cartao key={a.id} style={{ borderLeftWidth: 5, borderLeftColor: corStatus((a.ordens_servico as any)?.status ?? 'agendada').cor }}>
                <Texto style={{ fontWeight: '700' }}>{hhmm(a.inicio)}–{hhmm(a.fim)} · O.S. #{a.ordens_servico?.numero}</Texto>
                {(a.ordens_servico as any)?.status ? <Texto style={{ color: corStatus((a.ordens_servico as any).status).cor, fontWeight: '700', fontSize: 13 }}>{ROTULO_STATUS[(a.ordens_servico as any).status as StatusOs] ?? (a.ordens_servico as any).status}</Texto> : null}
                <Texto>{a.ordens_servico?.clientes?.nome}</Texto>
                {a.ordens_servico?.descricao ? <Texto muted>{a.ordens_servico.descricao}</Texto> : null}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Botao titulo="Abrir O.S." variante="secundario" onPress={() => router.push(`/os/${a.os_id}`)} style={{ flex: 1, minHeight: 44 }} />
                  {pode('os.criar') ? <Botao titulo="Cancelar horário" variante="secundario" onPress={() => cancelar.mutate(a.id)} style={{ flex: 1, minHeight: 44 }} /> : null}
                </View>
              </Cartao>))}
          </View>))}
    </Tela>
  );
}
