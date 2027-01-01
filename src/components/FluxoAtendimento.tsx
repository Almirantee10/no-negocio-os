import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import { useQuery } from '@tanstack/react-query';
import { useAjustesFin } from '../lib/queries/os';
import { RelogioCircular } from './RelogioCircular';
import { expandirRelogioFlutuante } from './CronometroFlutuante';
import { MENU } from '../lib/menuCores';
import { CampoData } from './CampoData';
import { useNomesEquipe } from '../lib/queries/equipe';
import React, { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import * as Location from 'expo-location';
import type { useOs } from '../lib/queries/os';
import { useOsMutations, useTemposEquipe } from '../lib/queries/os';
import { useSessao } from '../lib/queries/sessao';
import { useEquipe } from '../lib/queries/equipe';
import { cpfValido } from '../lib/schemas/empresa';
import { ROTULO_STATUS, proximosStatus, type StatusOs } from '../lib/os';
import { segTempoTec, type TempoEquipe, type RegistroHora, type RegistroKm } from '../lib/fluxo';
import { ETAPAS, aplicarCobrancaAuto, cobrarAutoEfetivo, bloqueioAvanco, decorridoSeg, horasEfetivasSeg, valorMaoObra, kmTotal, formatDuracao, formatDuracaoCurta, situacaoEtapas, tempoTrabalhadoSeg, type EntradaFluxo } from '../lib/fluxo';
import { ResumoFinanceiro } from './ResumoFinanceiro';
import { resumoFinanceiro } from '../lib/resumoFinanceiro';
import { enviarPdfWhatsapp, gerarPdf, mensagemDocumento } from '../lib/pdf';
import { whatsappLink } from '../lib/schemas/cliente';
import { Linking } from 'react-native';
import { useTheme } from '../lib/useTheme';
import { formatBRL, parseBRL, totalItens, ajusteFinal, type Item } from '../lib/money';
import { FORMAS } from './Recebimento';
import { formasAtivas } from '../lib/formasPagamento';
import { SeletorItens } from './SeletorItens';
import { EtapaPagamento } from './EtapaPagamento';
import { validarPagamento, rotuloForma, rotuloCondicao, type CondPag } from '../lib/pagamento';
import { EtapaKmFinal, EtapaKmInicial } from './EtapasKm';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { AssinaturaRemota } from './AssinaturaRemota';
import { CartaoAssinatura } from './CartaoAssinatura';
import { OrcamentoOs } from './OrcamentoOs';
import { EtapaOrcamento, RefOrcamentoAprovado, useOrcamentoDaOs } from './EtapaOrcamento';
import { AcoesPdf } from './AcoesPdf';
import { AntesDepois, FotosFase } from './FotosFase';
import { AbaFotosOs, BotaoFotoAtendimento, CampoFotos } from './AbaFotosOs';
import { Seletor } from './Seletor';
import { CadastroOs } from './CadastroOs';
import { Icone } from './Icone';
import { permiteHoraCorrida } from '../lib/tiposNegocio';
import { usaHorasKm } from '../lib/tiposNegocio';
import { RecebimentoInterno } from './RecebimentoInterno';
import { ErroEtapa } from './ErroEtapa';
import { Diagnostico } from './Diagnostico';
import { Qualidade } from './Qualidade';
import { PainelKm, PainelHoras, PontoPendente, Folha } from './Apontar';
import { CampoUnitario, DeslocamentoKm, EditorHoras, EditorPausa, OPCOES_HORAS, fmtHoras } from './HorasKm';
import { ProntaRetirada } from './ProntaRetirada';
import { useRetiradaOs } from '../lib/queries/retiradaOs';
import { topicosDisponiveis, usaHoras as ctxHoras, usaKm as ctxKm, pendenciasFinalizacao, kmPendente, type TopicoId } from '../lib/topicos';
import { useLayout } from '../lib/useLayout';
import { corSobre } from '../lib/cores';
import { ehLinhaAuto } from '../lib/fluxo';
import { Ionicons } from '@expo/vector-icons';
import { Platform, Pressable, ScrollView, Text } from 'react-native';
import { estaOnline } from '../lib/outbox';
import { PendentesDaOs } from './PendentesEnvio';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo, rolarTelaAoTopo } from './ui';

