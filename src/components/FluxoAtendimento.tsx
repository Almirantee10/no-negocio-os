import { CampoData } from './CampoData';
import { useNomesEquipe } from '../lib/queries/equipe';
import React, { useEffect, useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import type { useOs } from '../lib/queries/os';
import { useOsMutations } from '../lib/queries/os';
import { useSessao } from '../lib/queries/sessao';
import { ROTULO_STATUS, proximosStatus, type StatusOs } from '../lib/os';
import { ETAPAS, aplicarCobrancaAuto, bloqueioAvanco, decorridoSeg, horasEfetivasSeg, valorMaoObra, kmTotal, formatDuracao, formatDuracaoCurta, situacaoEtapas, tempoTrabalhadoSeg, type EntradaFluxo } from '../lib/fluxo';
import { ResumoFinanceiro } from './ResumoFinanceiro';
import { resumoFinanceiro } from '../lib/resumoFinanceiro';
import { gerarPdf } from '../lib/pdf';
import { Linking } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { formatBRL, parseBRL, totalItens, type Item } from '../lib/money';
import { FORMAS } from './Recebimento';
import { formasAtivas } from '../lib/formasPagamento';
import { SeletorItens } from './SeletorItens';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { AcoesPdf } from './AcoesPdf';
import { AntesDepois, FotosFase } from './FotosFase';
import { Seletor } from './Seletor';
import { usaHorasKm } from '../lib/tiposNegocio';
import { RecebimentoInterno } from './RecebimentoInterno';
import { Diagnostico } from './Diagnostico';
import { Qualidade } from './Qualidade';
import { DeslocamentoKm, EditorHoras, EditorPausa, OPCOES_HORAS, fmtHoras } from './HorasKm';
import { Stepper } from './Stepper';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo } from './ui';

export type Campos = { diagnostico: string; servico: string; relatorio: string; recomendacoes: string; km: string; deslocamento_min: string; garantia_dias: string; condicoes_pagamento: string; defeito: string; pecas_trocadas: string; materiais_usados: string; obs_tecnicas: string; servicos_adicionais: string; obs_iniciais: string };
type Dados = NonNullable<ReturnType<typeof useOs>['data']>;
type Props = {
  data: Dados; campos: Campos; editar: (p: Partial<Campos>) => void; itens: Item[]; setItens: (i: Item[]) => void; desconto: string; setDesconto: (s: string) => void;
  salvando: boolean; salvoEm: Date | null; venc: string; setVenc: (s: string) => void; parcelas: string; setParcelas: (s: string) => void; forma: string; setForma: (s: string) => void;
  onFinalizar: () => void; finalizando: boolean; run: (fn: () => Promise<unknown>, ok?: string) => Promise<void>;
};
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'medium' }) : '—');
const hora = (iso: string | null) => (iso ? new Date(iso).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : '—');

function useAgora(ativo: boolean) { const [n, setN] = useState(Date.now()); useEffect(() => { if (!ativo) return; const h = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(h); }, [ativo]); return n; }

async function pegarLocal(): Promise<{ lat: number; lng: number } | null> {
  try {
    const p = await Location.requestForegroundPermissionsAsync(); if (!p.granted) return null;
    const pos = await Promise.race([Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }), new Promise<null>((r) => setTimeout(() => r(null), 8000))]);
    return pos ? { lat: pos.coords.latitude, lng: pos.coords.longitude } : null;
  } catch { return null; }
}

