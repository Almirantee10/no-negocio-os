import React, { useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { formatBRL, parseBRL } from '../lib/money';
import { whatsappLink } from '../lib/schemas/cliente';
import { VincularOrcamento } from './OrcamentoOs';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto, Titulo } from './ui';

export const RESULTADOS = [{ id: 'reparavel', rotulo: 'Tem reparo' }, { id: 'aguardando_pecas', rotulo: 'Aguardando peças' }, { id: 'sem_reparo', rotulo: 'Sem reparo' }] as const;
const ROT_STATUS: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado ao cliente', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido' };

type Diag = { defeito_constatado: string | null; causa_provavel: string | null; solucao_proposta: string | null; prazo_dias: number | null; cobra_diagnostico: boolean; valor_diagnostico: number; resultado: string | null };
type Orc = { id: string; numero: number; status: string; tipo: string; versao: number; total: number };

// Diagnóstico técnico da assistência interna: laudo, taxa opcional, orçamento ligado à O.S. (inicial/complementar), aprovação e devolução sem reparo.
export function Diagnostico({ os, editavel, cliente }: { os: { id: string; numero: number; clientes: { nome: string; whatsapp: string | null } }; editavel: boolean; cliente: string }) {
  const { empresa, pode } = useSessao() as any; const router = useRouter(); const qc = useQueryClient();
  const dq = useQuery({ queryKey: ['diagnostico', os.id], queryFn: async () => { const { data, error } = await supabase.from('os_diagnostico').select('defeito_constatado,causa_provavel,solucao_proposta,prazo_dias,cobra_diagnostico,valor_diagnostico,resultado').eq('os_id', os.id).maybeSingle(); if (error) throw error; return data as Diag | null; } });
  const oq = useQuery({ queryKey: ['orcs-os', os.id], queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status,tipo,versao').eq('os_id', os.id).order('numero'); if (error) throw error;
    const ids = (data ?? []).map((o: any) => o.id); const { data: tot } = ids.length ? await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids) : { data: [] as any[] };
    const m = new Map((tot ?? []).map((t: any) => [t.orcamento_id, Number(t.total)])); return (data ?? []).map((o: any) => ({ ...o, total: m.get(o.id) ?? 0 })) as Orc[]; } });
  const [f, setF] = useState({ defeito: '', causa: '', solucao: '', prazo: '', cobra: false, valor: '', resultado: null as string | null }); const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { if (dq.isLoading || pronto) return; const d = dq.data; if (d) setF({ defeito: d.defeito_constatado ?? '', causa: d.causa_provavel ?? '', solucao: d.solucao_proposta ?? '', prazo: d.prazo_dias == null ? '' : String(d.prazo_dias), cobra: d.cobra_diagnostico, valor: d.valor_diagnostico ? Number(d.valor_diagnostico).toFixed(2).replace('.', ',') : '', resultado: d.resultado }); setPronto(true); }, [dq.isLoading, dq.data, pronto]);
  const inval = () => { void qc.invalidateQueries({ queryKey: ['diagnostico', os.id] }); void qc.invalidateQueries({ queryKey: ['orcs-os', os.id] }); void qc.invalidateQueries({ queryKey: ['os'] }); void qc.invalidateQueries({ queryKey: ['orcamentos'] }); };
  const salvar = useMutation({ mutationFn: async () => {
    const valor = f.cobra ? parseBRL(f.valor) : 0; if (f.cobra && !(valor > 0)) throw new Error('Informe o valor do diagnóstico ou desmarque a cobrança.');
    const prazo = f.prazo.trim() === '' ? null : Number(f.prazo); if (prazo != null && !(Number.isInteger(prazo) && prazo >= 0)) throw new Error('Prazo em dias inválido.');
    const { error } = await supabase.from('os_diagnostico').upsert({ os_id: os.id, empresa_id: empresa.id, defeito_constatado: f.defeito.trim() || null, causa_provavel: f.causa.trim() || null, solucao_proposta: f.solucao.trim() || null, prazo_dias: prazo, cobra_diagnostico: f.cobra, valor_diagnostico: valor, resultado: f.resultado }, { onConflict: 'os_id' });
    if (error) throw new Error(error.message.includes('encerrada') ? 'A O.S. está encerrada.' : 'Não foi possível salvar o diagnóstico. Tente novamente.'); }, onSuccess: () => { setOk('Diagnóstico salvo.'); inval(); }, onError: (e: any) => { setOk(null); setErro(e.message); } });
  const gerar = useMutation({ mutationFn: async (tipo: 'inicial' | 'complementar') => { const { data, error } = await supabase.rpc('os_gerar_orcamento', { p_os: os.id, p_tipo: tipo }); if (error) throw new Error(error.message.includes('LOS41') || error.message.includes('Já existe') ? 'Já existe um orçamento inicial ativo.' : error.message.includes('inicial aprovado') ? 'O complementar exige o orçamento inicial aprovado.' : 'Não foi possível gerar o orçamento.'); return data as string; },
    onSuccess: (id) => { inval(); router.push(`/orcamentos/${id}`); }, onError: (e: any) => setErro(e.message) });
  const semReparo = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc('os_sem_reparo', { p_os: os.id }); if (error) throw new Error('Não foi possível registrar a devolução sem reparo.'); }, onSuccess: () => { setOk('Devolução sem reparo registrada. Siga para a revisão e a finalização.'); setF((x) => ({ ...x, resultado: 'sem_reparo' })); inval(); }, onError: (e: any) => setErro(e.message) });
  const [confirmaSR, setConfirmaSR] = useState(false);
  if (!pronto || oq.isLoading) return null;
  const orcs = oq.data ?? []; const inicial = orcs.find((o) => o.tipo === 'inicial' && o.status !== 'recusado' && o.status !== 'vencido'); const temAprovado = orcs.some((o) => o.tipo === 'inicial' && o.status === 'aprovado');
  const podeOrc = pode('orcamento.criar') && editavel; const msgOk = f.resultado === 'sem_reparo';
  const msgWhats = `Olá, ${cliente}! Diagnóstico da O.S. #${os.numero} em ${empresa?.nome ?? ''}: ${f.defeito || 'defeito analisado'}.${f.solucao ? ` Solução: ${f.solucao}.` : ''}${f.resultado === 'sem_reparo' ? ' O equipamento não tem reparo viável.' : ''}`;
  return (
    <View style={{ gap: 10 }} testID="diagnostico">
      <Titulo>Diagnóstico técnico</Titulo>
      <Campo rotulo="Defeito constatado" value={f.defeito} onChangeText={(v) => setF({ ...f, defeito: v })} multiline editable={editavel} testID="diag-defeito" />
      <Campo rotulo="Causa provável" value={f.causa} onChangeText={(v) => setF({ ...f, causa: v })} multiline editable={editavel} testID="diag-causa" />
      <Campo rotulo="Solução proposta" value={f.solucao} onChangeText={(v) => setF({ ...f, solucao: v })} multiline editable={editavel} testID="diag-solucao" />
      <Campo rotulo="Prazo estimado (dias)" value={f.prazo} onChangeText={(v) => setF({ ...f, prazo: v.replace(/\D/g, '') })} keyboardType="number-pad" editable={editavel} testID="diag-prazo" />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        <Chip rotulo={f.cobra ? 'Cobrar diagnóstico: sim' : 'Cobrar diagnóstico: não'} ativo={f.cobra} onPress={() => editavel && setF({ ...f, cobra: !f.cobra })} testID="diag-cobra" />
      </View>
      {f.cobra ? <Campo rotulo="Valor do diagnóstico (R$)" value={f.valor} onChangeText={(v) => setF({ ...f, valor: v })} keyboardType="decimal-pad" editable={editavel} testID="diag-valor" /> : null}
      <Texto style={{ fontWeight: '700' }}>Resultado</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{RESULTADOS.filter((r) => r.id !== 'sem_reparo').map((r) => <Chip key={r.id} rotulo={r.rotulo} ativo={f.resultado === r.id} onPress={() => editavel && setF({ ...f, resultado: r.id })} testID={`diag-res-${r.id}`} />)}{msgOk ? <Chip rotulo="Sem reparo" ativo onPress={() => {}} /> : null}</View>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      {editavel ? <Botao titulo="Salvar diagnóstico" onPress={() => { setErro(null); setOk(null); salvar.mutate(); }} carregando={salvar.isPending} testID="diag-salvar" /> : null}
      <Titulo>Orçamento da assistência</Titulo>
      {!orcs.length ? <Texto muted>Orçamento opcional: gere ou vincule um quando quiser, ou siga o reparo sem ele.</Texto> : orcs.map((o) => (
        <Cartao key={o.id} testID={`orc-os-${o.numero}`}><Texto style={{ fontWeight: '700' }}>Orçamento #{o.numero} · {o.tipo === 'complementar' ? 'Complementar' : 'Inicial'} · v{o.versao}</Texto><Texto muted>{ROT_STATUS[o.status] ?? o.status} · {formatBRL(o.total)}</Texto>
          <Botao titulo="Abrir orçamento" variante="secundario" onPress={() => router.push(`/orcamentos/${o.id}`)} testID={`abrir-orc-${o.numero}`} /></Cartao>))}
      {podeOrc && !inicial && f.resultado !== 'sem_reparo' ? <Botao titulo="Gerar orçamento" onPress={() => { setErro(null); gerar.mutate('inicial'); }} carregando={gerar.isPending} testID="gerar-orcamento" /> : null}
      {podeOrc && !inicial && f.resultado !== 'sem_reparo' ? <VincularOrcamento osId={os.id} clienteId={(os as any).cliente_id} /> : null}
      {podeOrc && temAprovado ? <Botao titulo="Orçamento complementar" variante="secundario" onPress={() => { setErro(null); gerar.mutate('complementar'); }} testID="orc-complementar" /> : null}
      {os.clientes.whatsapp && (f.defeito || f.solucao) ? <Botao titulo="Enviar diagnóstico por WhatsApp" variante="secundario" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp ?? '', msgWhats))} testID="diag-whats" /> : null}
      {editavel && f.resultado !== 'sem_reparo' ? (confirmaSR
        ? <Cartao testID="confirma-sem-reparo"><Texto style={{ fontWeight: '700' }}>Devolver sem reparo?</Texto><Texto muted>Os itens da O.S. serão removidos{f.cobra ? ' e só a taxa de diagnóstico será cobrada' : ''}. Orçamentos em aberto serão recusados.</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setConfirmaSR(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar" variante="perigo" onPress={() => { setConfirmaSR(false); setErro(null); semReparo.mutate(); }} carregando={semReparo.isPending} testID="confirmar-sem-reparo" style={{ flex: 1 }} /></View></Cartao>
        : <Botao titulo="Devolver sem reparo" variante="perigoSec" onPress={() => setConfirmaSR(true)} testID="sem-reparo" />) : null}
    </View>
  );
}
