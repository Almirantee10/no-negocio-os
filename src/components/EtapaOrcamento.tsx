import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { formatBRL, type Item } from '../lib/money';
import { ROTULO_SITUACAO, assinaturaItens, bloqueiaExecucao, diferencaRevisao, situacaoOrcamento, totalItens, type SituacaoOrc } from '../lib/orcamentoEtapa';
import { AcoesPdf } from './AcoesPdf';
import { AprovacaoOrcamento } from './AprovacaoOrcamento';
import { SeletorItens } from './SeletorItens';
import { Botao, Campo, Cartao, Erro, Sucesso, Texto } from './ui';

const COR: Record<SituacaoOrc, string> = { nao_gerado: '#6B7280', elaboracao: '#D97706', aguardando: '#2563EB', aprovado: '#16A34A', reprovado: '#DC2626', dispensado: '#16A34A' };
const FORMA: Record<string, string> = { presencial: 'Presencial', whatsapp: 'WhatsApp', telefone: 'Telefone', portal: 'Link do cliente' };
const fmtData = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
const msgErro = (e: any, padrao: string) => (e?.message ? String(e.message).replace(/^.*?: /, '').slice(0, 160) : padrao);

// Situação resumida do orçamento da O.S. (para o indicador da etapa e o resumo financeiro).
export function useOrcamentoDaOs(osId: string, ativo: boolean) {
  return useQuery({ queryKey: ['orcs-os', osId, 'resumo'], enabled: ativo, queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status,versao,aprovado_em,aprovado_valor,desconto').eq('os_id', osId).eq('tipo', 'inicial').order('criado_em', { ascending: false }); if (error) throw error;
    const o: any = (data ?? []).find((x: any) => !['recusado', 'vencido'].includes(x.status)) ?? null; if (!o) return null;
    const { data: its } = await supabase.from('orcamento_itens').select('qtd,valor_unit').eq('orcamento_id', o.id);
    return { ...o, total: totalItens((its ?? []) as any, o.desconto) } as any; } });
}
// No resumo financeiro: só a referência do orçamento aprovado (sem botões de gerar/enviar).
export function RefOrcamentoAprovado({ osId }: { osId: string }) {
  const q = useOrcamentoDaOs(osId, true); const o: any = q.data;
  if (!o || !['aprovado', 'convertido'].includes(o.status)) return null;
  return <Cartao testID="ref-orcamento-aprovado"><Texto style={{ fontWeight: '800' }}>Orçamento aprovado #{o.numero} · v{o.aprovado_versao ?? o.versao}</Texto><Texto muted>Valor aprovado: {formatBRL(Number(o.aprovado_valor ?? o.total))}{o.aprovado_em ? ` · em ${fmtData(o.aprovado_em)}` : ''}. Consulte na etapa Orçamento.</Texto></Cartao>;
}

type Os = { categoria_equipamento_id?: string | null; id: string; numero: number; cliente_id: string; clientes: { nome: string; whatsapp: string | null }; equipamentos?: { nome: string; marca: string | null; modelo: string | null } | null; orcamento_dispensado_em?: string | null; orcamento_dispensado_motivo?: string | null };