function BarraTempo({ os, onPausar, onRetomar, ocupado }: { os: Dados['os']; onPausar: (motivo: string) => void; onRetomar: () => void; ocupado: boolean }) {
  const agora = useAgora(!os.encerrado_em && !os.pausado_em);
  const seg = tempoTrabalhadoSeg(os, agora); const pausado = !!os.pausado_em;
  const [motivando, setMotivando] = useState(false); const [motivo, setMotivo] = useState('');
  return (
    <Cartao testID="barra-tempo">
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <View><Texto muted>{pausado ? 'Atendimento pausado' : 'Tempo trabalhado'}</Texto><Texto style={{ fontSize: 28, fontWeight: '800' }} testID="cronometro">{formatDuracao(seg)}</Texto></View>
        {pausado ? <Botao titulo="Retomar atendimento" variante="secundario" onPress={onRetomar} carregando={ocupado} />
          : !motivando ? <Botao titulo="Pausar atendimento" variante="secundario" onPress={() => setMotivando(true)} carregando={ocupado} /> : null}
      </View>
      {motivando && !pausado ? <View style={{ gap: 6 }}>
        <Campo rotulo="Motivo da pausa (opcional)" value={motivo} onChangeText={setMotivo} testID="motivo-pausa" />
        <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setMotivando(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar pausa" onPress={() => { onPausar(motivo); setMotivando(false); setMotivo(''); }} carregando={ocupado} style={{ flex: 2 }} testID="confirmar-pausa" /></View>
      </View> : null}
    </Cartao>
  );
}

export function FluxoAtendimento(p: Props) {
  const { data, campos, editar, itens, setItens, desconto, setDesconto } = p; const { os, midias, pausas, ajustes } = data;
  const m = useOsMutations(); const { empresa, pode, session } = useSessao();
  const [etapa, setEtapaS] = useState<number>(os.usa_fluxo || os.etapa_atual > 1 ? Math.min(9, Math.max(1, os.etapa_atual)) : 1);
  const [aviso, setAviso] = useState<string | null>(null); const [usarLoc, setUsarLoc] = useState(true);
  const [ajusteCampo, setAjusteCampo] = useState<'iniciado_em' | 'encerrado_em' | null>(null); const [ajusteVal, setAjusteVal] = useState(''); const [ajusteJust, setAjusteJust] = useState('');
  const [modoLocal, setModoLocal] = useState(os.modo_horas); const [editandoHoras, setEditandoHoras] = useState(false); const [editPausa, setEditPausa] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ trabalhado_seg: number; pausa_seg: number } | null>(null);

  const entrada: EntradaFluxo = {
    modo_horas: os.modo_horas, etapa, usa_fluxo: os.usa_fluxo, encerrado_em: os.encerrado_em, concluida: os.status === 'concluida', diagnostico: campos.diagnostico, servico: campos.servico,
    assinatura_cliente: !!os.assinatura_cliente_path, assinatura_tecnico: !!os.assinatura_tecnico_path,
    fotos_antes: midias.filter((x) => x.fase === 'antes' && x.tipo === 'foto').length, fotos_depois: midias.filter((x) => x.fase === 'depois' && x.tipo === 'foto').length,
    fotos_obrigatorias: !!(empresa as any)?.fotos_obrigatorias,
  };
  const situ = situacaoEtapas(entrada);
  const ir = (n: number) => {
    const b = bloqueioAvanco(entrada, n); if (b) return setAviso(b);
    setAviso(null); setEtapaS(n); m.etapa.mutate({ id: os.id, etapa: n });
  };
  const tempoSeg = tempoTrabalhadoSeg(os, Date.now());
  const efSeg = horasEfetivasSeg(os, Date.now()); const horasFinais = (os.encerrado_em || os.modo_horas === 'manual_total') ? efSeg : null;
  const kmSoma = kmTotal(data.deslocamentos); const emp: any = empresa;
  const cobrarHora = os.cobrar_hora ?? (os.orcamento_id ? false : !!emp?.cobranca_hora_auto); const cobrarKm = os.cobrar_km ?? (os.orcamento_id ? false : !!emp?.cobranca_km_auto);
  const vHora = os.valor_hora ?? emp?.valor_hora_padrao ?? null; const vKm = os.valor_km ?? emp?.valor_km_padrao ?? null;
  const podeEditarHoras = pode('config.editar') || (pode('os.editar') && (emp?.permite_editar_horas ?? true));
  useEffect(() => {
    if (os.status === 'concluida' || os.status === 'cancelada') return;
    const novos = aplicarCobrancaAuto(itens, { horasSeg: horasFinais, valorHora: vHora != null ? Number(vHora) : null, cobrarHora, km: kmSoma, valorKm: vKm != null ? Number(vKm) : null, cobrarKm }, (i) => ({ ...i, custo_unit: 0 } as Item));
    const sig = (l: Item[]) => JSON.stringify(l.map((i) => [i.descricao, i.qtd, i.valor_unit]));
    if (sig(novos) !== sig(itens)) setItens(novos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horasFinais, vHora, vKm, cobrarHora, cobrarKm, kmSoma, itens.length]);
  const tema = useTheme();
  const t = totalItens(itens, parseBRL(desconto));
  const resumoFin = resumoFinanceiro(itens, parseBRL(desconto), { tipoNegocio: os.tipo_negocio, modalidade: os.modalidade }); const [previa, setPrevia] = useState(false); const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  async function verPrevia() { setErroPrevia(null); setPrevia(true); try { const { url } = await gerarPdf('os', os.id); await Linking.openURL(url); } catch (e: any) { setErroPrevia(e.message ?? 'Não foi possível gerar a prévia.'); } finally { setPrevia(false); } }
  const nomeTec = useNomesEquipe(); const tecnico = os.tecnico_id === session?.user.id ? 'Você' : (nomeTec(os.tecnico_id) ?? empresa?.responsavel ?? '—');
  const end = data.endereco ? [data.endereco.logradouro, data.endereco.numero, data.endereco.complemento, data.endereco.bairro, [data.endereco.cidade, data.endereco.uf].filter(Boolean).join('/')].filter(Boolean).join(', ') : null;
  const eq = os.equipamentos ? `${os.equipamentos.nome} ${os.equipamentos.marca ?? ''} ${os.equipamentos.modelo ?? ''}`.trim() : null;
  const pendencias: string[] = [];
  if (os.usa_fluxo) {
    if (os.modo_horas === 'automatico' && os.iniciado_em && !os.encerrado_em) pendencias.push('Encerrar o atendimento (cronômetro em andamento)');
    if (!campos.diagnostico.trim()) pendencias.push('Diagnóstico técnico'); if (!campos.servico.trim()) pendencias.push('Serviços realizados');
    if (entrada.fotos_obrigatorias && !entrada.fotos_antes) pendencias.push('Fotos antes do serviço'); if (entrada.fotos_obrigatorias && !entrada.fotos_depois) pendencias.push('Fotos depois do serviço');
    if (!os.assinatura_cliente_path) pendencias.push('Assinatura do cliente'); if (!os.assinatura_tecnico_path) pendencias.push('Assinatura do técnico');
  } else pendencias.push('Iniciar o atendimento');

  async function iniciar() {
    await p.run(async () => {
      const loc = usarLoc ? await pegarLocal() : null;
      await m.iniciar.mutateAsync({ id: os.id, lat: loc?.lat, lng: loc?.lng }); setEtapaS(3); m.etapa.mutate({ id: os.id, etapa: 3 });
    }, 'Atendimento iniciado.');
  }
  async function encerrar() {
    await p.run(async () => { const r = await m.encerrar.mutateAsync(os.id); setResumo(r); setEtapaS(6); }, 'Atendimento encerrado.');
  }
  async function confirmarAjuste() {
    if (!ajusteCampo) return; const d = new Date(ajusteVal.trim().replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return setAviso('Informe a data e hora no formato AAAA-MM-DD HH:MM.');
    await p.run(async () => { await m.ajustarTempo.mutateAsync({ id: os.id, campo: ajusteCampo, novo: d.toISOString(), justificativa: ajusteJust }); setAjusteCampo(null); setAjusteVal(''); setAjusteJust(''); }, 'Horário corrigido e registrado no histórico.');
  }
  const iniciaEdicao = (campo: 'iniciado_em' | 'encerrado_em') => { const d = new Date(os[campo] ?? Date.now()); const pad = (n: number) => String(n).padStart(2, '0'); setAjusteCampo(campo); setAjusteVal(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`); };

  const nav = (
    <View style={{ flexDirection: 'row', gap: 8 }}>
      {etapa > 1 ? <Botao titulo="Voltar" variante="secundario" onPress={() => ir(etapa - 1)} style={{ flex: 1 }} /> : null}
      {etapa < 9 ? <Botao titulo="Continuar" onPress={() => ir(etapa + 1)} style={{ flex: 2 }} testID="continuar" /> : null}
    </View>
  );
  const ajusteForm = ajusteCampo ? (
    <Cartao>
      <Texto style={{ fontWeight: '700' }}>Corrigir {ajusteCampo === 'iniciado_em' ? 'horário de início' : 'horário de término'}</Texto>
      <Campo rotulo="Novo horário (AAAA-MM-DD HH:MM)" value={ajusteVal} onChangeText={setAjusteVal} testID="ajuste-valor" />
      <Campo rotulo="Justificativa (obrigatória)" value={ajusteJust} onChangeText={setAjusteJust} multiline testID="ajuste-justificativa" />
      <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setAjusteCampo(null)} style={{ flex: 1 }} /><Botao titulo="Salvar correção" onPress={confirmarAjuste} carregando={m.ajustarTempo.isPending} style={{ flex: 1 }} /></View>
    </Cartao>) : null;
  const historicoAjustes = ajustes.length ? <View style={{ gap: 2 }}><Texto style={{ fontWeight: '700' }}>Histórico de correções de horário</Texto>{ajustes.map((a) => <Texto key={a.id} muted>{fmt(a.em)} · {a.campo === 'iniciado_em' ? 'início' : 'término'}: {fmt(a.antes)} → {fmt(a.depois)} — {a.justificativa}</Texto>)}</View> : null;
  const quem = (u: string | null) => (u && u === session?.user.id ? 'Você' : 'Outro usuário');
  const eventos: { em: string; t: string }[] = [];
  if (os.iniciado_em && os.modo_horas === 'automatico') eventos.push({ em: os.iniciado_em, t: 'Atendimento iniciado' });
  for (const x of pausas) { eventos.push({ em: x.inicio, t: `Pausa${x.motivo ? ` (${x.motivo})` : ''} · ${quem(x.user_id)}` }); if (x.fim) eventos.push({ em: x.fim, t: 'Atendimento retomado' }); }
  if (os.encerrado_em) eventos.push({ em: os.encerrado_em, t: 'Atendimento encerrado' });
  for (const a of data.alteracoes) eventos.push({ em: a.em, t: `Alteração manual de ${({ iniciado_em: 'início', encerrado_em: 'término', pausa_total_seg: 'pausas (s)', horas_trabalhadas_seg: 'horas trabalhadas (s)', modo_horas: 'controle de horas', pausa: 'pausa' } as Record<string, string>)[a.campo] ?? a.campo}: ${a.antes ?? '—'} → ${a.depois ?? '—'}${a.justificativa ? ` · ${a.justificativa}` : ''} · ${quem(a.user_id)}` });
  eventos.sort((x, y) => new Date(x.em).getTime() - new Date(y.em).getTime());
  const linhaDoTempo = eventos.length ? <Cartao testID="linha-do-tempo"><Texto style={{ fontWeight: '800' }}>Linha do tempo do atendimento</Texto>{eventos.map((e, i) => <Texto key={i} muted>{fmt(e.em)} · {e.t}</Texto>)}</Cartao> : null;
  const emAndamento = os.usa_fluxo && os.modo_horas === 'automatico' && !!os.iniciado_em && !os.encerrado_em && etapa >= 2 && etapa <= 6;

  return (
    <View style={{ gap: 12 }}>
      <Stepper etapa={etapa} situacoes={situ} onIr={ir} />
      {aviso ? <Erro mensagem={aviso} /> : null}
      <Texto muted style={{ fontSize: 12 }}>{p.salvando ? 'Salvando…' : p.salvoEm ? `Salvo automaticamente às ${p.salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}` : 'As alterações são salvas automaticamente.'}</Texto>
      {emAndamento ? <BarraTempo os={os} ocupado={m.pausar.isPending || m.retomar.isPending} onPausar={(motivo) => p.run(() => m.pausar.mutateAsync({ id: os.id, motivo }), 'Atendimento pausado.')} onRetomar={() => p.run(() => m.retomar.mutateAsync(os.id), 'Atendimento retomado.')} /> : null}

      {etapa === 1 ? <>
        <Titulo>1. Identificação do atendimento</Titulo>
        <Cartao>
          <Texto style={{ fontWeight: '800', fontSize: 18 }}>O.S. #{os.numero}</Texto>
          <Texto>Cliente: {os.clientes.nome}</Texto>
          <Texto>Equipamento: {eq ?? '—'}</Texto>
          <Texto>Técnico responsável: {tecnico}</Texto>
          <Texto>Endereço: {end ?? '—'}</Texto>
          <Texto>Tipo de serviço: {data.tipo ?? '—'}</Texto>
          <Texto>Solicitação: {os.descricao ?? '—'}</Texto>
          {os.defeito ? <Texto muted>Defeito informado: {os.defeito}</Texto> : null}
        </Cartao>
        {os.tipo_negocio === 'interna' ? <RecebimentoInterno os={os as any} empresaNome={emp?.nome ?? ''} equipamento={eq ?? 'equipamento'} editavel={os.status !== 'concluida' && os.status !== 'cancelada'} /> : null}
        <Campo rotulo="Observações iniciais" value={campos.obs_iniciais} onChangeText={(v) => editar({ obs_iniciais: v })} multiline testID="obs-iniciais" />
        {nav}
      </> : null}

      {etapa === 2 ? <>
        <Titulo>2. Início do atendimento</Titulo>
        {!os.usa_fluxo && !usaHorasKm(os.tipo_negocio) ? <>
          <Texto muted>Assistência técnica interna: não há cronômetro, horas nem quilometragem. O reparo é cobrado por mão de obra e peças.</Texto>
          <Botao titulo="Iniciar reparo" onPress={() => m.definirHoras.mutate({ id: os.id, modo: 'sem' })} carregando={m.definirHoras.isPending} style={{ minHeight: 64 }} testID="iniciar-reparo" />
          {nav}
        </> : !os.usa_fluxo ? <>
          <Seletor rotulo="Controle de horas" titulo="Controle de horas" opcoes={OPCOES_HORAS} valor={modoLocal} onChange={(v) => v && setModoLocal(v as typeof os.modo_horas)} testID="sel-modo-horas-inicial" />
          {modoLocal === 'automatico' ? <>
            <Texto muted>Ao iniciar, registramos a data e a hora, a O.S. passa para "Em atendimento" e o contador começa. Ele continua correndo mesmo com o app fechado ou o celular bloqueado.</Texto>
            <Chip rotulo={usarLoc ? '✔ Registrar minha localização (o aparelho pede autorização)' : 'Não registrar localização'} ativo={usarLoc} onPress={() => setUsarLoc(!usarLoc)} />
            <Botao titulo="Iniciar atendimento" onPress={iniciar} carregando={m.iniciar.isPending} style={{ minHeight: 64 }} testID="iniciar-atendimento" />
          </> : <EditorHoras key={modoLocal} os={os} pausas={pausas} modoInicial={modoLocal} onFeito={() => { setEtapaS(3); m.etapa.mutate({ id: os.id, etapa: 3 }); }} />}
          {nav}
        </> : <>
          <Cartao testID="resumo-inicio">
            <Texto style={{ fontWeight: '700' }}>{OPCOES_HORAS.find((o) => o.id === os.modo_horas)?.rotulo}</Texto>
            {os.modo_horas === 'sem' ? <Texto muted>Sem registro de horas nesta O.S.</Texto> : null}
            {os.modo_horas === 'manual_total' ? <Texto>Horas informadas: {os.horas_manual_seg != null ? fmtHoras(os.horas_manual_seg) : '—'}</Texto> : null}
            {os.modo_horas !== 'sem' && os.modo_horas !== 'manual_total' ? <>
              <Texto>Iniciado em {fmt(os.iniciado_em)}</Texto>
              <Texto muted>{os.loc_inicio ? `Localização registrada (${os.loc_inicio.lat.toFixed(5)}, ${os.loc_inicio.lng.toFixed(5)})` : 'Localização não registrada'}</Texto>
              {os.modo_horas === 'automatico' ? <Botao titulo="Corrigir horário de início" variante="secundario" onPress={() => iniciaEdicao('iniciado_em')} style={{ minHeight: 44, marginTop: 6 }} /> : null}
            </> : null}
            {podeEditarHoras ? <Botao titulo="Editar horas" variante="secundario" onPress={() => setEditandoHoras(true)} style={{ minHeight: 44, marginTop: 6 }} testID="editar-horas" /> : null}
            {os.modo_horas === 'automatico' && !os.iniciado_em ? <Botao titulo="Iniciar atendimento" onPress={iniciar} carregando={m.iniciar.isPending} testID="iniciar-atendimento" /> : null}
          </Cartao>
          {editandoHoras ? <EditorHoras os={os} pausas={pausas} modoInicial={os.modo_horas} onFeito={() => setEditandoHoras(false)} onCancelar={() => setEditandoHoras(false)} /> : null}
          {ajusteForm}{historicoAjustes}{nav}
        </>}
        {!['aguardando_finalizacao'].includes(os.status) ? <><Seletor rotulo="Outras situações" titulo="Alterar status" placeholder="Alterar status da O.S." valor={null} opcoes={proximosStatus(os.status).filter((s) => !['concluida', 'aguardando_finalizacao', 'em_atendimento', 'pausada'].includes(s)).map((s) => ({ id: s, rotulo: ROTULO_STATUS[s] }))} onChange={(s) => { if (s) p.run(() => m.status.mutateAsync({ id: os.id, para: s as StatusOs }), `Status: ${ROTULO_STATUS[s as StatusOs]}`); }} testID="sel-status" /></> : null}
      </> : null}

      {etapa === 3 ? <><Titulo>{os.tipo_negocio === 'interna' ? '3. Fotos de recebimento' : '3. Fotos antes do serviço'}</Titulo><Texto muted>{os.tipo_negocio === 'interna' ? 'Registre o estado do aparelho na entrada; cada foto guarda data e hora.' : 'Registre as condições iniciais do equipamento.'}{entrada.fotos_obrigatorias ? ' (Obrigatório nesta empresa.)' : ''}</Texto><FotosFase osId={os.id} fase="antes" midias={midias} editavel />{nav}</> : null}

      {etapa === 4 ? <>
        <Titulo>4. Diagnóstico e execução</Titulo>
        {os.tipo_negocio === 'interna' ? <Diagnostico os={os as any} cliente={os.clientes.nome} editavel={os.status !== 'concluida' && os.status !== 'cancelada'} /> : null}
        <Texto muted>Preencha por texto. O preenchimento por áudio com IA ainda não está ativo.</Texto>
        <Campo rotulo="Defeito encontrado" value={campos.defeito} onChangeText={(v) => editar({ defeito: v })} multiline testID="f-defeito" />
        <Campo rotulo="Diagnóstico técnico *" value={campos.diagnostico} onChangeText={(v) => editar({ diagnostico: v })} multiline testID="f-diagnostico" />
        <Campo rotulo="Serviços realizados *" value={campos.servico} onChangeText={(v) => editar({ servico: v })} multiline testID="f-servico" />
        <Campo rotulo="Peças substituídas" value={campos.pecas_trocadas} onChangeText={(v) => editar({ pecas_trocadas: v })} multiline />
        <Campo rotulo="Materiais utilizados" value={campos.materiais_usados} onChangeText={(v) => editar({ materiais_usados: v })} multiline />
        <Campo rotulo="Observações técnicas" value={campos.obs_tecnicas} onChangeText={(v) => editar({ obs_tecnicas: v })} multiline />
        <Campo rotulo="Recomendações ao cliente" value={campos.recomendacoes} onChangeText={(v) => editar({ recomendacoes: v })} multiline />
        <Campo rotulo="Serviços adicionais identificados" value={campos.servicos_adicionais} onChangeText={(v) => editar({ servicos_adicionais: v })} multiline />
        <Campo rotulo="Relatório técnico" value={campos.relatorio} onChangeText={(v) => editar({ relatorio: v })} multiline testID="os-relatorio" />
        {usaHorasKm(os.tipo_negocio) ? <>
        <Campo rotulo="Deslocamento (min)" value={campos.deslocamento_min} onChangeText={(v) => editar({ deslocamento_min: v })} keyboardType="number-pad" />
        <DeslocamentoKm os={os} deslocamentos={data.deslocamentos} empresaId={empresa!.id} />
        </> : null}
        <Campo rotulo="Garantia (dias)" value={campos.garantia_dias} onChangeText={(v) => editar({ garantia_dias: v })} keyboardType="number-pad" />
        <Titulo>Valores</Titulo>
        <SeletorItens itens={itens} onChange={setItens} />
        {pode('desconto.conceder') ? <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" /> : null}
        <Cartao><Texto muted>Subtotal {formatBRL(t.subtotal)}</Texto><Texto style={{ fontWeight: '800', fontSize: 20 }}>Total {formatBRL(t.total)}</Texto>{pode('financeiro.ver') ? <Texto muted>Custo interno {formatBRL(t.custo)} · Margem estimada {formatBRL(t.margem)}</Texto> : null}</Cartao>
        {nav}
      </> : null}

      {etapa === 5 ? <><Titulo>5. Fotos depois do serviço</Titulo><FotosFase osId={os.id} fase="depois" midias={midias} editavel /><Titulo>Antes e depois</Titulo><AntesDepois midias={midias} />{nav}</> : null}

      {etapa === 6 ? <>
        <Titulo>6. Encerramento do atendimento</Titulo>
        {!os.usa_fluxo ? <Erro mensagem="Inicie o atendimento (etapa 2) antes de encerrar." /> : null}
        {os.usa_fluxo && os.modo_horas === 'automatico' && os.iniciado_em && !os.encerrado_em ? <>
          <Texto muted>Ao encerrar, registramos o horário de término, calculamos o tempo trabalhado (descontando as pausas) e a O.S. passa para "Aguardando finalização". Pode encerrar mesmo com o atendimento pausado.</Texto>
          <Botao titulo="Encerrar atendimento" onPress={encerrar} carregando={m.encerrar.isPending} style={{ minHeight: 64 }} testID="encerrar-atendimento" />
        </> : null}
        {os.usa_fluxo && os.modo_horas === 'sem' ? <Cartao testID="resumo-horas"><Texto style={{ fontWeight: '800' }}>{usaHorasKm(os.tipo_negocio) ? 'Sem controle de horas' : 'Reparo em andamento'}</Texto><Texto muted>Nenhuma hora será registrada nesta O.S. Você pode seguir para a revisão.</Texto>{podeEditarHoras ? <Botao titulo="Editar horas" variante="secundario" onPress={() => setEditandoHoras(true)} style={{ minHeight: 44 }} /> : null}</Cartao> : null}
        {(os.encerrado_em || os.modo_horas === 'manual_total') && os.modo_horas !== 'sem' ? <Cartao testID="resumo-horas">
          <Texto style={{ fontWeight: '800' }}>Resumo das horas trabalhadas</Texto>
          {os.modo_horas !== 'manual_total' ? <>
            <Texto>Início: {fmt(os.iniciado_em)}</Texto><Texto>Término: {fmt(os.encerrado_em)}</Texto>
            <Texto>Tempo total decorrido: {formatDuracao(decorridoSeg(os, Date.now()) ?? 0)}</Texto>
            <Texto>Pausas: {pausas.length} · {formatDuracaoCurta(resumo?.pausa_seg ?? os.pausa_total_seg)}</Texto>
          </> : <Texto muted>Horas informadas manualmente.</Texto>}
          <Texto style={{ fontWeight: '800', fontSize: 20 }} testID="total-trabalhado">Total trabalhado: {formatDuracao(resumo?.trabalhado_seg ?? efSeg ?? 0)}{efSeg ? ` (${(Math.round(efSeg / 36) / 100).toLocaleString('pt-BR')} h)` : ''}</Texto>
          {vHora && efSeg ? <Texto muted>Mão de obra: {formatBRL(valorMaoObra(efSeg, Number(vHora)))} (hora técnica {formatBRL(Number(vHora))})</Texto> : null}
          {pausas.map((x) => <View key={x.id} style={{ gap: 4 }}><Texto muted>Pausa {hora(x.inicio)} → {hora(x.fim)}{x.motivo ? ` · ${x.motivo}` : ''}</Texto>
            {podeEditarHoras && x.fim && editPausa !== x.id ? <Botao titulo="Editar pausa" variante="secundario" onPress={() => setEditPausa(x.id)} style={{ minHeight: 36 }} /> : null}
            {editPausa === x.id ? <EditorPausa pausa={x} exigeJust={emp?.exigir_justificativa ?? true} onFeito={() => setEditPausa(null)} /> : null}</View>)}
          <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
            {os.modo_horas !== 'manual_total' ? <><Botao titulo="Corrigir início" variante="secundario" onPress={() => iniciaEdicao('iniciado_em')} style={{ flex: 1, minHeight: 44 }} />
            <Botao titulo="Corrigir término" variante="secundario" onPress={() => iniciaEdicao('encerrado_em')} style={{ flex: 1, minHeight: 44 }} /></> : null}
            {podeEditarHoras ? <Botao titulo="Editar horas" variante="secundario" onPress={() => setEditandoHoras(true)} style={{ flex: 1, minHeight: 44 }} testID="editar-horas" /> : null}
          </View>
        </Cartao> : null}
        {editandoHoras ? <EditorHoras os={os} pausas={pausas} modoInicial={os.modo_horas} onFeito={() => setEditandoHoras(false)} onCancelar={() => setEditandoHoras(false)} /> : null}
        {ajusteForm}{historicoAjustes}
        {linhaDoTempo}
        {nav}
      </> : null}

      {etapa === 7 ? <>
        <Titulo>7. Revisão da ordem de serviço</Titulo>
        <Cartao testID="revisao">
          <Texto style={{ fontWeight: '800' }}>O.S. #{os.numero} — {os.clientes.nome}</Texto>
          <Texto muted>Equipamento: {eq ?? '—'}</Texto><Texto muted>Técnico: {tecnico}</Texto>
          {os.iniciado_em && os.modo_horas !== 'manual_total' ? <Texto muted>Início: {fmt(os.iniciado_em)} · Término: {fmt(os.encerrado_em)}</Texto> : null}
          {efSeg != null ? <Texto style={{ fontWeight: '700' }}>Tempo total trabalhado: {formatDuracao(efSeg)}</Texto> : <Texto muted>Horas não registradas.</Texto>}{kmSoma > 0 && os.modo_km !== 'sem' ? <Texto muted>Quilometragem: {kmSoma.toLocaleString('pt-BR')} km</Texto> : null}
        </Cartao>
        <Cartao>
          <Texto style={{ fontWeight: '700' }}>Diagnóstico</Texto><Texto>{campos.diagnostico || '—'}</Texto>
          <Texto style={{ fontWeight: '700' }}>Serviços realizados</Texto><Texto>{campos.servico || '—'}</Texto>
          <Texto style={{ fontWeight: '700' }}>Peças e materiais</Texto><Texto>{[campos.pecas_trocadas, campos.materiais_usados].filter(Boolean).join(' · ') || '—'}</Texto>
          <Texto style={{ fontWeight: '700' }}>Recomendações</Texto><Texto>{campos.recomendacoes || '—'}</Texto>
          <Texto style={{ fontWeight: '700' }}>Garantia</Texto><Texto>{campos.garantia_dias ? `${campos.garantia_dias} dias` : '—'}</Texto>
          <Botao titulo="Corrigir diagnóstico e serviços" variante="secundario" onPress={() => ir(4)} style={{ minHeight: 44, marginTop: 6 }} />
        </Cartao>
        <Titulo>Fotos antes e depois</Titulo><AntesDepois midias={midias} />
        <ResumoFinanceiro resumo={resumoFin} />
        {nav}
      </> : null}

      {etapa === 8 ? <>
        <Titulo>8. Assinaturas</Titulo>
        <Texto muted>Cada assinatura abre em tela cheia. Cliente e técnico assinam em separado.</Texto>
        <AssinaturaCanvas titulo="Assinatura do cliente" assinada={!!os.assinatura_cliente_path} carregando={m.assinatura.isPending} onSalvar={(svg) => p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'cliente', svg }), 'Assinatura do cliente salva.')} />
        {os.assinatura_cliente_em ? <Texto muted>Cliente assinou em {fmt(os.assinatura_cliente_em)}</Texto> : null}
        <AssinaturaCanvas titulo="Assinatura do técnico" assinada={!!os.assinatura_tecnico_path} carregando={m.assinatura.isPending} onSalvar={(svg) => p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'tecnico', svg }), 'Assinatura do técnico salva.')} />
        {os.assinatura_tecnico_em ? <Texto muted>Técnico assinou em {fmt(os.assinatura_tecnico_em)}</Texto> : null}
        {os.assinatura_cliente_path && os.assinatura_tecnico_path ? <><Texto style={{ fontWeight: '700' }}>Conferir o documento</Texto><AcoesPdf tipo="os" id={os.id} rotulo={`Ordem de serviço #${os.numero} - ${empresa?.nome ?? ''}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={os.numero} empresa={empresa?.nome} /></> : null}
        {nav}
      </> : null}

      {etapa === 9 ? <>
        <Titulo>9. Finalização</Titulo>
        {pendencias.length ? <Cartao testID="pendencias"><Texto style={{ fontWeight: '800', color: tema.danger }}>Pendências obrigatórias</Texto>{pendencias.map((x) => <Texto key={x} style={{ color: tema.danger }}>• {x}</Texto>)}</Cartao> : <Sucesso mensagem="Tudo certo para finalizar." />}
        <ResumoFinanceiro resumo={resumoFin} />
        {os.tipo_negocio === 'interna' ? <Qualidade osId={os.id} /> : null}
        {pode('desconto.conceder') ? <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" testID="final-desconto" /> : null}
        <Texto muted>Confira os valores. Para alterar serviços, peças, horas ou km, use "Editar valores". Ao finalizar, a O.S. é concluída e a conta a receber é gerada (como pendente: o recebimento só conta quando o pagamento for registrado).</Texto>
        <Botao titulo="Editar valores" variante="secundario" onPress={() => ir(4)} testID="editar-valores" icone="create-outline" />
        <Botao titulo="Visualizar prévia do PDF" variante="secundario" onPress={verPrevia} carregando={previa} testID="previa-pdf" icone="document-text-outline" />
        {erroPrevia ? <Erro mensagem={erroPrevia} /> : null}
        <CampoData rotulo="Primeiro vencimento (AAAA-MM-DD)" value={p.venc} onChangeText={p.setVenc} />
        <Campo rotulo="Número de parcelas" value={p.parcelas} onChangeText={p.setParcelas} keyboardType="number-pad" />
        <Texto style={{ fontWeight: '700' }}>Forma de pagamento prevista</Texto>
        <Seletor rotulo="Forma de pagamento" opcoes={formasAtivas(FORMAS, (emp as any)?.formas_pagamento, p.forma).map(([i, n]) => ({ id: i, rotulo: n }))} valor={p.forma} onChange={(v) => p.setForma(v ?? 'pix')} />
        <Botao titulo="Finalizar O.S." onPress={p.onFinalizar} carregando={p.finalizando} desabilitado={pendencias.length > 0} />
        {nav}
      </> : null}
    </View>
  );
}