export type Campos = { diagnostico: string; servico: string; relatorio: string; recomendacoes: string; km: string; deslocamento_min: string; garantia_dias: string; condicoes_pagamento: string; defeito: string; pecas_trocadas: string; materiais_usados: string; obs_tecnicas: string; servicos_adicionais: string; obs_iniciais: string };
type Dados = NonNullable<ReturnType<typeof useOs>['data']>;
type Props = {
  salvarAgora?: () => Promise<void>; data: Dados; campos: Campos; editar: (p: Partial<Campos>) => void; itens: Item[]; setItens: (i: Item[]) => void; desconto: string; setDesconto: (s: string) => void; negociado: string; setNegociado: (s: string) => void;
  salvando: boolean; salvoEm: Date | null; venc: string; setVenc: (s: string) => void; parcelas: string; setParcelas: (s: string) => void; forma: string; setForma: (s: string) => void; condicao: string; setCondicao: (s: string) => void; obsPag: string; setObsPag: (s: string) => void;
  onFinalizar: (ret?: { conferido: boolean }) => void; finalizando: boolean; run: (fn: () => Promise<unknown>, ok?: string) => Promise<void>;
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

// Técnicos adicionais: cada um com o seu cronômetro na mesma O.S.; as horas encerradas de todos entram no resumo e na cobrança.
function EquipeTempos({ os, tempos, nome, euId, valorHora, mut }: { os: Dados['os']; tempos: import('../lib/queries/os').TempoTec[]; nome: (id?: string | null) => string | null; euId?: string; valorHora: number | null; mut: ReturnType<typeof useOsMutations> }) {
  const [pausandoTec, setPausandoTec] = useState(false); const [motivoTec, setMotivoTec] = useState('');
  const rodando = tempos.some((t) => !t.encerrado_em && !t.pausado_em); const agora = useAgora(rodando); const [erro, setErro] = useState<string | null>(null);
  const meu = tempos.find((t) => t.tecnico_id === euId && !t.encerrado_em); const sou = os.tecnico_id === euId; const aberta = os.status !== 'concluida' && os.status !== 'cancelada';
  if (!tempos.length && (sou || !aberta)) return null;
  const rodar = async (f: () => Promise<any>) => { setErro(null); try { await f(); } catch (e: any) { setErro(e.message ?? 'Não foi possível concluir.'); } };
  return (
    <Cartao testID="equipe-tempos">
      <Texto style={{ fontWeight: '800' }}>Equipe neste atendimento</Texto>
      <Texto muted style={{ fontSize: 13 }}>Cada técnico tem o próprio cronômetro. As horas encerradas de todos são somadas na O.S.</Texto>
      {tempos.map((t) => { const seg = segTempoTec(t, agora); const eu = t.tecnico_id === euId;
        return (<View key={t.id} testID={`equipe-${t.tecnico_id}`} style={{ gap: 6, paddingVertical: 6 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Texto style={{ fontWeight: '700', flex: 1 }}>{eu ? 'Você' : (nome(t.tecnico_id) ?? 'Técnico')}</Texto>
            <Texto style={{ fontWeight: '800' }}>{formatDuracao(seg)}</Texto>
          </View>
          <Texto muted style={{ fontSize: 12 }}>{t.encerrado_em ? 'Encerrado' : t.pausado_em ? 'Pausado' : 'Em andamento'}{(t.valor_hora ?? valorHora) ? ` · R$ ${String(t.valor_hora ?? valorHora).replace('.', ',')}/h` : ''}</Texto>
          {eu && !t.encerrado_em ? <View style={{ flexDirection: 'row', gap: 8 }}>
            {t.pausado_em ? <Botao titulo="Retomar" icone="play" onPress={() => void rodar(() => mut.tecRetomar.mutateAsync(os.id))} style={{ flex: 1 }} testID="tec-retomar" /> : <Botao titulo="Pausar" variante="secundario" onPress={() => setPausandoTec(true)} style={{ flex: 1 }} testID="tec-pausar" />}
            <Botao titulo="Finalizar atendimento" icone="stop" variante="secundario" onPress={() => void rodar(() => mut.tecEncerrar.mutateAsync(os.id))} style={{ flex: 1 }} testID="tec-encerrar" />
          </View> : null}
          {eu && pausandoTec && !t.pausado_em && !t.encerrado_em ? <View style={{ gap: 6 }}>
            <Campo rotulo="Motivo da pausa" value={motivoTec} onChangeText={(v) => { setMotivoTec(v); setErro(null); }} placeholder="Ex.: almoço, aguardando peça…" testID="tec-motivo-pausa" />
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setPausandoTec(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar pausa" onPress={() => { if (!motivoTec.trim()) { setErro('Informe o motivo da pausa.'); return; } void rodar(async () => { await mut.tecPausar.mutateAsync({ id: os.id, motivo: motivoTec.trim() }); setPausandoTec(false); setMotivoTec(''); }); }} style={{ flex: 2 }} testID="tec-confirmar-pausa" /></View>
          </View> : null}
        </View>); })}
      {!sou && !meu && aberta && os.modalidade === 'hora_corrida' ? <Botao titulo="Iniciar meu cronômetro nesta O.S." onPress={() => void rodar(() => mut.tecIniciar.mutateAsync(os.id))} carregando={mut.tecIniciar.isPending} testID="tec-iniciar" /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
    </Cartao>
  );
}

function BarraTempo({ os, onPausar, onRetomar, onEncerrar, ocupado, valorHora }: { os: Dados['os']; onPausar: (motivo: string) => void; onRetomar: () => void; onEncerrar: () => void; ocupado: boolean; valorHora?: number | null }) {
  const agora = useAgora(!os.encerrado_em && !os.pausado_em);
  const seg = tempoTrabalhadoSeg(os, agora); const pausado = !!os.pausado_em;
  const pausaSeg = (os.pausa_total_seg ?? 0) + (pausado ? Math.max(0, Math.floor((agora - new Date(os.pausado_em!).getTime()) / 1000)) : 0);
  const [motivando, setMotivando] = useState(false); const [motivo, setMotivo] = useState(''); const [erroMotivo, setErroMotivo] = useState<string | null>(null);
  return (
    <Cartao testID="barra-tempo" style={{ backgroundColor: (pausado ? '#D97706' : '#16A34A') + '12', borderColor: (pausado ? '#D97706' : '#16A34A') + '55' }}>
      <View style={{ alignItems: 'center', gap: 10 }}>
        <RelogioCircular seg={seg} estado={pausado ? 'pausado' : 'andamento'} tamanho={160} colorido />
        <View style={{ alignItems: 'center', gap: 2 }}>
          {valorHora ? <Texto muted style={{ fontSize: 13 }}>Hora técnica: {formatBRL(valorHora)}</Texto> : null}
          {valorHora ? <Texto style={{ fontWeight: '800', color: pausado ? '#D97706' : '#16A34A' }} testID="valor-acumulado">Acumulado: {formatBRL(valorMaoObra(seg, valorHora))}</Texto> : null}
          <Texto muted style={{ fontSize: 13 }}>Pausas: {formatDuracao(pausaSeg)}</Texto>
        </View>
        {pausado ? <Botao titulo="Retomar O.S." icone="play" onPress={onRetomar} carregando={ocupado} testID="retomar" />
          : !motivando ? <Botao titulo="Pausar" icone="pause" variante="secundario" onPress={() => { setMotivando(true); setErroMotivo(null); }} carregando={ocupado} testID="pausar" /> : null}
        {!motivando ? <Botao titulo="Finalizar atendimento" icone="stop" variante="secundario" onPress={onEncerrar} carregando={ocupado} testID="barra-finalizar" /> : null}
      </View>
      {motivando && !pausado ? <View style={{ gap: 6 }}>
        <Campo rotulo="Motivo da pausa" value={motivo} onChangeText={(v) => { setMotivo(v); setErroMotivo(null); }} placeholder="Ex.: almoço, aguardando peça…" testID="motivo-pausa" />
        {erroMotivo ? <Erro mensagem={erroMotivo} /> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setMotivando(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar pausa" onPress={() => { if (!motivo.trim()) { setErroMotivo('Informe o motivo da pausa.'); return; } onPausar(motivo.trim()); setMotivando(false); setMotivo(''); }} carregando={ocupado} style={{ flex: 2 }} testID="confirmar-pausa" /></View>
      </View> : null}
    </Cartao>
  );
}

function Chama({ f }: { f: () => React.ReactNode }) { return <>{f()}</>; }
export function FluxoAtendimento(p: Props) {
  const { data, campos, editar, itens, setItens, desconto, setDesconto, negociado, setNegociado } = p; const { os, midias, pausas, ajustes } = data;
  const [statusAberto, setStatusAberto] = useState(false);
  const m = useOsMutations(); const { empresa, pode, session } = useSessao(); const router = useRouter();
  const [topico, setTopico] = useState<TopicoId>('geral'); const [finalizar, setFinalizar] = useState(false); const equipeQ = useEquipe(); const tecnicoNome = ((equipeQ.data ?? []) as any[]).find((x) => x.user_id === ((os as any).assinatura_tecnico_por ?? os.tecnico_id ?? session?.user.id))?.nome ?? null; const [respNome, setRespNome] = useState((os as any).assinatura_cliente_nome ?? ''); const [respDoc, setRespDoc] = useState((os as any).assinatura_cliente_doc ?? ''); const [respErro, setRespErro] = useState<string | null>(null); const [faseFoto, setFaseFoto] = useState<'antes' | 'outro' | 'depois'>('antes'); const kmAuto = React.useRef(false);
  const [aviso, setAviso] = useState<string | null>(null); const [usarLoc, setUsarLoc] = useState(true);
  const [ajusteCampo, setAjusteCampo] = useState<'iniciado_em' | 'encerrado_em' | null>(null); const [ajusteVal, setAjusteVal] = useState(''); const [ajusteJust, setAjusteJust] = useState('');
  const [modoLocal, setModoLocal] = useState(os.modo_horas); const [editandoHoras, setEditandoHoras] = useState(false); const [editPausa, setEditPausa] = useState<string | null>(null);
  const [resumo, setResumo] = useState<{ trabalhado_seg: number; pausa_seg: number } | null>(null);

  const entrada = { fotos_obrigatorias: !!(empresa as any)?.fotos_obrigatorias, fotos_antes: midias.filter((x) => x.fase === 'antes' && x.tipo === 'foto').length, fotos_depois: midias.filter((x) => x.fase === 'depois' && x.tipo === 'foto').length };
  const ctx = { tipoNegocio: os.tipo_negocio, modalidade: os.modalidade, temHoras: !!os.iniciado_em || os.horas_manual_seg != null, temKm: data.deslocamentos.length > 0, modoKm: os.modo_km, temServicos: itens.some((i) => i.tipo === 'servico' && !ehLinhaAuto(i.descricao)) };
  const topicos = topicosDisponiveis(ctx); const usaH = ctxHoras(ctx); const usaK = ctxKm(ctx);
  const ir = (t: TopicoId) => { setAviso(null); setFinalizar(false); setTopico(t); };
  // Faixa de abas (celular): ao mudar de etapa, a aba ativa é levada para o centro, sem precisar arrastar.
  const faixaRef = useRef<any>(null); const faixaLarg = useRef(0); const abasPos = useRef<Record<string, { x: number; w: number }>>({});
  const centralizarAba = (id: string) => { const a = abasPos.current[id]; if (!a || !faixaRef.current?.scrollTo) return; faixaRef.current.scrollTo({ x: Math.max(0, a.x + a.w / 2 - faixaLarg.current / 2), animated: true }); };
  useEffect(() => { const h = setTimeout(() => centralizarAba(topico), 60); return () => clearTimeout(h); }, [topico, finalizar]);
  const tempoSeg = tempoTrabalhadoSeg(os, Date.now());
  const efSeg = horasEfetivasSeg(os, Date.now()); const horasFinais = (os.encerrado_em || os.modo_horas === 'manual_total') ? efSeg : ((os.horas_anteriores_seg ?? 0) > 0 ? os.horas_anteriores_seg! : null);
  const kmSoma = kmTotal(data.deslocamentos); const emp: any = empresa;
  const nomeTec = useNomesEquipe(); const temposQ = useTemposEquipe(os.id); const tempos = temposQ.data ?? [];
  const agrupado = new Map<string, { seg: number; vh: number | null }>(); for (const tp of tempos) if (tp.encerrado_em) { const a = agrupado.get(tp.tecnico_id) ?? { seg: 0, vh: tp.valor_hora }; a.seg += tp.trabalhado_seg ?? 0; agrupado.set(tp.tecnico_id, a); }
  const equipe: TempoEquipe[] = [...agrupado.entries()].map(([id, a]) => ({ nome: (nomeTec(id) ?? 'Técnico'), seg: a.seg, valorHora: a.vh != null ? Number(a.vh) : null }));
  const cobraAuto = os.modalidade === 'hora_corrida' && os.tipo_negocio !== 'interna'; // valor fechado/assistência: nada de cobrança por apontamento (os registros ficam preservados)
  const cobrarHora = cobraAuto && cobrarAutoEfetivo(os).hora; const cobrarKm = cobraAuto && cobrarAutoEfetivo(os).km;
  const vHora = os.valor_hora ?? emp?.valor_hora_padrao ?? null; const vKm = os.valor_km ?? emp?.valor_km_padrao ?? null;
  // Cada apontamento carrega o seu valor unitário (null = padrão da O.S./empresa). O período atual da O.S. é o que sobra do total.
  const somaApont = data.apontamentos.reduce((a, x) => a + x.trabalhado_seg, 0);
  const regsHoras = (atualSeg: number | null): RegistroHora[] => [...data.apontamentos.map((x) => ({ seg: x.trabalhado_seg, valor: x.valor_hora != null ? Number(x.valor_hora) : null })), { seg: Math.max(0, (atualSeg ?? 0) - somaApont), valor: null }];
  const regsKm: RegistroKm[] = data.deslocamentos.filter((d) => d.km_total > 0).map((d) => ({ km: d.km_total, valor: d.valor_km != null ? Number(d.valor_km) : null }));
  const podeEditarHoras = pode('config.editar') || (pode('os.editar') && (emp?.permite_editar_horas ?? true));
  useEffect(() => {
    if (os.status === 'concluida' || os.status === 'cancelada') return;
    const novos = aplicarCobrancaAuto(itens, { horas: regsHoras(horasFinais), valorHora: vHora != null ? Number(vHora) : null, cobrarHora, kms: regsKm, valorKm: vKm != null ? Number(vKm) : null, cobrarKm, equipe }, (i) => ({ ...i, custo_unit: 0 } as Item));
    const sig = (l: Item[]) => JSON.stringify(l.map((i) => [i.descricao, i.qtd, i.valor_unit]));
    if (sig(novos) !== sig(itens)) setItens(novos);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [horasFinais, vHora, vKm, cobrarHora, cobrarKm, kmSoma, itens.length, JSON.stringify(equipe), JSON.stringify(regsKm), somaApont, JSON.stringify(data.apontamentos.map((x) => x.valor_hora))]);
  const tema = useTheme();
  const negNum = negociado.trim() ? parseBRL(negociado) : null; const adj = ajusteFinal(itens, parseBRL(desconto), negNum);
  const t = { ...totalItens(itens, adj.desconto), total: adj.total, margem: adj.total - totalItens(itens, 0).custo };
  // Enquanto o cronômetro corre, o resumo mostra o valor acumulado como ESTIMATIVA (só na tela); a linha gravada é consolidada ao encerrar.
  const rodando = !!os.iniciado_em && !os.encerrado_em && os.modo_horas === 'automatico'; const agoraEst = useAgora(rodando && !os.pausado_em);
  const estSeg = rodando ? horasEfetivasSeg(os, agoraEst) : null;
  const itensResumo = rodando && cobrarHora && estSeg ? aplicarCobrancaAuto(itens, { horas: regsHoras(estSeg), valorHora: vHora != null ? Number(vHora) : null, cobrarHora, kms: regsKm, valorKm: vKm != null ? Number(vKm) : null, cobrarKm, equipe }, (i) => ({ ...i, custo_unit: 0 } as Item)) : itens;
  const adjR = ajusteFinal(itensResumo, parseBRL(desconto), negNum);
  const resumoFin = resumoFinanceiro(itensResumo, adjR.desconto, { acrescimo: adjR.acrescimo, tipoNegocio: os.tipo_negocio, modalidade: os.modalidade, valorHora: vHora != null ? Number(vHora) : null, valorKm: vKm != null ? Number(vKm) : null }); const [previa, setPrevia] = useState(false); const [erroPrevia, setErroPrevia] = useState<string | null>(null);
  // Assinatura do responsável vale para os itens, valores e condições vistos por ele; se algo mudou depois, pede nova confirmação (a anterior fica no histórico).
  const assinAtual = useQuery({ queryKey: ['os-assin-atual', os.id, adjR.total, [p.forma, p.condicao, p.venc, p.parcelas, p.obsPag].join('|'), itens.length, os.assinatura_cliente_path], enabled: (os.tipo_negocio === 'interna') && !!os.assinatura_cliente_path, staleTime: 0, queryFn: async () => { const { data, error } = await supabase.rpc('os_assinatura_atual', { p_os: os.id }); if (error) throw error; return data !== false; } });
  const assinDesatualizada = (os.tipo_negocio === 'interna') && !!os.assinatura_cliente_path && assinAtual.data === false; const assinClienteOk = !!os.assinatura_cliente_path && !assinDesatualizada;
  const condPag: CondPag = { forma: p.forma, condicao: p.condicao, venc: p.venc, parcelas: p.parcelas, obs: p.obsPag };
  const mudarPag = (x: Partial<CondPag>) => { if (x.forma !== undefined) p.setForma(x.forma); if (x.condicao !== undefined) p.setCondicao(x.condicao); if (x.venc !== undefined) p.setVenc(x.venc); if (x.parcelas !== undefined) p.setParcelas(x.parcelas); if (x.obs !== undefined) p.setObsPag(x.obs); };
  // A prévia sempre usa o que está na tela: salva os campos (inclusive pagamento) antes de gerar. Não finaliza, não muda status, não gera cobrança.
  const [enviandoPrevia, setEnviandoPrevia] = useState(false); const [avisoPrevia, setAvisoPrevia] = useState<string | null>(null);
  async function enviarPrevia() {
    setErroPrevia(null); setAvisoPrevia(null); setEnviandoPrevia(true);
    try {
      await p.salvarAgora?.(); const { url, nome } = await gerarPdf('os', os.id); const c: any = (os as any).clientes;
      const texto = mensagemDocumento('os', c?.nome, os.numero, (emp as any)?.nome); const link = c?.whatsapp ? whatsappLink(c.whatsapp, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`;
      const r = await enviarPdfWhatsapp(url, nome, texto, link);
      if (r === 'baixado_e_aberto') setAvisoPrevia('O PDF foi baixado e o WhatsApp foi aberto com a mensagem pronta. Anexe o arquivo baixado na conversa.'); else if (r === 'compartilhado') setAvisoPrevia('PDF pronto para enviar.');
    } catch (e: any) { setErroPrevia(e.message ?? 'Não foi possível enviar a prévia.'); } finally { setEnviandoPrevia(false); }
  }
  async function verPrevia() { setErroPrevia(null); setPrevia(true); try { await p.salvarAgora?.(); const { url } = await gerarPdf('os', os.id); await Linking.openURL(url); } catch (e: any) { setErroPrevia(e.message ?? 'Não foi possível gerar a prévia.'); } finally { setPrevia(false); } }
  const tecnico = os.tecnico_id === session?.user.id ? 'Você' : (nomeTec(os.tecnico_id) ?? empresa?.responsavel ?? '—');
  const end = data.endereco ? [data.endereco.logradouro, data.endereco.numero, data.endereco.complemento, data.endereco.bairro, [data.endereco.cidade, data.endereco.uf].filter(Boolean).join('/')].filter(Boolean).join(', ') : null;
  const eq = os.equipamentos ? `${os.equipamentos.nome} ${os.equipamentos.marca ?? ''} ${os.equipamentos.modelo ?? ''}`.trim() : null;
  const retQ = useRetiradaOs(os.id); const [conferiu, setConferiu] = useState(false);
  const pend = pendenciasFinalizacao({ apontamentosAbertos: tempos.filter((x) => !x.encerrado_em).map((x) => ({ nome: nomeTec(x.tecnico_id) ?? 'Técnico', pausado: !!x.pausado_em })), exigeProntoRetirada: os.tipo_negocio === 'interna', prontoRetirada: !!retQ.data?.pronto_em, tipoNegocio: os.tipo_negocio, usaHoras: usaH, usaKm: usaK, modoHoras: os.modo_horas, iniciado: !!os.iniciado_em, encerrado: !!os.encerrado_em, deslocamentos: data.deslocamentos, diagnostico: campos.diagnostico, servico: campos.servico,
    fotosObrigatorias: entrada.fotos_obrigatorias, fotosAntes: entrada.fotos_antes, fotosDepois: entrada.fotos_depois, assinCliente: assinClienteOk, assinTecnico: !!os.assinatura_tecnico_path });
  const kmPend = usaK && kmPendente(data.deslocamentos);
  useEffect(() => { if (topico === 'km' && !kmAuto.current && os.modo_km === 'sem' && !data.deslocamentos.length && os.status !== 'concluida') { kmAuto.current = true; m.configKm.mutate({ id: os.id, modo_km: 'inicial_final' }); } }, [topico, os.modo_km]);
  async function confirmarFinal() { if (!os.usa_fluxo) { try { await m.definirHoras.mutateAsync({ id: os.id, modo: 'sem' }); } catch (e: any) { return setAviso(e.message); } } p.onFinalizar(os.tipo_negocio === 'interna' ? { conferido: conferiu } : undefined); }

  const [outroAtivo, setOutroAtivo] = useState<{ id: string; numero: number; pausado: boolean } | null>(null);
  async function iniciar() {
    // Regra padrão: o mesmo técnico não mantém dois cronômetros ativos em O.S. diferentes.
    const { data: outros } = await supabase.from('ordens_servico').select('id,numero,pausado_em').eq('tecnico_id', session!.user.id).neq('id', os.id).not('iniciado_em', 'is', null).is('encerrado_em', null).is('pausado_em', null).eq('modo_horas', 'automatico').eq('modalidade', 'hora_corrida').neq('tipo_negocio', 'interna').not('status', 'in', '(concluida,cancelada)').limit(1);
    if (outros && outros.length) { setOutroAtivo({ id: outros[0].id, numero: outros[0].numero, pausado: !!outros[0].pausado_em }); return false; }
    setOutroAtivo(null);
    await p.run(async () => {
      const loc = usarLoc ? await pegarLocal() : null;
      await m.iniciar.mutateAsync({ id: os.id, lat: loc?.lat, lng: loc?.lng }); 
    }, 'Atendimento iniciado.');
    return true;
  }
  async function encerrar() {
    await p.run(async () => { const r = await m.encerrar.mutateAsync(os.id); setResumo(r); }, 'Atendimento encerrado.');
  }
  async function confirmarAjuste() {
    if (!ajusteCampo) return; const d = new Date(ajusteVal.trim().replace(' ', 'T'));
    if (Number.isNaN(d.getTime())) return setAviso('Informe a data e hora no formato AAAA-MM-DD HH:MM.');
    await p.run(async () => { await m.ajustarTempo.mutateAsync({ id: os.id, campo: ajusteCampo, novo: d.toISOString(), justificativa: ajusteJust }); setAjusteCampo(null); setAjusteVal(''); setAjusteJust(''); }, 'Horário corrigido e registrado no histórico.');
  }
  const iniciaEdicao = (campo: 'iniciado_em' | 'encerrado_em') => { const d = new Date(os[campo] ?? Date.now()); const pad = (n: number) => String(n).padStart(2, '0'); setAjusteCampo(campo); setAjusteVal(`${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`); };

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
  const emAndamento = usaH && os.usa_fluxo && os.modo_horas === 'automatico' && !!os.iniciado_em && !os.encerrado_em;
  const sub = (tp: string[], semAuto = false) => itens.filter((i) => tp.includes(i.tipo) && !(semAuto && ehLinhaAuto(i.descricao))).reduce((a, i) => a + i.qtd * i.valor_unit, 0);
  const fgPri = corSobre(tema.primary);
  const interna = os.tipo_negocio === 'interna'; const editavelOs = os.status !== 'concluida' && os.status !== 'cancelada';
  const orcQ = useOrcamentoDaOs(os.id, interna).data as any; const orcAprovado = !!orcQ && ['aprovado', 'convertido'].includes(orcQ.status); const orcAguardando = !!orcQ && ['enviado', 'visualizado'].includes(orcQ.status);
  const apont = data.apontamentos ?? [];
  async function novoApont() { await p.run(async () => { const loc = usarLoc ? await pegarLocal() : null; await m.novoApontamento.mutateAsync({ id: os.id, lat: loc?.lat, lng: loc?.lng }); setResumo(null); }, 'Novo apontamento iniciado. As horas anteriores foram mantidas.'); }
  const Apontamentos = () => apont.length ? (
    <Cartao testID="apontamentos">
      <Texto style={{ fontWeight: '800' }}>Apontamentos anteriores ({apont.length})</Texto>
      {apont.map((a, i) => <Texto key={a.id} muted>{i + 1}. {fmt(a.inicio)} → {fmt(a.fim)} · {formatDuracaoCurta(a.trabalhado_seg)}{a.pausa_seg ? ` (pausas ${formatDuracaoCurta(a.pausa_seg)})` : ''}</Texto>)}
      <Texto style={{ fontWeight: '700' }}>Acumulado dos anteriores: {formatDuracaoCurta(os.horas_anteriores_seg ?? 0)}</Texto>
    </Cartao>) : null;
  const ResumoHoras = () => (
    <Cartao testID="resumo-horas">
      <Texto style={{ fontWeight: '800' }}>Resumo das horas trabalhadas</Texto>
      {os.modo_horas !== 'manual_total' ? <>
        <Texto>Início: {fmt(os.iniciado_em)}</Texto><Texto>Término: {fmt(os.encerrado_em)}</Texto>
        <Texto>Tempo total decorrido: {formatDuracao(decorridoSeg(os, Date.now()) ?? 0)}</Texto>
        <Texto>Pausas: {pausas.length} · {formatDuracaoCurta(resumo?.pausa_seg ?? os.pausa_total_seg)}</Texto>
      </> : <Texto muted>Horas informadas manualmente.</Texto>}
      <Texto style={{ fontWeight: '800', fontSize: 20 }} testID="total-trabalhado">Total trabalhado: {formatDuracao(efSeg ?? resumo?.trabalhado_seg ?? 0)}{efSeg ? ` (${(Math.round(efSeg / 36) / 100).toLocaleString('pt-BR')} h)` : ''}</Texto>
      {vHora && efSeg ? <Texto muted>Mão de obra: {formatBRL(valorMaoObra(efSeg, Number(vHora)))} (hora técnica {formatBRL(Number(vHora))})</Texto> : null}
      {pausas.map((x) => <View key={x.id} style={{ gap: 4 }}><Texto muted>Pausa {hora(x.inicio)} → {hora(x.fim)}{x.motivo ? ` · ${x.motivo}` : ''}</Texto>
        {podeEditarHoras && x.fim && editPausa !== x.id ? <Botao titulo="Editar pausa" variante="secundario" onPress={() => setEditPausa(x.id)} style={{ minHeight: 36 }} /> : null}
        {editPausa === x.id ? <EditorPausa pausa={x} exigeJust={emp?.exigir_justificativa ?? true} onFeito={() => setEditPausa(null)} /> : null}</View>)}
      <View style={{ flexDirection: 'row', gap: 8, marginTop: 6, flexWrap: 'wrap' }}>
        {os.modo_horas !== 'manual_total' ? <><Botao titulo="Corrigir início" variante="secundario" onPress={() => iniciaEdicao('iniciado_em')} style={{ flex: 1, minHeight: 44 }} /><Botao titulo="Corrigir término" variante="secundario" onPress={() => iniciaEdicao('encerrado_em')} style={{ flex: 1, minHeight: 44 }} /></> : null}
        {podeEditarHoras ? <Botao titulo="Editar horas" variante="secundario" onPress={() => setEditandoHoras(true)} style={{ flex: 1, minHeight: 44 }} testID="editar-horas" /> : null}
      </View>
    </Cartao>);

  const ajustesFin = useAjustesFin(os.id); const [novaMod, setNovaMod] = useState<string | null>(null);
  const horasNovo = os.modalidade === 'hora_corrida' && !interna;
  const novoHoras = (<>
    {emAndamento ? <Botao titulo="Finalizar atendimento" icone="stop" onPress={encerrar} carregando={m.encerrar.isPending} style={{ minHeight: 56 }} testID="encerrar-atendimento" /> : null}
    <PainelHoras os={os} apontamentos={apont} totalSeg={efSeg ?? 0} valorHora={vHora != null ? Number(vHora) : null} tecnico={tecnico} rodando={emAndamento} travado={!editavelOs} cobrar={cobrarHora}
      onAbrirRelogio={() => expandirRelogioFlutuante()} onIniciarAuto={async () => { if (emAndamento) return; const r = await (os.iniciado_em && os.encerrado_em ? novoApont() : iniciar()); if (r !== false) expandirRelogioFlutuante(); }} />
    {outroAtivo ? <Cartao testID="outro-ativo"><Texto style={{ fontWeight: '800', color: tema.danger }}>Você já tem um apontamento em andamento na O.S. {outroAtivo.numero}.</Texto>
      <Botao titulo={`Voltar à O.S. ${outroAtivo.numero}`} variante="secundario" onPress={() => router.push(`/os/${outroAtivo.id}` as any)} testID="outro-ativo-voltar" />
      <Botao titulo="Pausar o outro apontamento" variante="secundario" onPress={async () => { await m.pausar.mutateAsync({ id: outroAtivo.id }); setOutroAtivo(null); }} testID="outro-ativo-pausar" />
    </Cartao> : null}
    <EquipeTempos os={os} tempos={tempos} nome={nomeTec} euId={session?.user.id} valorHora={vHora != null ? Number(vHora) : null} mut={m} />
    <Cartao testID="cobranca-horas">
      <Texto style={{ fontWeight: '800' }}>Cobrança automática</Texto>
      {os.orcamento_id ? <Texto muted>Esta O.S. veio de um orçamento: os valores aprovados são mantidos.</Texto> : null}
      <CampoUnitario rotulo="Valor padrão da hora técnica desta O.S. (R$)" salvo={vHora != null ? Number(vHora) : null} testID="valor-hora-topico" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_hora: x })} />
    </Cartao>
    {(os.encerrado_em && os.modo_horas === 'automatico') ? <ResumoHoras /> : null}
    {editandoHoras ? <EditorHoras os={os} pausas={pausas} modoInicial={os.modo_horas === 'sem' ? 'automatico' : os.modo_horas} onFeito={() => setEditandoHoras(false)} onCancelar={() => setEditandoHoras(false)} /> : null}
    {ajusteForm}{historicoAjustes}{linhaDoTempo}
  </>);

  const cadSalvar = useRef<(() => Promise<void>) | null>(null);
  const blocoModalidade = (<>
        {!interna && editavelOs && permiteHoraCorrida(os.tipo_negocio) ? <Cartao testID="bloco-modalidade">
          <Texto style={{ fontWeight: '700' }}>Modalidade de cobrança</Texto>
          <View style={{ flexDirection: 'row', gap: 8 }}>{[['hora_corrida', 'Hora e KM'], ['valor_fechado', 'Valor fechado']].map(([id, r]) => <Botao key={id} titulo={r} variante={os.modalidade === id ? 'primario' : 'secundario'} style={{ flex: 1 }} testID={`modalidade-${id}`} onPress={() => { if (id === os.modalidade) { setNovaMod(null); return; } const tem = ctx.temHoras || ctx.temKm || ctx.temServicos; if (tem) setNovaMod(id); else void p.run(() => m.atualizar.mutateAsync({ id: os.id, campos: { modalidade: id } }), 'Modalidade alterada.'); }} />)}</View>
          {novaMod ? <View style={{ gap: 8 }} testID="aviso-modalidade">
            <Texto style={{ color: tema.danger, fontWeight: '700' }}>Esta O.S. já tem apontamentos ou serviços. Nada será apagado, mas os valores da modalidade atual deixam de ser cobrados e a lista de tópicos muda. Confirmar a troca para {novaMod === 'hora_corrida' ? 'Hora e KM' : 'Valor fechado'}?</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" style={{ flex: 1 }} onPress={() => setNovaMod(null)} /><Botao titulo="Confirmar troca" style={{ flex: 1 }} testID="confirmar-modalidade" onPress={() => { const x = novaMod; setNovaMod(null); void p.run(() => m.atualizar.mutateAsync({ id: os.id, campos: { modalidade: x } }), 'Modalidade alterada.'); }} /></View>
          </View> : null}
        </Cartao> : null}
        {!interna && !editavelOs && permiteHoraCorrida(os.tipo_negocio) ? <Texto muted>Modalidade de cobrança: {os.modalidade === 'hora_corrida' ? 'Hora e KM' : 'Valor fechado'}</Texto> : null}
  </>);

  const renderConteudo = () => {
    switch (topico) {
      case 'cadastro': return <CadastroOs os={os} editavel={editavelOs} salvar={async (campos) => { await m.atualizar.mutateAsync({ id: os.id, campos }); }} registrar={(fn) => { cadSalvar.current = fn; }}>{blocoModalidade}</CadastroOs>;
      case 'geral': return <>
        {interna ? <RecebimentoInterno os={os as any} empresaNome={emp?.nome ?? ''} equipamento={eq ?? 'equipamento'} editavel={editavelOs} midias={midias} /> : null}
        <Campo rotulo="Observações iniciais" value={campos.obs_iniciais} onChangeText={(v) => editar({ obs_iniciais: v })} multiline testID="obs-iniciais" />
        {!['aguardando_finalizacao'].includes(os.status) && proximosStatus(os.status).some((x) => !['concluida', 'aguardando_finalizacao', 'em_atendimento', 'pausada'].includes(x)) ? <View style={{ gap: 8 }} testID="status-rapido">
          <Pressable testID="status-rapido-toggle" accessibilityRole="button" accessibilityState={{ expanded: statusAberto }} accessibilityLabel="Alterar situação" onPress={() => setStatusAberto((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: tema.border, borderRadius: 12, paddingVertical: 10, paddingHorizontal: 14 }}>
            <Texto style={{ fontWeight: '700' }}>Alterar situação</Texto>
            <Ionicons name={statusAberto ? 'chevron-up' : 'chevron-down'} size={18} color={tema.muted} />
          </Pressable>
          {statusAberto ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{proximosStatus(os.status).filter((x) => !['concluida', 'aguardando_finalizacao', 'em_atendimento', 'pausada'].includes(x)).map((x) => <Chip key={x} rotulo={ROTULO_STATUS[x]} testID={`status-${x}`} onPress={() => { setStatusAberto(false); void p.run(() => m.status.mutateAsync({ id: os.id, para: x as StatusOs }), `Status: ${ROTULO_STATUS[x as StatusOs]}`); }} />)}</View> : null}
        </View> : null}
      </>;
      case 'km_ini': return <>
        <EtapaKmInicial key={`ki-${deslKey}`} os={os} deslocamentos={data.deslocamentos} empresaId={empresa!.id} valorPadrao={vKm != null ? Number(vKm) : null} travado={!editavelOs} onContinuar={continuarEtapa} equipe={tempos.length > 0 || (!!os.tecnico_id && os.tecnico_id !== session?.user.id)} />
        {editavelOs && !interna ? <Botao titulo="Informar somente o KM total (sem inicial e final)" variante="secundario" onPress={() => { ir('km'); m.configKm.mutate({ id: os.id, modo_km: 'total' }); }} testID="usar-km-total" /> : null}
      </>;
      case 'km_fim': return <>
        <EtapaKmFinal key={`kf-${deslKey}`} os={os} deslocamentos={data.deslocamentos} empresaId={empresa!.id} valorPadrao={vKm != null ? Number(vKm) : null} travado={!editavelOs} onContinuar={continuarEtapa} onIrInicial={() => ir('km_ini')} />
        <Cartao testID="cobranca-km">
          <Texto style={{ fontWeight: '800' }}>Valor por quilômetro</Texto>
          {os.orcamento_id ? <Texto muted>Esta O.S. veio de um orçamento: os valores aprovados são mantidos.</Texto> : null}
          <CampoUnitario rotulo="Valor padrão por km desta O.S. (R$)" salvo={vKm != null ? Number(vKm) : null} testID="valor-km" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_km: x })} />
        </Cartao>
        {data.deslocamentos.length ? <><Texto style={{ fontWeight: '700' }}>Todos os deslocamentos</Texto><PainelKm os={os} deslocamentos={data.deslocamentos} empresaId={empresa!.id} valorPadrao={vKm != null ? Number(vKm) : null} travado={!editavelOs} /></> : null}
      </>;
      case 'km': return <>
        {editavelOs && !interna ? <Botao titulo="Usar KM inicial e final" variante="secundario" onPress={() => { ir('km_ini'); m.configKm.mutate({ id: os.id, modo_km: 'inicial_final' }); }} testID="usar-km-inicial-final" /> : null}
        {interna ? null : <PainelKm os={os} deslocamentos={data.deslocamentos} empresaId={empresa!.id} valorPadrao={vKm != null ? Number(vKm) : null} travado={!editavelOs} />}
        <Campo rotulo="Deslocamento (min)" value={campos.deslocamento_min} onChangeText={(v) => editar({ deslocamento_min: v })} keyboardType="number-pad" />
        <Cartao testID="cobranca-km">
          <Texto style={{ fontWeight: '800' }}>Cobrança automática</Texto>
          {os.orcamento_id ? <Texto muted>Esta O.S. veio de um orçamento: os valores aprovados são mantidos.</Texto> : null}
          <CampoUnitario rotulo="Valor padrão por km desta O.S. (R$)" salvo={vKm != null ? Number(vKm) : null} testID="valor-km" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_km: x })} />
        </Cartao>
      </>;
      case 'horas': if (horasNovo) return novoHoras; return <>
        {os.modalidade === 'hora_corrida' && os.tipo_negocio !== 'interna' && os.status !== 'concluida' && os.status !== 'cancelada' ? <CampoUnitario rotulo="Valor da hora técnica (R$)" salvo={vHora != null ? Number(vHora) : null} testID="valor-hora-topico" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_hora: x })} /> : null}
        {os.modalidade === 'hora_corrida' && os.tipo_negocio !== 'interna' ? <EquipeTempos os={os} tempos={tempos} nome={nomeTec} euId={session?.user.id} valorHora={vHora != null ? Number(vHora) : null} mut={m} /> : null}
        {!os.usa_fluxo ? <>
          <Seletor rotulo="Controle de horas" titulo="Controle de horas" opcoes={OPCOES_HORAS} valor={modoLocal} onChange={(v) => v && setModoLocal(v as typeof os.modo_horas)} testID="sel-modo-horas-inicial" />
          {modoLocal === 'automatico' ? <>
            <Texto muted>Ao iniciar, registramos a data e a hora e o contador começa. Ele continua correndo mesmo com o app fechado ou o celular bloqueado, porque o tempo é calculado pelos horários registrados.</Texto>
            <Chip rotulo={usarLoc ? '✔ Registrar minha localização (o aparelho pede autorização)' : 'Não registrar localização'} ativo={usarLoc} onPress={() => setUsarLoc(!usarLoc)} />
            {outroAtivo ? <Cartao testID="outro-ativo"><Texto style={{ fontWeight: '800', color: tema.danger }}>Você já tem um apontamento em andamento na O.S. {outroAtivo.numero}.</Texto>
              <Botao titulo={`Voltar à O.S. ${outroAtivo.numero}`} variante="secundario" onPress={() => router.push(`/os/${outroAtivo.id}` as any)} testID="outro-ativo-voltar" />
              <Botao titulo="Pausar o outro apontamento" variante="secundario" onPress={async () => { await m.pausar.mutateAsync({ id: outroAtivo.id }); setOutroAtivo(null); }} testID="outro-ativo-pausar" />
            </Cartao> : null}
            <Botao titulo="Iniciar atendimento" icone="play" onPress={iniciar} carregando={m.iniciar.isPending} style={{ minHeight: 64 }} testID="iniciar-atendimento" />
          </> : <EditorHoras key={modoLocal} os={os} pausas={pausas} modoInicial={modoLocal} onFeito={() => {}} />}
        </> : <>
          <Cartao testID="resumo-inicio">
            <Texto style={{ fontWeight: '700' }}>{OPCOES_HORAS.find((o) => o.id === os.modo_horas)?.rotulo}</Texto>
            {os.modo_horas === 'sem' ? <Texto muted>Sem registro de horas nesta O.S.</Texto> : null}
            {os.modo_horas === 'manual_total' ? <Texto>Horas informadas: {os.horas_manual_seg != null ? fmtHoras(os.horas_manual_seg) : '—'}</Texto> : null}
            {os.modo_horas !== 'sem' && os.modo_horas !== 'manual_total' ? <>
              <Texto>Iniciado em {fmt(os.iniciado_em)}</Texto>
              <Texto muted>{os.loc_inicio ? `Localização registrada (${os.loc_inicio.lat.toFixed(5)}, ${os.loc_inicio.lng.toFixed(5)})` : 'Localização não registrada'}</Texto>
            </> : null}
            {podeEditarHoras ? <Botao titulo="Editar horas" variante="secundario" onPress={() => setEditandoHoras(true)} style={{ minHeight: 44, marginTop: 6 }} testID="editar-horas-inicio" /> : null}
            {os.modo_horas === 'automatico' && !os.iniciado_em ? <Botao titulo="Iniciar atendimento" icone="play" onPress={iniciar} carregando={m.iniciar.isPending} testID="iniciar-atendimento" /> : null}
          </Cartao>
          {os.modo_horas === 'automatico' && os.iniciado_em && !os.encerrado_em ? <Botao titulo="Finalizar atendimento" onPress={encerrar} carregando={m.encerrar.isPending} style={{ minHeight: 56 }} testID="encerrar-atendimento" /> : null}
          {(os.encerrado_em || os.modo_horas === 'manual_total') && os.modo_horas !== 'sem' ? <ResumoHoras /> : null}
          {os.modo_horas === 'automatico' && os.encerrado_em && editavelOs ? <Botao titulo="+ Novo apontamento de horas" variante="secundario" onPress={novoApont} carregando={m.novoApontamento.isPending} testID="novo-apontamento" style={{ minHeight: 52 }} /> : null}
          <Apontamentos />
          {editandoHoras ? <EditorHoras os={os} pausas={pausas} modoInicial={os.modo_horas} onFeito={() => setEditandoHoras(false)} onCancelar={() => setEditandoHoras(false)} /> : null}
          {ajusteForm}{historicoAjustes}{linhaDoTempo}
        </>}
      </>;
      case 'servicos': return <>
        {usaH && cobrarHora ? <Texto muted>A mão de obra das horas trabalhadas é lançada automaticamente e não aparece aqui, para não duplicar.</Texto> : null}
        <SeletorItens itens={itens} onChange={setItens} grupo="servicos" salvar={p.salvarAgora} categoriaId={os.categoria_equipamento_id} />
        <Campo rotulo="Serviços adicionais identificados" value={campos.servicos_adicionais} onChangeText={(v) => editar({ servicos_adicionais: v })} multiline />
        <Cartao><Texto muted>Subtotal de serviços {formatBRL(sub(['servico'], true))}</Texto></Cartao>
        <CampoFotos osId={os.id} midias={midias} editavel={editavelOs} momento="outro" titulo="Fotos durante o serviço" />
      </>;
      case 'pecas': return <>
        <SeletorItens itens={itens} onChange={setItens} grupo="pecas" salvar={p.salvarAgora} categoriaId={os.categoria_equipamento_id} />
        <Cartao><Texto muted>Subtotal de peças {formatBRL(sub(['peca', 'material']))}</Texto></Cartao>
      </>;
      case 'diagnostico': return <>
        {interna ? <Diagnostico os={os as any} cliente={os.clientes.nome} editavel={editavelOs} onSalvo={(r) => editar({ diagnostico: r })} /> : null}
        <Texto muted>Preencha por texto. O preenchimento por áudio com IA ainda não está ativo.</Texto>
        <Campo rotulo="Defeito / problema relatado" value={campos.defeito} onChangeText={(v) => editar({ defeito: v })} multiline contador testID="f-defeito" />
        {interna ? null : <Campo rotulo="Diagnóstico técnico *" value={campos.diagnostico} onChangeText={(v) => editar({ diagnostico: v })} multiline contador testID="f-diagnostico" />}
        <Campo rotulo="Serviço realizado *" value={campos.servico} onChangeText={(v) => editar({ servico: v })} multiline contador testID="f-servico" />
        <Campo rotulo="Recomendações ao cliente" value={campos.recomendacoes} onChangeText={(v) => editar({ recomendacoes: v })} multiline contador />
        <Campo rotulo="Observações adicionais" value={campos.obs_tecnicas} onChangeText={(v) => editar({ obs_tecnicas: v })} multiline contador />
        <Campo rotulo="Relatório técnico" value={campos.relatorio} onChangeText={(v) => editar({ relatorio: v })} multiline contador testID="os-relatorio" />
        <BotaoFotoAtendimento osId={os.id} editavel={editavelOs} momento="antes" />
        <Campo rotulo="Garantia (dias)" value={campos.garantia_dias} onChangeText={(v) => editar({ garantia_dias: v })} keyboardType="number-pad" />
      </>;
      case 'orcamento': return p.salvarAgora ? <EtapaOrcamento os={os as any} itens={itens} setItens={setItens} desconto={adjR.desconto} editavel={editavelOs} empresaNome={emp?.nome} salvarAgora={p.salvarAgora} diagnostico={campos.diagnostico} defeito={campos.defeito} /> : null;
      case 'fotos': return <>
        {entrada.fotos_obrigatorias ? <Texto muted>Fotos antes e depois são obrigatórias nesta empresa.</Texto> : null}
        <AbaFotosOs osId={os.id} midias={midias} deslocamentos={data.deslocamentos} editavel={editavelOs} usaKm={usaK} />
      </>;
      case 'despesas': return <><SeletorItens itens={itens} onChange={setItens} grupo="despesas" salvar={p.salvarAgora} categoriaId={os.categoria_equipamento_id} /><Cartao><Texto muted>Despesas adicionais {formatBRL(sub(['despesa']))}</Texto></Cartao></>;
      case 'pagamento': return <EtapaPagamento total={adjR.total} valor={condPag} onChange={mudarPag} {...(interna ? {} : { onPrevia: () => void verPrevia(), carregandoPrevia: previa, erroPrevia, onWhats: () => void enviarPrevia(), enviandoWhats: enviandoPrevia, avisoPrevia })} />;
      case 'financeiro': return <>
        {interna && os.status !== 'cancelada' ? <CampoFotos osId={os.id} midias={midias} editavel={editavelOs} momento="depois" titulo="Fotos de depois" /> : null}
        <ResumoFinanceiro resumo={resumoFin} estimativa={rodando && !!estSeg} />
        {interna ? <Cartao testID="resumo-pagamento"><Texto style={{ fontWeight: '800' }}>Condições de pagamento</Texto>
          <Texto>{rotuloForma(condPag.forma)} · {rotuloCondicao(condPag.condicao)}{condPag.condicao === 'a_prazo' || condPag.condicao === 'parcelado' ? ` · vencimento ${condPag.venc}` : ''}{condPag.condicao === 'parcelado' ? ` · ${condPag.parcelas}x` : ''}</Texto>
          {condPag.obs ? <Texto muted>{condPag.obs}</Texto> : null}
          <Pressable onPress={() => ir('pagamento')} testID="resumo-editar-pagamento"><Texto style={{ color: tema.primary, fontWeight: '700' }}>Alterar na etapa Pagamento ›</Texto></Pressable>
          <Botao titulo="Visualizar prévia da O.S. em PDF" variante="secundario" icone="document-text-outline" onPress={() => void verPrevia()} carregando={previa} testID="previa-pdf" />
          <Botao titulo="Enviar no WhatsApp do cliente" variante="secundario" icone="logo-whatsapp" onPress={() => void enviarPrevia()} carregando={enviandoPrevia} testID="previa-whats" />
          {avisoPrevia ? <Sucesso mensagem={avisoPrevia} /> : null}
          {erroPrevia ? <Erro mensagem={erroPrevia} /> : null}</Cartao> : null}
        {pode('desconto.conceder') || pode('os.editar') ? <View style={{ gap: 8 }} testID="valor-negociado-bloco">
          <Campo rotulo="Valor final negociado (R$)" value={negociado} onChangeText={setNegociado} keyboardType="decimal-pad" placeholder={`Total calculado: ${formatBRL(adjR.subtotal)}`} testID="valor-negociado" />
          {negNum != null ? <>
            <Texto testID="negociado-diferenca" style={{ color: adjR.acrescimo > 0 ? tema.danger : tema.primary, fontWeight: '700' }}>{adjR.desconto > 0 ? `Desconto automático: ${formatBRL(adjR.desconto)}` : adjR.acrescimo > 0 ? `Acréscimo automático: ${formatBRL(adjR.acrescimo)}` : 'Igual ao valor calculado'}</Texto>
            <Botao titulo="Restaurar valor calculado" icone="refresh-outline" variante="secundario" onPress={() => setNegociado('')} testID="negociado-restaurar" />
            <Texto muted style={{ fontSize: 13 }}>As horas, os km e os apontamentos continuam como foram registrados; só o valor final é ajustado.</Texto>
          </> : (pode('desconto.conceder') ? <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" testID="final-desconto" /> : null)}
        </View> : null}
        {ajustesFin.data?.length ? <Cartao testID="historico-ajustes"><Texto style={{ fontWeight: '700' }}>Ajustes do valor final</Texto>
          {ajustesFin.data.map((a) => <Texto key={a.id} muted style={{ fontSize: 13 }}>{fmt(a.criado_em)} · {a.user_id === session?.user.id ? 'Você' : (nomeTec(a.user_id) ?? 'Usuário')} · {a.valor_anterior != null ? formatBRL(Number(a.valor_anterior)) : 'valor calculado'} → {a.valor_novo != null ? formatBRL(Number(a.valor_novo)) : 'valor calculado'}</Texto>)}
        </Cartao> : null}
        {interna ? <RefOrcamentoAprovado osId={os.id} /> : null}
        {p.salvarAgora && !interna && (os as any).modalidade === 'valor_fechado' && os.status !== 'cancelada' ? <OrcamentoOs os={os as any} itens={itens} desconto={adjR.desconto} editavel salvarAgora={p.salvarAgora} empresaNome={emp?.nome} /> : null}
        {pode('financeiro.ver') ? <Texto muted>Custo interno {formatBRL(t.custo)} · Margem estimada {formatBRL(t.margem)}</Texto> : null}
        <Texto muted>Os valores são atualizados na hora. Você pode consultar sem finalizar a O.S.</Texto>
      </>;
      case 'qualidade': return <Qualidade osId={os.id} />;
      case 'pronta': return <ProntaRetirada osId={os.id} nomeUsuario={(id) => nomeTec(id) ?? undefined} />;
      case 'assinaturas': return <>
        <PendentesDaOs osId={os.id} />
        {interna ? <>
          <Texto muted>Assinatura presencial na tela deste aparelho ou remota por link. Nome e CPF são opcionais.</Texto>
          {!assinClienteOk ? <AssinaturaRemota os={os as any} empresa={(emp as any)?.nome} /> : null}
          <CartaoAssinatura testID="assin-responsavel" titulo="Responsável pela retirada" icone="User" path={assinClienteOk ? os.assinatura_cliente_path : null} quando={assinClienteOk && os.assinatura_cliente_em ? fmt(os.assinatura_cliente_em) : null}>
            {assinDesatualizada ? <Cartao testID="assin-desatualizada"><Texto style={{ fontWeight: '800', color: tema.danger }}>Valores ou condições mudaram depois da assinatura</Texto><Texto muted>A assinatura registrada{os.assinatura_cliente_em ? ' em ' + fmt(os.assinatura_cliente_em) : ''} vale para a versão anterior da O.S. O responsável precisa conferir e assinar de novo. A assinatura anterior fica guardada no histórico.</Texto></Cartao> : null}
            <Texto testID="assin-aviso" style={{ fontWeight: '700' }}>Esta assinatura confirma o recebimento do equipamento e a conclusão da ordem de serviço.</Texto>
            <Campo rotulo="Nome completo (opcional)" value={respNome} onChangeText={setRespNome} placeholder="Informe o nome" editable={!assinClienteOk} testID="resp-nome" />
            <Campo rotulo="CPF (opcional)" value={respDoc} onChangeText={(v) => { setRespErro(null); setRespDoc(v.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')); }} placeholder="000.000.000-00" keyboardType="number-pad" editable={!assinClienteOk} testID="resp-cpf" />
            {respErro ? <Erro mensagem={respErro} /> : null}
            {!assinClienteOk ? <Botao titulo="Usar dados do cliente" variante="secundario" onPress={() => { setRespNome(os.clientes.nome ?? ''); setRespErro(null); }} testID="resp-usar-cliente" /> : null}
            <AssinaturaCanvas semTitulo titulo="Assinatura do responsável pela retirada" assinada={assinClienteOk} carregando={m.assinatura.isPending} onSalvar={(svg) => { if (respDoc && !cpfValido(respDoc)) { setRespErro('CPF inválido. Corrija ou deixe em branco.'); return; } p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'cliente', svg, nome: respNome, doc: respDoc }), estaOnline() ? 'Assinatura do cliente salva.' : 'Assinatura do cliente guardada neste aparelho. Será enviada quando a internet voltar.'); }} />
          </CartaoAssinatura>
          <CartaoAssinatura testID="assin-tecnico" titulo="Assinatura do técnico" icone="Wrench" path={os.assinatura_tecnico_path} quando={os.assinatura_tecnico_em ? fmt(os.assinatura_tecnico_em) : null}>
            <Texto muted>Técnico responsável: {tecnicoNome ?? 'identificação automática'}</Texto>
            <AssinaturaCanvas semTitulo titulo="Assinatura do técnico" assinada={!!os.assinatura_tecnico_path} carregando={m.assinatura.isPending} onSalvar={(svg) => p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'tecnico', svg }), estaOnline() ? 'Assinatura do técnico salva.' : 'Assinatura do técnico guardada neste aparelho. Será enviada quando a internet voltar.')} />
          </CartaoAssinatura>
        </> : <>
        {!os.assinatura_cliente_path ? <AssinaturaRemota os={os as any} empresa={(emp as any)?.nome} /> : null}
        <CartaoAssinatura testID="assin-cartao-cliente" titulo="Assinatura do cliente" icone="User" path={os.assinatura_cliente_path} quando={os.assinatura_cliente_em ? fmt(os.assinatura_cliente_em) : null}>
          <AssinaturaCanvas semTitulo titulo="Assinatura do cliente" assinada={!!os.assinatura_cliente_path} carregando={m.assinatura.isPending} onSalvar={(svg) => p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'cliente', svg }), estaOnline() ? 'Assinatura do cliente salva.' : 'Assinatura do cliente guardada neste aparelho. Será enviada quando a internet voltar.')} />
        </CartaoAssinatura>
        <CartaoAssinatura testID="assin-cartao-tecnico" titulo="Assinatura do técnico" icone="Wrench" path={os.assinatura_tecnico_path} quando={os.assinatura_tecnico_em ? fmt(os.assinatura_tecnico_em) : null}>
          <AssinaturaCanvas semTitulo titulo="Assinatura do técnico" assinada={!!os.assinatura_tecnico_path} carregando={m.assinatura.isPending} onSalvar={(svg) => p.run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'tecnico', svg }), estaOnline() ? 'Assinatura do técnico salva.' : 'Assinatura do técnico guardada neste aparelho. Será enviada quando a internet voltar.')} />
        </CartaoAssinatura>
        </>}
        {os.assinatura_cliente_path && os.assinatura_tecnico_path ? <><Texto style={{ fontWeight: '700' }}>Conferir o documento</Texto><AcoesPdf tipo="os" id={os.id} rotulo={`Ordem de serviço #${os.numero} - ${empresa?.nome ?? ''}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={os.numero} empresa={empresa?.nome} /></> : null}
      </>;
    }
  };

  const salvoTxt = p.salvando ? 'Salvando…' : (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'Aguardando sincronização (sem internet)' : p.salvoEm ? `Salvo às ${p.salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Salvamento automático ativo';

  // Situação de cada etapa: verde = preenchida, amarelo = pendência real (apontamento aberto ou preenchimento parcial), cinza = ainda não usada (opcional não vira pendência).
  const chaveEtapas = `etapas-os-${os.id}`;
  const [confirmadas, setConfirmadas] = useState<string[]>(() => { try { return JSON.parse((typeof localStorage !== 'undefined' && localStorage.getItem(chaveEtapas)) || '[]'); } catch { return []; } });
  const confirmar = (id: string) => setConfirmadas((l) => { if (l.includes(id)) return l; const n = [...l, id]; try { localStorage.setItem(chaveEtapas, JSON.stringify(n)); } catch {} return n; });
  // Fotos e Testes: passar por "Salvar e avançar" confirma a etapa (sem foto = amarelo, de acordo); sem passar = vermelho.
  const statusTopico = (id: TopicoId): 'ok' | 'pend' | 'vazio' | 'verm' => {
    const b = statusBase(id); if (b === 'ok') return b;
    if (id === 'fotos' || id === 'qualidade') return confirmadas.includes(id) ? (id === 'fotos' ? 'pend' : 'ok') : b === 'pend' ? b : 'verm';
    return b;
  };
  const statusBase = (id: TopicoId): 'ok' | 'pend' | 'vazio' => {
    const tem = (...tp: string[]) => itens.some((i) => tp.includes(i.tipo));
    switch (id) {
      case 'cadastro': return String((os as any).descricao ?? '').trim() ? 'ok' : 'pend';
      case 'geral': return 'ok';
      case 'km': return kmPend ? 'pend' : data.deslocamentos.length ? 'ok' : 'vazio';
      case 'km_ini': return data.deslocamentos.some((d) => d.km_ini != null) ? 'ok' : 'vazio';
      case 'km_fim': return kmPend ? 'pend' : data.deslocamentos.some((d) => d.km_fim != null) ? 'ok' : 'vazio';
      case 'horas': return emAndamento ? 'pend' : (os.iniciado_em || os.horas_manual_seg != null) ? 'ok' : 'vazio';
      case 'servicos': return tem('servico') ? 'ok' : 'vazio';
      case 'pecas': return tem('peca', 'material') ? 'ok' : 'vazio';
      case 'despesas': return tem('despesa') ? 'ok' : 'vazio';
      case 'orcamento': return (os as any).orcamento_dispensado_em || orcAprovado ? 'ok' : orcAguardando ? 'pend' : 'vazio';
      case 'diagnostico': return campos.diagnostico.trim() && campos.servico.trim() ? 'ok' : campos.diagnostico.trim() || campos.servico.trim() ? 'pend' : 'vazio';
      case 'fotos': { const a = midias.some((x) => x.tipo === 'foto' && x.fase === 'antes'); const d = midias.some((x) => x.tipo === 'foto' && x.fase === 'depois'); if (os.tipo_negocio === 'interna') return a && d ? 'ok' : a || d ? 'pend' : 'vazio'; return midias.some((x) => x.tipo === 'foto') ? 'ok' : 'vazio'; }
      case 'pronta': return retQ.data?.pronto_em ? 'ok' : 'vazio';
      case 'assinaturas': return os.assinatura_cliente_path && os.assinatura_tecnico_path ? 'ok' : os.assinatura_cliente_path || os.assinatura_tecnico_path ? 'pend' : 'vazio';
      case 'financeiro': return itens.length || os.status === 'concluida' ? 'ok' : 'vazio';
      case 'pagamento': return confirmadas.includes('pagamento') || os.status === 'concluida' ? 'ok' : 'vazio';
      default: return 'vazio';
    }
  };
  const COR_STATUS = { ok: '#16A34A', pend: '#F59E0B', vazio: '#9CA3AF', verm: '#DC2626' } as const;
  const idxAtual = topicos.findIndex((x) => x.id === topico); const proximo = topicos[idxAtual + 1]; const anterior = topicos[idxAtual - 1];
  const rolarTopo = () => { rolarTelaAoTopo(); setTimeout(rolarTelaAoTopo, 60); };
  const primeiraEtapa = useRef(true);
  useEffect(() => { if (primeiraEtapa.current) { primeiraEtapa.current = false; return; } rolarTopo(); // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topico, finalizar]);
  const [avancando, setAvancando] = useState(false);
  const [estSalvar, setEstSalvar] = useState<'normal' | 'salvo' | 'erro'>('normal'); const [msgSalvar, setMsgSalvar] = useState<string | null>(null);
  const salvarEAvancar = async () => {
    setMsgSalvar(null); setEstSalvar('normal');
    if (topico === 'pagamento') { const e = validarPagamento(condPag); if (e) { setAviso(e); setMsgSalvar(e); setEstSalvar('erro'); return; } }
    setAvancando(true);
    try { if (topico === 'cadastro') await cadSalvar.current?.(); else await p.salvarAgora?.(); } catch (e: any) { setAvancando(false); const m = e?.message ?? 'Não foi possível salvar esta etapa. Tente novamente.'; setAviso(m); setMsgSalvar(m); setEstSalvar('erro'); return; }
    try { confirmar(topico); setEstSalvar('salvo'); await new Promise((r) => setTimeout(r, 1000)); if (proximo) ir(proximo.id); else setFinalizar(true); rolarTopo(); } finally { setAvancando(false); setEstSalvar('normal'); }
  };
  const continuarEtapa = () => { confirmar(topico); if (proximo) ir(proximo.id); else setFinalizar(true); rolarTopo(); };
  const proprioAvanco = topico === 'km_ini' || topico === 'km_fim'; const deslKey = data.deslocamentos.map((d) => `${d.id}:${d.km_ini}:${d.km_fim}:${d.foto_ini_path ? 1 : 0}${d.foto_fim_path ? 1 : 0}`).join('|');
  const navEtapas = !finalizar && os.status !== 'cancelada' ? (
    <View testID="nav-etapas" style={{ marginTop: 8, gap: 6 }}><View style={{ flexDirection: 'row', gap: 10 }}>
      <Botao titulo="Voltar" variante="secundario" icone="arrow-back" onPress={() => { if (anterior) { ir(anterior.id); rolarTopo(); } }} desabilitado={!anterior || avancando} testID="etapa-voltar" style={{ flex: 1, minHeight: 46 }} />
      {proprioAvanco ? null : (() => { const rot = topico === 'financeiro' || topico === 'pagamento' ? 'Salvar e continuar' : proximo ? 'Salvar e avançar' : 'Salvar e revisar'; const salvo = estSalvar === 'salvo'; const erro = estSalvar === 'erro';
        if (!salvo && !erro) return <Botao titulo={rot} onPress={() => void salvarEAvancar()} carregando={avancando} testID="etapa-avancar" style={{ flex: 2, minHeight: 46 }} />;
        return (
          <Pressable testID="etapa-avancar" accessibilityRole="button" accessibilityLabel={salvo ? 'Salvo' : 'Tentar salvar novamente'} accessibilityState={{ busy: salvo }} disabled={salvo} onPress={() => void salvarEAvancar()}
            style={{ flex: 2, minHeight: 46, borderRadius: 10, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 8, backgroundColor: salvo ? (tema.claro ? '#E5EFE8' : '#1F3A2A') : tema.card, borderWidth: 1, borderColor: salvo ? (tema.claro ? '#BFD9C8' : '#2C4636') : tema.danger }}>
            {salvo ? <Ionicons name="checkmark" size={20} color={tema.claro ? '#166534' : '#4ADE80'} /> : null}
            <Text style={{ color: salvo ? (tema.claro ? '#166534' : '#4ADE80') : tema.danger, fontSize: 15, fontWeight: '600' }}>{salvo ? 'Salvo' : 'Tentar salvar novamente'}</Text>
          </Pressable>); })()}
    </View>{estSalvar === 'erro' && msgSalvar ? <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }} accessibilityRole="alert"><Ionicons name="warning-outline" size={16} color={tema.danger} /><Text style={{ color: tema.danger, fontSize: 13, flex: 1 }}>{msgSalvar}</Text></View> : null}</View>) : null;
  const L = useLayout(); const desk = L.desktop && Platform.OS === 'web';
  const botaoFinal = <Botao titulo={pend.length ? `Finalizar O.S. (${pend.length} pendência${pend.length > 1 ? 's' : ''})` : 'Finalizar O.S.'} onPress={() => setFinalizar(true)} testID="finalizar-os" style={{ minHeight: 56 }} />;
  const botoesTopicos = topicos.map((tp) => { const ativo = !finalizar && tp.id === topico; const alerta = ((tp.id === 'km' || tp.id === 'km_fim') && kmPend) || (tp.id === 'horas' && emAndamento); const st = statusTopico(tp.id);
    return desk ? (
      <Pressable key={tp.id} onPress={() => ir(tp.id)} accessibilityRole="button" accessibilityLabel={`Tópico ${tp.rotulo}`} testID={`topico-${tp.id}`}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44, paddingHorizontal: 12, borderRadius: 10, backgroundColor: ativo ? MENU.sel : 'transparent' }}>
        {tp.id === 'cadastro' ? <Icone nome="IdentificationCard" tamanho={18} cor={ativo ? MENU.verde : MENU.texto} ativo={ativo} /> : <Ionicons name={tp.icone as any} size={18} color={ativo ? MENU.verde : MENU.texto} />}
        <Texto style={{ flex: 1, fontWeight: ativo ? '800' : '600', color: ativo ? MENU.verde : MENU.texto }}>{tp.rotulo}</Texto>
        {alerta ? <PontoPendente tamanho={9} testID={`pendente-${tp.id}`} /> : <View testID={`status-${tp.id}`} accessibilityLabel={`Etapa ${tp.rotulo}: ${st === 'ok' ? 'preenchida' : st === 'pend' ? 'com pendência' : st === 'verm' ? 'etapa não revisada' : 'não preenchida'}`} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: COR_STATUS[st] }} />}
      </Pressable>) : (
      <Pressable key={tp.id} onPress={() => ir(tp.id)} accessibilityRole="button" accessibilityLabel={`Tópico ${tp.rotulo}`} testID={`topico-${tp.id}`}
        onLayout={(e) => { abasPos.current[tp.id] = { x: e.nativeEvent.layout.x, w: e.nativeEvent.layout.width }; if (ativo) centralizarAba(tp.id); }}
        style={{ alignItems: 'center', justifyContent: 'center', minWidth: 78, minHeight: 64, paddingHorizontal: 8, gap: 4, borderBottomWidth: 3, borderBottomColor: ativo ? (tema.claro ? tema.premium : tema.primary) : 'transparent' }}>
        <View style={{ position: 'relative' }}>
          {tp.id === 'cadastro' ? <Icone nome="IdentificationCard" tamanho={22} cor={ativo ? (tema.claro ? tema.premium : tema.primary) : tema.muted} ativo={ativo} /> : <Ionicons name={tp.icone as any} size={22} color={ativo ? (tema.claro ? tema.premium : tema.primary) : tema.muted} />}
          <View style={{ position: 'absolute', top: -5, right: -9, borderRadius: 7, borderWidth: 2, borderColor: tema.card, padding: 0 }}>
            {alerta ? <PontoPendente tamanho={9} testID={`pendente-${tp.id}`} /> : <View testID={`status-${tp.id}`} accessibilityLabel={`Etapa ${tp.rotulo}: ${st === 'ok' ? 'preenchida' : st === 'pend' ? 'com pendência' : st === 'verm' ? 'etapa não revisada' : 'não preenchida'}`} style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: COR_STATUS[st] }} />}
          </View>
        </View>
        <Texto style={{ fontSize: 12, fontWeight: ativo ? '600' : '500', color: ativo ? (tema.claro ? tema.premium : tema.primary) : tema.muted }}>{tp.rotulo}</Texto>
      </Pressable>); });
  const [pendAberta, setPendAberta] = useState(false);
  const rodapeFixo = !finalizar && os.status !== 'cancelada' ? (
    <View testID="rodape-fixo" style={[{ backgroundColor: tema.card, borderTopWidth: 1, borderTopColor: tema.border, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 14, marginHorizontal: -16, marginTop: 8, gap: 8 }]}>
      {pend.length ? <Pressable testID="rodape-pendencias" accessibilityRole="button" accessibilityState={{ expanded: pendAberta }} accessibilityLabel={`${pend.length} pendência${pend.length > 1 ? 's' : ''} para finalizar`} onPress={() => setPendAberta(!pendAberta)} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 36 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="warning-outline" size={18} color="#A16207" /><Text style={{ color: '#A16207', fontWeight: '500', fontSize: 14 }}>{pend.length} pendência{pend.length > 1 ? 's' : ''} para finalizar</Text></View>
        <Ionicons name={pendAberta ? 'chevron-down' : 'chevron-up'} size={18} color="#A16207" />
      </Pressable> : null}
      {pend.length && pendAberta ? <View testID="rodape-lista-pendencias">{pend.map((x) => (
        <Pressable key={x.texto} onPress={() => { setPendAberta(false); ir(x.topico); rolarTopo(); }} accessibilityRole="button" style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8, minHeight: 40, borderTopWidth: 1, borderTopColor: tema.border }}>
          <Text style={{ color: tema.danger, fontSize: 14, flex: 1 }}>• {x.texto}</Text><Ionicons name="chevron-forward" size={16} color={tema.muted} />
        </Pressable>))}</View> : null}
      {navEtapas}
      {pend.length ? <Pressable testID="finalizar-os" accessibilityRole="button" onPress={() => setFinalizar(true)} style={{ alignItems: 'center', minHeight: 36, justifyContent: 'center' }}><Text style={{ color: tema.muted, fontSize: 13, fontWeight: '500' }}>Finalizar O.S. ({pend.length} pendência{pend.length > 1 ? 's' : ''})</Text></Pressable>
        : <Botao titulo="Finalizar O.S." onPress={() => setFinalizar(true)} testID="finalizar-os" icone="checkmark-circle-outline" style={{ minHeight: 46, backgroundColor: '#166534' }} />}
    </View>) : null;
  const barras = <>
    {emAndamento ? <>
      <BarraTempo os={os} valorHora={cobrarHora && vHora != null ? Number(vHora) : null} ocupado={m.pausar.isPending || m.retomar.isPending} onPausar={(motivo) => p.run(() => m.pausar.mutateAsync({ id: os.id, motivo }), 'Atendimento pausado.')} onRetomar={() => p.run(() => m.retomar.mutateAsync(os.id), 'Atendimento retomado.')} onEncerrar={() => void encerrar()} />
      {topico !== 'horas' ? <Pressable onPress={() => ir('horas')} testID="ir-horas"><Texto muted style={{ fontSize: 12, ...(desk ? { color: MENU.suave } : {}) }}>Abrir horas trabalhadas</Texto></Pressable> : null}
    </> : null}
    {kmPend && topico !== 'km' && topico !== 'km_fim' ? <Pressable onPress={() => ir(topicos.some((x) => x.id === 'km_fim') ? 'km_fim' : 'km')} testID="km-pendente"><Texto style={{ color: desk ? '#FBBF24' : '#b45309', fontWeight: '700', fontSize: 13 }}>● KM pendente: informe o KM final</Texto></Pressable> : null}
  </>;
  const painelFinal = <>
    <Titulo>{os.tipo_negocio === 'interna' ? 'Confirmar retirada e finalizar O.S.' : 'Finalizar O.S.'}</Titulo>
    {pend.length ? <Cartao testID="pendencias"><Texto style={{ fontWeight: '800', color: tema.danger }}>Pendências para finalizar (toque para resolver)</Texto>
      {pend.map((x) => <Pressable key={x.texto} onPress={() => ir(x.topico)} testID={`pend-${x.topico}`}><Texto style={{ color: tema.danger, paddingVertical: 4 }}>• {x.texto} ›</Texto></Pressable>)}</Cartao> : <Sucesso mensagem="Tudo certo para finalizar." />}
    {!desk ? <ResumoFinanceiro resumo={resumoFin} estimativa={rodando && !!estSeg} /> : null}
    {pode('desconto.conceder') ? <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" /> : null}
    <Texto muted>Ao finalizar, a O.S. é concluída e a conta a receber é gerada (pendente: o recebimento só conta quando o pagamento for registrado).</Texto>
    <Cartao testID="final-pagamento"><Texto style={{ fontWeight: '800' }}>Pagamento definido</Texto>
      <Texto muted>{rotuloForma(p.forma)} · {rotuloCondicao(p.condicao)}{p.condicao === 'a_prazo' || p.condicao === 'parcelado' ? ` · vencimento ${p.venc}` : ''}{p.condicao === 'parcelado' ? ` · ${p.parcelas}x` : ''}</Texto>
      <Pressable onPress={() => ir('pagamento')} testID="final-editar-pagamento"><Texto style={{ color: tema.primary, fontWeight: '700' }}>Alterar na etapa Pagamento ›</Texto></Pressable></Cartao>
    {os.tipo_negocio === 'interna' ? <>
      <Texto muted>Usa o nome, o CPF e a assinatura do responsável já coletados na etapa Assinaturas: nada é pedido de novo.</Texto>
      <Pressable testID="final-conferiu" accessibilityRole="checkbox" accessibilityState={{ checked: conferiu }} onPress={() => setConferiu(!conferiu)}
        style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 64, borderRadius: 14, borderWidth: 2, padding: 14, borderColor: conferiu ? '#16A34A' : '#F59E0B', backgroundColor: conferiu ? '#16A34A1A' : '#F59E0B1A' }}>
        <Ionicons name={conferiu ? 'checkbox' : 'square-outline'} size={32} color={conferiu ? '#16A34A' : '#F59E0B'} />
        <View style={{ flex: 1 }}><Text style={{ color: tema.fg, fontWeight: '800', fontSize: 16 }}>O cliente conferiu o aparelho e recebeu tudo</Text>
          <Text style={{ color: conferiu ? '#16A34A' : '#B45309', fontSize: 13, marginTop: 2 }}>{conferiu ? 'Conferência marcada' : 'Obrigatório: toque para marcar antes de confirmar a retirada'}</Text></View>
      </Pressable></> : null}
    <Botao titulo={os.tipo_negocio === 'interna' ? 'Confirmar retirada e finalizar O.S.' : 'Confirmar e finalizar O.S.'} onPress={confirmarFinal} carregando={p.finalizando} desabilitado={pend.length > 0 || (os.tipo_negocio === 'interna' && !conferiu)} testID="confirmar-finalizar" />
    <Botao titulo="Voltar ao atendimento" variante="secundario" onPress={() => setFinalizar(false)} />
  </>;

  if (desk) return (
    <View style={{ flexDirection: 'row', gap: 16, alignItems: 'flex-start' }} testID="os-desktop">
      <View style={{ width: 200, gap: 4, position: 'sticky' as any, top: 12, backgroundColor: MENU.fundo, borderRadius: 14, padding: 10 }} testID="topicos">
        <Texto style={{ fontSize: 12, paddingHorizontal: 12, color: MENU.suave, fontWeight: '800', letterSpacing: 0.8 }}>TÓPICOS</Texto>
        {botoesTopicos}
        <Texto style={{ fontSize: 12, paddingHorizontal: 12, marginTop: 8, color: MENU.suave }} testID="status-salvamento">{salvoTxt}</Texto>
      </View>
      <View style={{ flex: 1, minWidth: 0, gap: 12 }}>
        {aviso ? <Erro mensagem={aviso} /> : null}
        {finalizar ? painelFinal : <><ErroEtapa key={topico}><Chama f={renderConteudo} /></ErroEtapa>{navEtapas}</>}
      </View>
      <View style={{ width: 320, gap: 12, position: 'sticky' as any, top: 12, backgroundColor: MENU.fundo, borderRadius: 14, padding: 12 }} testID="resumo-lateral">
        <Cartao>
          <Texto style={{ fontWeight: '800' }}>Atendimento</Texto>
          <Texto muted>{os.clientes.nome}</Texto>
          {eq ? <Texto muted>{eq}</Texto> : null}
          <Texto muted>Técnico: {tecnico}</Texto>
          <Texto muted>{ROTULO_STATUS[os.status]} · {os.modalidade === 'hora_corrida' ? 'Hora corrida' : 'Valor fechado'}</Texto>
          {usaH && efSeg != null ? <Texto style={{ fontWeight: '700' }}>Horas: {formatDuracaoCurta(efSeg)}</Texto> : null}
          {usaK && kmSoma > 0 ? <Texto style={{ fontWeight: '700' }}>KM: {kmSoma.toLocaleString('pt-BR')}</Texto> : null}
        </Cartao>
        {barras}
        <ResumoFinanceiro resumo={resumoFin} estimativa={rodando && !!estSeg} />
        {!finalizar ? botaoFinal : null}
      </View>
    </View>
  );

  return (
    <View style={{ gap: 8 }}>
      <ScrollView ref={faixaRef} onLayout={(e) => { faixaLarg.current = e.nativeEvent.layout.width; }} horizontal showsHorizontalScrollIndicator={false} style={{ backgroundColor: tema.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: tema.border, borderRadius: 12, flexGrow: 0 }} contentContainerStyle={{ gap: 2, paddingHorizontal: 6 }} testID="topicos">{botoesTopicos}</ScrollView>
      <View testID="status-salvamento" accessibilityLabel={salvoTxt} style={[{ flexDirection: 'row', alignItems: 'center', gap: 5, alignSelf: 'flex-end', height: 18 }, ['servicos', 'pecas', 'despesas'].includes(String(topico)) ? { marginBottom: -26, zIndex: 2 } : null]} pointerEvents="none"><Ionicons name={p.salvando ? 'sync-outline' : (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'cloud-offline-outline' : 'checkmark-circle-outline'} size={14} color={tema.muted} /><Texto muted style={{ fontSize: 11 }}>{p.salvando ? 'Salvando…' : (typeof navigator !== 'undefined' && navigator.onLine === false) ? 'Sem internet' : p.salvoEm ? `Salvo ${p.salvoEm.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}` : 'Salvo'}</Texto></View>
      {aviso ? <Erro mensagem={aviso} /> : null}
      {barras}
      {finalizar ? painelFinal : <><ErroEtapa key={topico}><Chama f={renderConteudo} /></ErroEtapa>{rodapeFixo}</>}
    </View>
  );
}
