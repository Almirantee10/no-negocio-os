import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { formatBRL, type Item } from '../lib/money';
import { Botao, Cartao, Erro, Texto } from './ui';
import { AcoesPdf } from './AcoesPdf';

const ROT: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado ao cliente', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido' };
type Livre = { id: string; numero: number; status: string; total: number };
const sig = (l: { tipo: string; descricao: string; qtd: number | string; valor_unit: number | string }[]) => l.map((i) => `${i.tipo}|${i.descricao.trim()}|${Number(i.qtd)}|${Number(i.valor_unit)}`).sort().join('~');

// Vincula um orçamento já cadastrado do cliente; importa serviços, peças e valores para a O.S. (com confirmação se já houver itens).
export function VincularOrcamento({ osId, clienteId, temItens, onFeito, antes }: { osId: string; clienteId: string; temItens?: boolean; onFeito?: () => void; antes?: () => Promise<void> }) {
  const t = useTheme(); const qc = useQueryClient(); const [aberto, setAberto] = useState(false); const [erro, setErro] = useState<string | null>(null); const [conf, setConf] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['orcs-livres', clienteId], enabled: aberto, queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status').eq('cliente_id', clienteId).eq('tipo', 'inicial').is('os_id', null).in('status', ['rascunho', 'enviado', 'visualizado', 'aprovado']).order('numero', { ascending: false }); if (error) throw error;
    const ids = (data ?? []).map((o: any) => o.id); const { data: tot } = ids.length ? await supabase.from('orcamentos_totais').select('orcamento_id,total').in('orcamento_id', ids) : { data: [] as any[] };
    const m = new Map((tot ?? []).map((x: any) => [x.orcamento_id, Number(x.total)])); return (data ?? []).map((o: any) => ({ ...o, total: m.get(o.id) ?? 0 })) as Livre[]; } });
  const vincular = useMutation({ mutationFn: async (orc: string) => { if (antes) await antes(); const { error } = await supabase.rpc('os_vincular_orcamento', { p_os: osId, p_orc: orc }); if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 140) || 'Não foi possível vincular.'); },
    onSuccess: () => { setAberto(false); setConf(null); for (const k of ['orcs-os', 'orcs-os-lista', 'orcs-livres', 'os', 'orcamentos']) void qc.invalidateQueries({ queryKey: [k] }); onFeito?.(); }, onError: (e: any) => { setConf(null); setErro(e.message); } });
  const escolher = (id: string) => { setErro(null); if (temItens) setConf(id); else vincular.mutate(id); };
  return (<>
    <Pressable onPress={() => { setErro(null); setConf(null); setAberto(true); }} accessibilityRole="button" testID="vincular-orcamento" style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: t.muted, textDecorationLine: 'underline' }}>Vincular orçamento existente</Text></Pressable>
    <Modal visible={aberto} transparent animationType="fade" onRequestClose={() => setAberto(false)}>
      <View style={{ flex: 1, backgroundColor: '#000000AA', justifyContent: 'center', padding: 16 }}>
        <View style={{ maxHeight: '85%', borderRadius: 18, backgroundColor: t.card, padding: 16, gap: 10, borderWidth: 1, borderColor: t.border }}>
          <Text style={{ color: t.fg, fontSize: 20, fontWeight: '800' }}>Vincular orçamento</Text>
          <Text style={{ color: t.muted }}>Serviços, peças e valores do orçamento escolhido serão importados para esta O.S.</Text>
          {erro ? <Erro mensagem={erro} /> : null}
          {conf ? <Cartao testID="vinc-confirma"><Texto>Esta O.S. já tem itens lançados. Eles serão substituídos pelos itens do orçamento. Continuar?</Texto>
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setConf(null)} style={{ flex: 1 }} /><Botao titulo="Substituir" onPress={() => vincular.mutate(conf)} carregando={vincular.isPending} testID="vinc-confirmar" style={{ flex: 1 }} /></View></Cartao> : null}
          <ScrollView contentContainerStyle={{ gap: 8 }}>
            {q.isLoading ? <Texto muted>Carregando…</Texto> : !(q.data ?? []).length ? <Texto muted>Nenhum orçamento disponível para este cliente.</Texto> :
              (q.data ?? []).map((o) => (
                <Pressable key={o.id} testID={`vinc-orc-${o.numero}`} accessibilityRole="button" onPress={() => escolher(o.id)} style={{ minHeight: 56, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card, padding: 12 }}>
                  <Text style={{ color: t.fg, fontWeight: '800' }}>Orçamento #{o.numero} · {formatBRL(o.total)}</Text><Text style={{ color: t.muted }}>{ROT[o.status] ?? o.status}</Text></Pressable>))}
          </ScrollView>
          <Botao titulo="Fechar" variante="secundario" onPress={() => setAberto(false)} />
        </View>
      </View>
    </Modal></>);
}

// "Gerar orçamento" no resumo financeiro: usa os itens e valores da própria O.S.; depois mostra cartão compacto com as ações.
export function OrcamentoOs({ os, itens, desconto, editavel, empresaNome, salvarAgora }: { os: { id: string; numero: number; cliente_id: string; clientes: { nome: string; whatsapp: string | null } }; itens: Item[]; desconto: number; editavel: boolean; empresaNome?: string; salvarAgora: () => Promise<void> }) {
  const { pode } = useSessao() as any; const qc = useQueryClient(); const router = useRouter(); const [erro, setErro] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['orcs-os', os.id], queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status,versao,desconto,criado_em,atualizado_em').eq('os_id', os.id).eq('tipo', 'inicial').order('criado_em', { ascending: false }); if (error) throw error;
    const o = (data ?? []).find((x: any) => !['recusado', 'vencido'].includes(x.status)) ?? null; if (!o) return null;
    const { data: its, error: e2 } = await supabase.from('orcamento_itens').select('tipo,descricao,qtd,valor_unit').eq('orcamento_id', o.id); if (e2) throw e2;
    const total = (its ?? []).reduce((a: number, i: any) => a + Number(i.qtd) * Number(i.valor_unit), 0) - Number(o.desconto ?? 0);
    return { ...o, its: its ?? [], total } as any; } });
  const gerar = useMutation({ mutationFn: async () => { await salvarAgora(); const { data, error } = await supabase.rpc('os_orcamento_gerar', { p_os: os.id }); if (error) throw new Error(error.message.replace(/^.*?: /, '').slice(0, 140) || 'Não foi possível gerar o orçamento.'); return data as string; },
    onSuccess: () => { setErro(null); for (const k of ['orcs-os', 'orcs-os-lista', 'orcamentos', 'orcamento']) void qc.invalidateQueries({ queryKey: [k] }); }, onError: (e: any) => setErro(e.message) });
  if (!pode('orcamento.criar') && !q.data) return null;
  const o = q.data as any; const defasado = !!o && (sig(o.its ?? []) !== sig(itens ?? []) || Math.abs(Number(o.desconto ?? 0) - desconto) > 0.004);
  return (
    <View style={{ gap: 8 }} testID="orcamento-os">
      {erro ? <Erro mensagem={erro} /> : null}
      {!o ? (editavel && pode('orcamento.criar') ? <>
        <Botao titulo="Gerar orçamento" icone="document-text-outline" variante="secundario" onPress={() => { setErro(null); gerar.mutate(); }} carregando={gerar.isPending} testID="gerar-orcamento" />
        <VincularOrcamento osId={os.id} clienteId={os.cliente_id} temItens={itens.length > 0} antes={salvarAgora} />
      </> : null) : (
        <Cartao testID="orcamento-gerado">
          <Texto style={{ fontWeight: '800' }}>Orçamento #{o.numero} · v{o.versao}</Texto>
          <Texto muted>{formatBRL(o.total)} · {new Date(o.atualizado_em ?? o.criado_em).toLocaleDateString('pt-BR')} · {ROT[o.status] ?? o.status}</Texto>
          {defasado ? <Texto testID="orcamento-defasado" style={{ fontWeight: '700' }}>Os itens da O.S. mudaram desde a última versão do orçamento.</Texto> : null}
          {defasado && editavel && pode('orcamento.criar') ? <Botao titulo="Atualizar orçamento" onPress={() => { setErro(null); gerar.mutate(); }} carregando={gerar.isPending} testID="atualizar-orcamento" /> : null}
          <AcoesPdf tipo="orcamento" id={o.id} rotulo={`Orçamento #${o.numero} - ${empresaNome ?? ''}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={o.numero} empresa={empresaNome} />
          <Pressable onPress={() => router.push(`/orcamentos/${o.id}`)} accessibilityRole="link" style={{ minHeight: 40, justifyContent: 'center' }}><Texto muted style={{ textDecorationLine: 'underline' }}>Abrir na área de Orçamentos</Texto></Pressable>
        </Cartao>)}
    </View>
  );
}
