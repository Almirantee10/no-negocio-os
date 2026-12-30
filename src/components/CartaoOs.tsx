import React, { useState } from 'react';
import { Linking, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { corStatus } from '../lib/statusCor';
import { ROTULO_STATUS, type StatusOs } from '../lib/os';
import { gerarPdf } from '../lib/pdf';
import { Texto } from './ui';
import { useSessao } from '../lib/queries/sessao';
import { useOsMutations, useMoverOs } from '../lib/queries/os';
import { COLUNAS } from '../lib/kanban';
import { useEquipe } from '../lib/queries/equipe';
import { COR_NR, type ClasseNr } from '../lib/naoRecebidas';

const iniciais = (n?: string | null) => (n ?? '?').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
const dataHora = (v?: string | null) => (v ? new Date(v).toLocaleDateString('pt-BR') : '');
const PRIO: Record<string, { rotulo: string; cor: string; fundo: string }> = {
  alta: { rotulo: 'Alta', cor: '#C2410C', fundo: '#EA580C1F' },
  urgente: { rotulo: 'Urgente', cor: '#DC2626', fundo: '#DC26261F' },
};

function Campo2({ rotulo, valor }: { rotulo: string; valor?: string | null }) {
  const t = useTheme(); if (!valor) return null;
  return <View style={{ gap: 2 }}><Text style={{ color: t.muted, fontSize: 12 }}>{rotulo}</Text><Text style={{ color: t.fg, fontSize: 14, fontWeight: '600' }}>{valor}</Text></View>;
}

const brl = (n: number) => 'R$ ' + Number(n).toFixed(2).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const FORMA: Record<string, string> = { pix: 'PIX', dinheiro: 'Dinheiro', credito: 'Cartão de crédito', debito: 'Cartão de débito', boleto: 'Boleto', transferencia: 'Transferência bancária', outros: 'Outros', a_definir: 'A definir' };
// Informações financeiras do filtro "Não recebidas" (complemento; a estrutura do cartão não muda).
function BlocoNaoRecebida({ nr, forma, numero }: { nr: ClasseNr; forma?: string | null; numero: number }) {
  const t = useTheme(); const c = COR_NR[nr.st]; const par = (r: string, v: string) => <View style={{ gap: 2, minWidth: 96 }}><Text style={{ color: t.muted, fontSize: 12 }}>{r}</Text><Text style={{ color: t.fg, fontSize: 14, fontWeight: '700' }}>{v}</Text></View>;
  return (
    <View testID={`os-nr-${numero}`} style={{ gap: 8, borderRadius: 10, padding: 10, backgroundColor: c.fundo }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Text style={{ color: c.cor, fontWeight: '800', fontSize: 13 }}>{c.rotulo}</Text><Text style={{ color: t.muted, fontSize: 12 }}>· {nr.grupo === 'final' ? 'Finalizada' : 'Em aberto'}</Text></View>
      {nr.st === 'definir' ? <Text style={{ color: t.muted, fontSize: 13 }}>Valor a definir</Text> : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {par('Valor total', brl(nr.total))}{par('Recebido', brl(nr.recebido))}{par('Saldo a receber', brl(nr.saldo))}
          {forma ? par('Forma de pagamento', FORMA[forma] ?? forma) : null}{nr.venc ? par('Vencimento', nr.venc.split('-').reverse().join('/')) : null}
        </View>)}
    </View>);
}

// Cartão da O.S. (padrão único das abas de controle): topo (status, data, ⋮), centro (nº + duas colunas) e rodapé (Detalhes / Visualizar O.S.).
export type Selecao = { ativo: boolean; marcado: boolean; alternar: () => void; iniciar: () => void };
export function CartaoOs({ o, tecnico, atrasada, onPress, selecao }: { o: any; tecnico?: string | null; atrasada?: boolean; onPress: () => void; selecao?: Selecao }) {
  const t = useTheme(); const c = corStatus(o.status);
  const { pode } = useSessao() as any; const mut = useOsMutations(); const equipe = useEquipe(); const [tela, setTela] = useState<'menu' | 'prioridade' | 'responsavel' | 'status' | 'cancelar'>('menu'); const mover = useMoverOs(); const [msg, setMsg] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  const [menu, setMenu0] = useState(false); const setMenu = (v: boolean) => { setMenu0(v); if (v) { setTela('menu'); setMsg(null); } }; const [nome, setNome] = useState(false); const [copiado, setCopiado] = useState(false); const [erro, setErro] = useState<string | null>(null); const [pdf, setPdf] = useState(false);
  const num = String(o.numero).padStart(6, '0'); const prio = PRIO[o.prioridade as string];
  const encerrada = o.status === 'concluida' || o.status === 'cancelada';
  const rodando = !!o.iniciado_em && !o.encerrado_em && !o.pausado_em && o.modo_horas === 'automatico' && !encerrada;
  async function copiar() { try { await (globalThis as any).navigator?.clipboard?.writeText?.(num); setCopiado(true); setTimeout(() => setCopiado(false), 1500); } catch { /* sem permissão */ } }
  async function verPdf() { setErro(null); setPdf(true); try { const { url } = await gerarPdf('os', o.id); await Linking.openURL(url); } catch (e: any) { setErro(e?.message ?? 'Não foi possível gerar o PDF.'); } finally { setPdf(false); } }
  const status = ROTULO_STATUS[o.status as StatusOs] ?? o.status;
  const podeEditar = pode('os.editar') && !encerrada;
  async function salvar(campos: Record<string, unknown>, ok: string) {
    setSalvando(true); setMsg(null);
    try { await mut.atualizar.mutateAsync({ id: o.id, campos }); setMsg(ok); setTimeout(() => setMenu0(false), 900); }
    catch (e: any) { setMsg(e?.message ?? 'Não foi possível salvar. Tente novamente.'); } finally { setSalvando(false); }
  }
  async function moverPara(coluna: string, ok: string) {
    setSalvando(true); setMsg(null);
    try { const r = await mover.mutateAsync({ id: o.id, coluna }); if (r.ok) { setMsg(ok); setTimeout(() => setMenu0(false), 900); } else setMsg(r.erro ?? 'Não foi possível alterar o status.'); }
    catch (e: any) { setMsg(e?.message ?? 'Não foi possível alterar o status. Tente novamente.'); } finally { setSalvando(false); }
  }
  const podeStatus = podeEditar && o.tipo_negocio !== 'interna'; const podeCancelar = pode('os.cancelar') && !encerrada;
  const selecionando = !!selecao?.ativo;
  const abrir = () => { setMenu(false); onPress(); };
  return (
    <Pressable testID={`os-card-${o.numero}`} disabled={!selecionando} accessibilityRole={selecionando ? 'checkbox' : undefined} accessibilityState={selecionando ? { checked: !!selecao?.marcado } : undefined} onPress={selecao?.alternar} onLongPress={selecao && !selecionando ? selecao.iniciar : undefined} style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: selecao?.marcado ? 2 : 1, borderColor: selecao?.marcado ? t.primary : t.border, padding: 14, gap: 12 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        {selecionando ? <Ionicons name={selecao?.marcado ? 'checkbox' : 'square-outline'} size={22} color={selecao?.marcado ? t.primary : t.muted} /> : null}
        <View testID={`os-status-${o.numero}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: c.fundo, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 }}>
          <Ionicons name={c.icone as any} size={13} color={c.cor} /><Text style={{ color: c.cor, fontWeight: '700', fontSize: 12.5 }}>{status}</Text>
        </View>
        {prio ? <View style={{ backgroundColor: prio.fundo, borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 }}><Text style={{ color: prio.cor, fontWeight: '700', fontSize: 12 }}>{prio.rotulo}</Text></View> : null}
        <View style={{ flex: 1 }} />
        <Text style={{ color: t.muted, fontSize: 13 }}>{dataHora(o.criado_em)}</Text>
        <Pressable testID={`os-menu-${o.numero}`} accessibilityRole="button" accessibilityLabel={`Ações da O.S. ${o.numero}`} onPress={() => (selecionando ? selecao?.alternar() : setMenu(true))} hitSlop={10} style={{ minWidth: 32, minHeight: 32, alignItems: 'center', justifyContent: 'center' }}>
          <Ionicons name="ellipsis-vertical" size={18} color={t.muted} />
        </Pressable>
      </View>
      <View style={{ height: 1, backgroundColor: t.border }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Text style={{ color: t.fg, fontSize: 18, fontWeight: '700', letterSpacing: -0.2, fontVariant: ['tabular-nums'] }}>O.S. Nº {num}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel="Copiar número da O.S." onPress={copiar} hitSlop={10}><Ionicons name={copiado ? 'checkmark' : 'copy-outline'} size={17} color={copiado ? t.primary : t.muted} /></Pressable>
      </View>
      <View style={{ flexDirection: 'row', gap: 16 }}>
        <View style={{ flex: 1, gap: 10 }}><Campo2 rotulo="Cliente" valor={o.clientes?.nome} /><Campo2 rotulo="Equipamento" valor={o.equipamentos?.nome} /></View>
        <View style={{ flex: 1, gap: 10 }}>
          <Campo2 rotulo="Tipo de atendimento" valor={o.tipos_atendimento?.nome} />
          {tecnico ? (
            <View style={{ gap: 4 }}>
              <Text style={{ color: t.muted, fontSize: 12 }}>Responsável</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={`Responsável: ${tecnico}`} onPress={() => setNome((v) => !v)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <View style={{ width: 30, height: 30, borderRadius: 15, backgroundColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontSize: 12, fontWeight: '800' }}>{iniciais(tecnico)}</Text></View>
                {nome ? <Text style={{ color: t.fg, fontSize: 14, fontWeight: '600', flexShrink: 1 }}>{tecnico}</Text> : null}
              </Pressable>
            </View>) : null}
        </View>
      </View>
      {rodando || atrasada ? (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
          {rodando ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Ionicons name="timer-outline" size={15} color="#16A34A" /><Text style={{ color: '#16A34A', fontSize: 13, fontWeight: '600' }}>Hora técnica em andamento</Text></View> : null}
          {atrasada ? <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}><Ionicons name="alert-circle-outline" size={15} color="#DC2626" /><Text style={{ color: '#DC2626', fontSize: 13, fontWeight: '600' }}>Atrasada</Text></View> : null}
        </View>) : null}
      {o.nr ? <BlocoNaoRecebida nr={o.nr} forma={o.forma_pagamento} numero={o.numero} /> : null}
      <View style={{ height: 1, backgroundColor: t.border }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Pressable testID={`os-abrir-${o.numero}`} accessibilityRole="button" accessibilityLabel={`Detalhes da O.S. ${o.numero}`} onPress={selecionando ? selecao?.alternar : onPress} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: t.claro ? t.premium : t.primary, borderRadius: 8, paddingHorizontal: 14, minHeight: 40 }}>
          <Ionicons name="document-text-outline" size={16} color={t.onPrimary} /><Text style={{ color: t.onPrimary, fontWeight: '700', fontSize: 14 }}>Detalhes</Text>
        </Pressable>
        <Pressable testID={`os-pdf-${o.numero}`} accessibilityRole="button" accessibilityLabel={`Visualizar a O.S. ${o.numero}`} onPress={selecionando ? selecao?.alternar : verPdf} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 6 }}>
          <Ionicons name="document-outline" size={17} color={t.muted} /><Text style={{ color: t.muted, fontSize: 14, fontWeight: '600' }}>{pdf ? 'Gerando…' : 'Visualizar O.S.'}</Text>
        </Pressable>
      </View>
      {erro ? <Text style={{ color: t.danger, fontSize: 13 }}>{erro}</Text> : null}
      <Modal transparent visible={menu} animationType="fade" onRequestClose={() => setMenu(false)}>
        <Pressable accessibilityLabel="Fechar menu" onPress={() => setMenu(false)} style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', justifyContent: 'flex-end', alignItems: 'center' }}>
          <View style={{ width: '100%', maxWidth: 520, backgroundColor: t.card, borderTopLeftRadius: 16, borderTopRightRadius: 16, padding: 16, paddingBottom: 24, borderWidth: 1, borderColor: t.border, maxHeight: '92%' }}>
          <ScrollView showsVerticalScrollIndicator keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 4, paddingBottom: 8 }}>
            <Text style={{ color: t.fg, fontSize: 17, fontWeight: '800' }}>O.S. Nº {num}</Text>
            <Text style={{ color: t.muted, fontSize: 14, marginBottom: 8 }}>{o.clientes?.nome}</Text>
            {tela === 'menu' ? ([
              { r: 'Visualizar detalhes', i: 'eye-outline', f: abrir },
              ...(podeEditar ? [{ r: 'Alterar responsável', i: 'people-outline', f: () => setTela('responsavel') }, { r: 'Alterar prioridade', i: 'flag-outline', f: () => setTela('prioridade') }] : []),
              ...(selecao ? [{ r: 'Selecionar', i: 'checkbox-outline', f: () => { setMenu0(false); selecao.iniciar(); } }] : []),
              ...(podeStatus ? [{ r: 'Alterar status', i: 'sync-outline', f: () => setTela('status') }] : []),
              ...(pode('os.criar') ? [{ r: 'Duplicar O.S.', i: 'duplicate-outline', f: () => { setMenu0(false); router.push(`/os/nova?copiar=${o.id}` as any); } }] : []),
              { r: 'Visualizar O.S. (PDF)', i: 'document-outline', f: () => { setMenu0(false); void verPdf(); } },
              { r: 'Copiar número', i: 'copy-outline', f: () => { setMenu0(false); void copiar(); } },
              ...(podeCancelar ? [{ r: 'Cancelar O.S.', i: 'close-circle-outline', f: () => setTela('cancelar'), perigo: true }] : []),
            ] as any[]).map((m) => (
              <Pressable key={m.r} accessibilityRole="button" accessibilityLabel={m.r} onPress={m.f} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 48 }}>
                <Ionicons name={m.i as any} size={20} color={m.perigo ? t.danger : t.fg} /><Text style={{ color: m.perigo ? t.danger : t.fg, fontSize: 16 }}>{m.r}</Text>
              </Pressable>)) : (
              <View style={{ gap: 2 }}>
                <Pressable accessibilityRole="button" onPress={() => { setTela('menu'); setMsg(null); }} style={{ minHeight: 40, justifyContent: 'center' }}><Text style={{ color: t.muted, fontWeight: '700' }}>‹ Voltar</Text></Pressable>
                <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16, marginBottom: 4 }}>{tela === 'prioridade' ? 'Alterar prioridade' : tela === 'status' ? 'Alterar status' : tela === 'cancelar' ? 'Cancelar ordem de serviço?' : 'Alterar responsável'}</Text>
                {tela === 'cancelar' ? (
                  <View style={{ gap: 10 }}>
                    <Text style={{ color: t.muted, fontSize: 14 }}>Esta ação alterará o status da O.S. Nº {num} para cancelada. A O.S. cancelada não poderá mais ser movimentada.</Text>
                    <View style={{ flexDirection: 'row', gap: 8 }}>
                      <Pressable accessibilityRole="button" onPress={() => { setTela('menu'); setMsg(null); }} style={{ flex: 1, minHeight: 44, borderRadius: 10, borderWidth: 1, borderColor: t.border, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: t.fg, fontWeight: '700' }}>Voltar</Text></Pressable>
                      <Pressable testID="confirmar-cancelamento" accessibilityRole="button" disabled={salvando} onPress={() => void moverPara('canceladas', 'O.S. cancelada.')} style={{ flex: 1, minHeight: 44, borderRadius: 10, backgroundColor: t.danger, alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '800' }}>{salvando ? 'Cancelando…' : 'Confirmar cancelamento'}</Text></Pressable>
                    </View>
                  </View>
                ) : tela === 'status' ? COLUNAS.filter((c) => c.id !== 'finalizadas' && c.id !== 'canceladas').map((c) => (
                  <Pressable key={c.id} testID={`status-${c.id}`} accessibilityRole="button" disabled={salvando} onPress={() => void moverPara(c.id, `Status alterado para ${c.rotulo}.`)} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                    <Ionicons name="ellipse-outline" size={18} color={t.muted} /><Text style={{ color: t.fg, fontSize: 16 }}>{c.rotulo}</Text>
                  </Pressable>)) : tela === 'prioridade' ? [['baixa', 'Baixa'], ['normal', 'Normal'], ['alta', 'Alta'], ['urgente', 'Urgente']].map(([id, r]) => (
                  <Pressable key={id} testID={`prio-${id}`} accessibilityRole="button" disabled={salvando} onPress={() => (o.prioridade === id ? setMenu0(false) : void salvar({ prioridade: id }, 'Prioridade atualizada.'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                    <Ionicons name={o.prioridade === id ? 'radio-button-on' : 'radio-button-off'} size={20} color={o.prioridade === id ? t.primary : t.muted} /><Text style={{ color: t.fg, fontSize: 16 }}>{r}</Text>
                  </Pressable>)) : equipe.isLoading ? <Text style={{ color: t.muted }}>Carregando equipe…</Text> : (equipe.data ?? []).filter((m) => m.ativo).map((m) => (
                  <Pressable key={m.user_id} testID={`resp-${m.user_id}`} accessibilityRole="button" disabled={salvando} onPress={() => (o.tecnico_id === m.user_id ? setMenu0(false) : void salvar({ tecnico_id: m.user_id }, 'Responsável atualizado.'))} style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 46 }}>
                    <Ionicons name={o.tecnico_id === m.user_id ? 'radio-button-on' : 'radio-button-off'} size={20} color={o.tecnico_id === m.user_id ? t.primary : t.muted} /><Text style={{ color: t.fg, fontSize: 16 }}>{m.nome}{m.eu ? ' (você)' : ''}</Text>
                  </Pressable>))}
              </View>)}
            {msg ? <Text accessibilityLiveRegion="polite" style={{ color: /atualizad[oa]\.$|cancelada\.$|^Status alterado/.test(msg) ? t.primary : t.danger, fontWeight: '600', marginTop: 6 }}>{msg}</Text> : null}
          </ScrollView>
          </View>
        </Pressable>
      </Modal>
    </Pressable>
  );
}
