import { CampoData } from '../../src/components/CampoData';
import { Seletor } from '../../src/components/Seletor';
import { useEquipe, useNomesEquipe } from '../../src/lib/queries/equipe';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { BotaoCartao, CartaoPadrao, Pilula } from '../../src/components/ListaPadrao';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { View } from 'react-native';
import { useModoApp } from '../../src/lib/queries/equipe';
import { useAgenda, useAgendar, useCancelarAgendamento, useOsAgendaveis } from '../../src/lib/queries/agenda';
import { diaDe, hhmm, intervaloVisao, mensagemConflito, paraIso, somaDias, ymd } from '../../src/lib/agenda';
import { useSessao } from '../../src/lib/queries/sessao';
import { corStatus } from '../../src/lib/statusCor';
import { ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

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

  const [fPrio, setFPrio] = useState<string | null>(null); const [fSit, setFSit] = useState<string | null>(null); const nomeEqA = useNomesEquipe();
  const situacao = (a: any): 'atrasado' | 'breve' | 'ok' => { const st = a.ordens_servico?.status; if (st === 'concluida' || st === 'cancelada') return 'ok'; const ini = new Date(a.inicio).getTime(); const agora = Date.now(); return ini < agora && ['agendada', 'aberta'].includes(st) ? 'atrasado' : ini >= agora && ini - agora <= 3600000 ? 'breve' : 'ok'; };
  const filtrada = (ag.data ?? []).filter((a: any) => (!fPrio || a.ordens_servico?.prioridade === fPrio) && (!fSit || (fSit === 'atrasado' ? situacao(a) === 'atrasado' : fSit === 'andamento' ? ['em_atendimento', 'em_execucao', 'em_deslocamento', 'pausada'].includes(a.ordens_servico?.status) : fSit === 'concluida' ? a.ordens_servico?.status === 'concluida' : a.ordens_servico?.status === 'agendada')));
  const porDia2 = new Map<string, any[]>(); filtrada.forEach((a: any) => { const k = diaDe(a.inicio); porDia2.set(k, [...(porDia2.get(k) ?? []), a]); });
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

      {ag.isLoading ? <EsqueletoCartoesOs quantidade={2} /> : ag.error && !ag.data ? <EstadoLista testID="ag-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => ag.refetch()} /> : <>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Seletor rotulo="Prioridade" opcoes={[{ id: 'baixa', rotulo: 'Baixa' }, { id: 'normal', rotulo: 'Normal' }, { id: 'alta', rotulo: 'Alta' }, { id: 'urgente', rotulo: 'Urgente' }]} valor={fPrio} onChange={(v) => setFPrio((v as string) || null)} testID="agenda-prio" /></View>
          <View style={{ flex: 1 }}><Seletor rotulo="Situação" opcoes={[{ id: 'agendada', rotulo: 'Agendada' }, { id: 'andamento', rotulo: 'Em andamento' }, { id: 'atrasado', rotulo: 'Atrasado' }, { id: 'concluida', rotulo: 'Concluída' }]} valor={fSit} onChange={(v) => setFSit((v as string) || null)} testID="agenda-sit" /></View>
        </View>
        {!(ag.data ?? []).length ? <EstadoLista testID="ag-vazio" icone="calendar-outline" titulo={visao === 'dia' ? 'Nenhum atendimento agendado para esta data' : 'Nenhum atendimento agendado neste período'} texto="Seus próximos atendimentos aparecerão aqui." />
          : !filtrada.length ? <EstadoLista testID="ag-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente remover os filtros selecionados." acao="Limpar filtros" onAcao={() => { setFPrio(null); setFSit(null); }} />
          : [...porDia2.entries()].map(([k, lista]) => (
          <View key={k} style={{ gap: 8 }}>
            {visao !== 'dia' ? <Texto style={{ fontWeight: '800' }}>{dataBR(k)} · {lista.length} atendimento(s)</Texto> : null}
            {lista.map((a) => {
              const os: any = a.ordens_servico; const st = os?.status ?? 'agendada'; const c = corStatus(st); const sit = situacao(a); const pr = os?.prioridade;
              return (
                <CartaoPadrao key={a.id} testID={`ag-card-${a.id}`} onPress={() => router.push(`/os/${a.os_id}`)}
                  topoEsq={<View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}><Pilula rotulo={ROTULO_STATUS[st as StatusOs] ?? st} cor={c.cor} fundo={c.fundo} icone={c.icone} />{pr === 'alta' || pr === 'urgente' ? <Pilula rotulo={pr === 'urgente' ? 'Urgente' : 'Alta'} cor={pr === 'urgente' ? '#DC2626' : '#C2410C'} fundo={pr === 'urgente' ? '#DC26261F' : '#EA580C1F'} /> : null}{sit === 'atrasado' ? <Pilula rotulo="Atrasado" cor="#DC2626" fundo="#DC26261F" icone="alert-circle-outline" /> : sit === 'breve' ? <Pilula rotulo="Começa em breve" cor="#A16207" fundo="#EAB3081F" icone="time-outline" /> : null}</View>}
                  topoDir={<Texto style={{ fontWeight: '800' }}>{hhmm(a.inicio)}–{hhmm(a.fim)}</Texto>}
                  titulo={`O.S. Nº ${String(os?.numero ?? '').padStart(6, '0')}`}
                  campos={[{ rotulo: 'Cliente', valor: os?.clientes?.nome }, { rotulo: 'Equipamento', valor: os?.equipamentos?.nome }, { rotulo: 'Tipo de atendimento', valor: os?.tipos_atendimento?.nome }, { rotulo: 'Responsável', valor: nomeEqA(a.tecnico_id) }]}
                  rodapeEsq={<BotaoCartao principal rotulo="Abrir O.S." icone="document-text-outline" onPress={() => router.push(`/os/${a.os_id}`)} />}
                  rodapeDir={pode('os.criar') ? <BotaoCartao rotulo="Cancelar horário" icone="close-circle-outline" onPress={() => cancelar.mutate(a.id)} /> : undefined} />);
            })}
          </View>))}
      </>}
    </Tela>
  );
}
