import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { formatBRL } from '../lib/money';
import { Botao, Cartao, Erro, Texto, Titulo } from './ui';

const ROT: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado ao cliente', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido' };
type Livre = { id: string; numero: number; status: string; total: number };

// Lista os orçamentos do cliente ainda sem O.S. e vincula o escolhido a esta O.S. (opcional, nunca bloqueia nada).
export function VincularOrcamento({ osId, clienteId, onFeito, rotulo = 'Vincular orçamento existente' }: { osId: string; clienteId: string; onFeito?: () => void; rotulo?: string }) {
  const t = useTheme(); const qc = useQueryClient(); const [aberto, setAberto] = useState(false); const [erro, setErro] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['orcs-livres', clienteId], enabled: aberto, queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status').eq('cliente_id', clienteId).is('os_id', null).in('status', ['rascunho', 'enviado', 'visualizado', 'aprovado']).order('numero', { ascending: false }); if (error) throw error;
    const ids = (data ?? []).map((o: any) => o.id); const { data: tot } = ids.length ? await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids) : { data: [] as any[] };
    const m = new Map((tot ?? []).map((x: any) => [x.orcamento_id, Number(x.total)])); return (data ?? []).map((o: any) => ({ ...o, total: m.get(o.id) ?? 0 })) as Livre[]; } });
  const vincular = useMutation({ mutationFn: async (orc: string) => { const { error } = await supabase.rpc('os_vincular_orcamento', { p_os: osId, p_orc: orc }); if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 140) || 'Não foi possível vincular.'); },
    onSuccess: () => { setAberto(false); for (const k of ['orcs-os', 'orcs-livres', 'os', 'diagnostico', 'orcamentos']) void qc.invalidateQueries({ queryKey: [k] }); onFeito?.(); }, onError: (e: any) => setErro(e.message) });
  return (<>
    <Botao titulo={rotulo} variante="secundario" onPress={() => { setErro(null); setAberto(true); }} testID="vincular-orcamento" />
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
      <View style={{ flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 16 }}>
        <View style={{ maxHeight: '85%', borderRadius: 18, backgroundColor: t.bg, padding: 16, gap: 10, borderWidth: 1, borderColor: t.border }}>
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>Vincular orçamento</Text>
          <Text style={{ color: t.muted }}>Orçamentos deste cliente que ainda não estão em nenhuma O.S.</Text>
          {erro ? <Erro mensagem={erro} /> : null}
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {q.isLoading ? <Texto muted>Carregando…</Texto> : !(q.data ?? []).length ? <Texto muted>Nenhum orçamento disponível para este cliente.</Texto> :
              (q.data ?? []).map((o) => (
                <Pressable key={o.id} testID={`vinc-orc-${o.numero}`} accessibilityRole="button" onPress={() => { setErro(null); vincular.mutate(o.id); }} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, padding: 12 }}>
                  <Text style={{ color: t.fg, fontWeight: '800' }}>Orçamento #{o.numero} · {formatBRL(o.total)}</Text><Text style={{ color: t.muted }}>{ROT[o.status] ?? o.status}</Text></Pressable>))}
          </ScrollView>
          <Botao titulo="Fechar" variante="secundario" onPress={() => setAberto(false)} />
        </View>
      </View>
    </Modal></>);
}

// Orçamento opcional dentro da O.S. (valor fechado): criar, vincular, abrir/editar. Nunca é pré-requisito para executar o serviço.
export function OrcamentoOs({ os, editavel }: { os: { id: string; numero: number; cliente_id: string }; editavel: boolean }) {
  const { pode } = useSessao() as any; const router = useRouter(); const qc = useQueryClient(); const [erro, setErro] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['orcs-os', os.id], queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status,tipo,versao').eq('os_id', os.id).order('numero'); if (error) throw error;
    const ids = (data ?? []).map((o: any) => o.id); const { data: tot } = ids.length ? await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids) : { data: [] as any[] };
    const m = new Map((tot ?? []).map((x: any) => [x.orcamento_id, Number(x.total)])); return (data ?? []).map((o: any) => ({ ...o, total: m.get(o.id) ?? 0 })) as (Livre & { tipo: string; versao: number })[]; } });
  const gerar = useMutation({ mutationFn: async () => { const { data, error } = await supabase.rpc('os_gerar_orcamento', { p_os: os.id, p_tipo: 'inicial' }); if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 140) || 'Não foi possível criar o orçamento.'); return data as string; },
    onSuccess: (id) => { void qc.invalidateQueries({ queryKey: ['orcs-os', os.id] }); router.push(`/orcamentos/${id}`); }, onError: (e: any) => setErro(e.message) });
  const orcs = q.data ?? []; const podeOrc = pode('orcamento.criar') && editavel; const temInicial = orcs.some((o) => o.tipo === 'inicial' && !['recusado', 'vencido'].includes(o.status));
  return (
    <View style={{ gap: 8 }} testID="orcamento-os">
      <Titulo>Orçamento (opcional)</Titulo>
      <Texto muted>Você pode criar ou vincular um orçamento a qualquer momento, ou seguir sem ele. Ele não é necessário para executar a O.S.</Texto>
      {orcs.map((o) => (
        <Cartao key={o.id} testID={`orc-os-${o.numero}`}>
          <Texto style={{ fontWeight: '700' }}>Orçamento #{o.numero} · v{o.versao} · {formatBRL(o.total)}</Texto>
          <Texto muted>{ROT[o.status] ?? o.status}{['enviado', 'visualizado', 'rascunho'].includes(o.status) ? ' (aprovação é só informativa)' : ''}</Texto>
          <Botao titulo="Abrir / editar orçamento" variante="secundario" onPress={() => router.push(`/orcamentos/${o.id}`)} testID={`abrir-orc-${o.numero}`} />
        </Cartao>))}
      {erro ? <Erro mensagem={erro} /> : null}
      {podeOrc && !temInicial ? <>
        <Botao titulo="Criar orçamento" variante="secundario" onPress={() => { setErro(null); gerar.mutate(); }} carregando={gerar.isPending} testID="criar-orcamento-os" />
        <VincularOrcamento osId={os.id} clienteId={os.cliente_id} />
      </> : null}
    </View>
  );
}