// Etapa individual de Orçamento (assistência interna), logo após o diagnóstico. Usa o orçamento da própria O.S. (mesmo registro e mesmo PDF).
export function EtapaOrcamento({ os, itens, setItens, desconto, editavel, empresaNome, salvarAgora, diagnostico, defeito }: {
  os: Os; itens: Item[]; setItens: (i: Item[]) => void; desconto: number; editavel: boolean; empresaNome?: string; salvarAgora: () => Promise<void>; diagnostico: string; defeito: string;
}) {
  const t = useTheme(); const { pode } = useSessao() as any; const qc = useQueryClient();
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const [motivoDisp, setMotivoDisp] = useState(''); const [dispAberto, setDispAberto] = useState(false); const [recAberto, setRecAberto] = useState(false); const [motivoRec, setMotivoRec] = useState('');
  const [cond, setCond] = useState({ validade: '', prazo_execucao: '', condicoes_pagamento: '', garantia: '', obs: '' });
  const dispensado = !!os.orcamento_dispensado_em;
  const inval = () => { for (const k of ['orcs-os', 'orcs-os-lista', 'orcamentos', 'orcamento', 'os', 'orc-versoes']) void qc.invalidateQueries({ queryKey: [k] }); };
  useEffect(() => { if (!ok) return; const h = setTimeout(() => setOk(null), 4000); return () => clearTimeout(h); }, [ok]);

  const q = useQuery({ queryKey: ['orcs-os', os.id, 'etapa'], queryFn: async () => {
    const { data, error } = await supabase.from('orcamentos').select('id,numero,status,versao,desconto,validade,prazo_execucao,condicoes_pagamento,garantia,obs,criado_em,atualizado_em,aprovado_em,aprovado_versao,aprovado_valor,decidido_por_nome,aprovacao_forma,aprovacao_obs,motivo_recusa').eq('os_id', os.id).eq('tipo', 'inicial').order('criado_em', { ascending: false });
    if (error) throw error;
    const o: any = (data ?? []).find((x: any) => !['recusado', 'vencido'].includes(x.status)) ?? (data ?? [])[0] ?? null; if (!o) return null;
    const { data: its, error: e2 } = await supabase.from('orcamento_itens').select('tipo,descricao,qtd,valor_unit').eq('orcamento_id', o.id); if (e2) throw e2;
    return { ...o, its: its ?? [] } as any; } });
  const o: any = q.data ?? null;
  useEffect(() => { if (o) setCond({ validade: o.validade ?? '', prazo_execucao: o.prazo_execucao ?? '', condicoes_pagamento: o.condicoes_pagamento ?? '', garantia: o.garantia ?? '', obs: o.obs ?? '' }); }, [o?.id, o?.atualizado_em]);
  const ver = useQuery({ queryKey: ['orc-versoes', o?.id], enabled: !!o?.id, queryFn: async () => {
    const { data, error } = await supabase.from('orcamento_versoes').select('versao,snapshot').eq('orcamento_id', o.id).order('versao', { ascending: false }); if (error) throw error;
    const a: any = (data ?? []).find((v: any) => v.snapshot?.orcamento?.aprovado_em); return a ? { versao: a.versao, itens: a.snapshot.itens ?? [], desconto: Number(a.snapshot.orcamento?.desconto ?? 0), valor: a.snapshot.orcamento?.aprovado_valor != null ? Number(a.snapshot.orcamento.aprovado_valor) : null } : null; } });

  const sit = situacaoOrcamento(o, dispensado);
  const totalOrc = o ? totalItens(o.its, o.desconto) : 0; const totalOs = totalItens(itens as any, desconto);
  const defasado = !!o && ['rascunho', 'enviado', 'visualizado', 'aprovado'].includes(o.status) && (assinaturaItens(o.its) !== assinaturaItens(itens as any) || Math.abs(Number(o.desconto ?? 0) - desconto) > 0.004);
  const rev = o && ver.data && o.status !== 'aprovado' ? diferencaRevisao(ver.data.itens, o.its, ver.data.desconto, Number(o.desconto ?? 0)) : null;
  const falha = (e: any) => { setOk(null); setErro(msgErro(e, 'Não foi possível concluir a ação.')); };

  const gerar = useMutation({ mutationFn: async () => { await salvarAgora(); const { error } = await supabase.rpc('os_orcamento_gerar', { p_os: os.id }); if (error) throw error; }, onSuccess: () => { setErro(null); setOk(o ? 'Nova versão do orçamento gerada.' : 'Orçamento gerado.'); inval(); }, onError: falha });
  const salvarCond = useMutation({ mutationFn: async () => { const { error } = await supabase.from('orcamentos').update({ validade: cond.validade || null, prazo_execucao: cond.prazo_execucao.trim() || null, condicoes_pagamento: cond.condicoes_pagamento.trim() || null, garantia: cond.garantia.trim() || null, obs: cond.obs.trim() || null }).eq('id', o.id); if (error) throw error; }, onSuccess: () => { setErro(null); setOk('Condições salvas.'); inval(); }, onError: falha });
  const enviado = useMutation({ mutationFn: async () => { const { error } = await supabase.from('orcamentos').update({ status: 'enviado' }).eq('id', o.id).in('status', ['rascunho']); if (error) throw error; }, onSuccess: () => { setErro(null); setOk('Orçamento marcado como enviado. A O.S. está aguardando a aprovação do cliente.'); inval(); }, onError: falha });
  const recusar = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc('orcamento_recusar', { p_orc: o.id, p_motivo: motivoRec }); if (error) throw error; }, onSuccess: () => { setRecAberto(false); setMotivoRec(''); setErro(null); setOk('Reprovação registrada.'); inval(); }, onError: falha });
  const dispensar = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc('os_orcamento_dispensar', { p_os: os.id, p_motivo: motivoDisp }); if (error) throw error; }, onSuccess: () => { setDispAberto(false); setMotivoDisp(''); setErro(null); setOk('Registrado: serviço previamente autorizado.'); inval(); }, onError: falha });
  const reativar = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc('os_orcamento_reativar', { p_os: os.id }); if (error) throw error; }, onSuccess: () => { setErro(null); setOk('Orçamento voltou a ser exigido.'); inval(); }, onError: falha });

  const podeCriar = editavel && pode('orcamento.criar'); const podeDecidir = editavel && pode('orcamento.aprovar');
  const aguardando = sit === 'aguardando'; const travaItens = !editavel || (o && o.status === 'convertido');
  const cartao = (children: React.ReactNode, testID?: string) => <Cartao testID={testID}>{children}</Cartao>;

  return (
    <View style={{ gap: 12 }} testID="etapa-orcamento">
      <View testID="orc-situacao" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderColor: COR[sit] + '66', backgroundColor: COR[sit] + '14', borderRadius: 14, padding: 12 }}>
        <Ionicons name={sit === 'aprovado' || sit === 'dispensado' ? 'checkmark-circle' : sit === 'reprovado' ? 'close-circle' : sit === 'aguardando' ? 'time' : 'document-text-outline'} size={26} color={COR[sit]} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{ROTULO_SITUACAO[sit]}</Text>
          {o ? <Text style={{ color: t.muted, fontSize: 13 }}>Orçamento #{o.numero} · v{o.versao} · {formatBRL(totalOrc)}</Text> : null}
        </View>
      </View>
      {bloqueiaExecucao(sit) ? <Texto muted testID="orc-bloqueio">A execução só deve começar depois da aprovação do cliente. No quadro, a O.S. não avança enquanto estiver aguardando aprovação.</Texto> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}

      {cartao(<>
        <Texto style={{ fontWeight: '800' }}>Dados do atendimento</Texto>
        <Texto>Cliente: {os.clientes.nome}</Texto>
        {os.equipamentos ? <Texto>Equipamento: {[os.equipamentos.nome, os.equipamentos.marca, os.equipamentos.modelo].filter(Boolean).join(' · ')}</Texto> : null}
        {defeito.trim() ? <Texto muted>Problema relatado: {defeito.trim()}</Texto> : null}
        {diagnostico.trim() ? <Texto muted>Diagnóstico: {diagnostico.trim()}</Texto> : <Texto muted>Preencha o diagnóstico antes de montar o orçamento.</Texto>}
      </>, 'orc-dados')}

      {dispensado && sit !== 'aprovado' ? cartao(<>
        <Texto style={{ fontWeight: '800' }}>Serviço previamente autorizado / não necessita de orçamento</Texto>
        <Texto muted>Motivo: {os.orcamento_dispensado_motivo}</Texto>
        <Texto muted>Registrado em {fmtData(os.orcamento_dispensado_em)}. Você pode seguir direto para a execução.</Texto>
        {podeCriar ? <Botao titulo="Voltar a exigir orçamento" variante="secundario" onPress={() => reativar.mutate()} carregando={reativar.isPending} testID="orc-reativar" /> : null}
      </>, 'orc-dispensado') : null}

      {!dispensado || o ? <>
        <Texto style={{ fontWeight: '800' }}>Serviços previstos</Texto>
        <SeletorItens itens={itens} onChange={travaItens ? () => {} : setItens} grupo="servicos" salvar={salvarAgora} categoriaId={os.categoria_equipamento_id} />
        <Texto style={{ fontWeight: '800' }}>Peças e materiais previstos</Texto>
        <SeletorItens itens={itens} onChange={travaItens ? () => {} : setItens} grupo="pecas" salvar={salvarAgora} categoriaId={os.categoria_equipamento_id} />
        {cartao(<>
          <Texto>Subtotal: {formatBRL(totalItens(itens as any, 0))}</Texto>
          <Texto>Desconto: {formatBRL(desconto)}</Texto>
          <Texto style={{ fontWeight: '800', fontSize: 18 }} testID="orc-total">Total do orçamento: {formatBRL(totalOs)}</Texto>
        </>, 'orc-totais')}
      </> : null}

      {rev ? cartao(<>
        <Texto style={{ fontWeight: '800' }}>Revisão do orçamento</Texto>
        <Texto>Valor anteriormente aprovado: {formatBRL(rev.anterior)}</Texto>
        {rev.novos.map((i, k) => <Texto key={`n${k}`} muted>+ {i.descricao} ({Number(i.qtd)} × {formatBRL(Number(i.valor_unit))})</Texto>)}
        {rev.removidos.map((i, k) => <Texto key={`r${k}`} muted>− {i.descricao}</Texto>)}
        <Texto>Diferença: {rev.diferenca >= 0 ? '+' : '−'}{formatBRL(Math.abs(rev.diferenca))}</Texto>
        <Texto style={{ fontWeight: '800' }}>Novo valor total: {formatBRL(rev.novo)}</Texto>
        <Texto muted>O orçamento aprovado anteriormente fica guardado no histórico de versões e não é sobrescrito.</Texto>
      </>, 'orc-revisao') : null}

      {o ? <>
        {defasado ? <Texto testID="orcamento-defasado" style={{ fontWeight: '700' }}>Os itens da O.S. mudaram desde a última versão do orçamento.</Texto> : null}
        {cartao(<>
          <Texto style={{ fontWeight: '800' }}>Condições comerciais</Texto>
          <Campo rotulo="Validade (AAAA-MM-DD)" value={cond.validade} onChangeText={(v) => setCond((c) => ({ ...c, validade: v }))} placeholder="2027-01-31" editable={editavel && o.status !== 'convertido'} testID="orc-validade" />
          <Campo rotulo="Prazo de execução" value={cond.prazo_execucao} onChangeText={(v) => setCond((c) => ({ ...c, prazo_execucao: v }))} editable={editavel} testID="orc-prazo" />
          <Campo rotulo="Condições de pagamento" value={cond.condicoes_pagamento} onChangeText={(v) => setCond((c) => ({ ...c, condicoes_pagamento: v }))} editable={editavel} />
          <Campo rotulo="Garantia" value={cond.garantia} onChangeText={(v) => setCond((c) => ({ ...c, garantia: v }))} editable={editavel} />
          <Campo rotulo="Observações" value={cond.obs} onChangeText={(v) => setCond((c) => ({ ...c, obs: v }))} multiline editable={editavel} />
          {podeCriar ? <Botao titulo="Salvar condições" variante="secundario" onPress={() => salvarCond.mutate()} carregando={salvarCond.isPending} testID="orc-salvar-cond" /> : null}
        </>, 'orc-condicoes')}
      </> : null}

      {podeCriar && (!o || defasado || o.status === 'recusado') && !(dispensado && !o) ? <Botao titulo={!o ? 'Gerar orçamento' : o.status === 'aprovado' ? 'Gerar revisão do orçamento' : 'Atualizar orçamento'} icone="document-text-outline" onPress={() => { setErro(null); gerar.mutate(); }} carregando={gerar.isPending} testID={o ? 'atualizar-orcamento' : 'gerar-orcamento'} /> : null}
      {podeCriar && o && !defasado && o.status === 'rascunho' ? <Botao titulo="Gerar nova versão a partir da O.S." variante="secundario" onPress={() => { setErro(null); gerar.mutate(); }} carregando={gerar.isPending} testID="orc-nova-versao" /> : null}

      {o ? <>
        <AcoesPdf tipo="orcamento" id={o.id} rotulo={`Orçamento #${o.numero} - ${empresaNome ?? ''}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={o.numero} empresa={empresaNome} />
        <Texto muted style={{ fontSize: 13 }}>Enviar pelo WhatsApp não aprova o orçamento: registre a aprovação do cliente abaixo.</Texto>
        {podeCriar && o.status === 'rascunho' && !defasado ? <Botao titulo="Marcar como enviado ao cliente" variante="secundario" onPress={() => { setErro(null); enviado.mutate(); }} carregando={enviado.isPending} testID="orc-marcar-enviado" /> : null}
      </> : null}

      {o && (aguardando || sit === 'elaboracao') && podeDecidir ? <>
        <AprovacaoOrcamento orcId={o.id} cliente={os.clientes.nome} onFeito={(m) => { setErro(null); setOk(m); inval(); }} />
        {!recAberto ? <Botao titulo="Registrar reprovação" variante="secundario" onPress={() => setRecAberto(true)} testID="orc-abrir-reprovacao" /> : cartao(<>
          <Texto style={{ fontWeight: '800' }}>Reprovação do cliente</Texto>
          <Campo rotulo="Motivo (opcional)" value={motivoRec} onChangeText={setMotivoRec} multiline testID="orc-motivo-recusa" />
          <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setRecAberto(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar reprovação" onPress={() => { setErro(null); recusar.mutate(); }} carregando={recusar.isPending} testID="orc-confirmar-reprovacao" style={{ flex: 1 }} /></View>
        </>, 'orc-form-reprovacao')}
      </> : null}

      {o && sit === 'aprovado' ? cartao(<>
        <Texto style={{ fontWeight: '800' }}>Aprovação registrada</Texto>
        <Texto>Data e horário: {fmtData(o.aprovado_em)}</Texto>
        <Texto>Valor aprovado: {formatBRL(Number(o.aprovado_valor ?? totalOrc))} · versão {o.aprovado_versao ?? o.versao}</Texto>
        <Texto>Forma: {FORMA[o.aprovacao_forma] ?? o.aprovacao_forma ?? '—'}{o.decidido_por_nome ? ` · aprovado por ${o.decidido_por_nome}` : ''}</Texto>
        {o.aprovacao_obs ? <Texto muted>Observações: {o.aprovacao_obs}</Texto> : null}
        <Texto muted>Os serviços e peças previstos já estão na O.S.: registre nas abas de execução o que foi realmente usado. O aprovado não gera cobrança por si só.</Texto>
      </>, 'orc-aprovado') : null}
      {o && sit === 'aprovado' && pode('orcamento.aprovar') ? <AprovacaoOrcamento orcId={o.id} cliente={os.clientes.nome} onFeito={(m) => { setErro(null); setOk(m); inval(); }} /> : null}
      {o && sit === 'reprovado' ? cartao(<>
        <Texto style={{ fontWeight: '800' }}>Reprovação registrada</Texto>
        {o.motivo_recusa ? <Texto muted>Motivo: {o.motivo_recusa}</Texto> : null}
        <Texto muted>Ajuste os itens e gere uma nova versão para pedir nova aprovação.</Texto>
      </>, 'orc-reprovado') : null}

      {podeCriar && !dispensado && !['aprovado'].includes(sit) ? (!dispAberto
        ? <Pressable onPress={() => setDispAberto(true)} accessibilityRole="button" testID="orc-abrir-dispensa" style={{ minHeight: 44, justifyContent: 'center' }}><Text style={{ color: t.muted, textDecorationLine: 'underline' }}>Serviço previamente autorizado / Não necessita de orçamento</Text></Pressable>
        : cartao(<>
          <Texto style={{ fontWeight: '800' }}>Dispensar orçamento</Texto>
          <Campo rotulo="Motivo *" value={motivoDisp} onChangeText={setMotivoDisp} multiline testID="orc-motivo-dispensa" />
          <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setDispAberto(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar" onPress={() => { setErro(null); dispensar.mutate(); }} carregando={dispensar.isPending} testID="orc-confirmar-dispensa" style={{ flex: 1 }} /></View>
        </>, 'orc-form-dispensa')) : null}
    </View>
  );
}
