import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { ROTULO_ASSINATURA, ROTULO_COMERCIAL, validarAprovacao, type FormaAprovacao, type SituacaoAssinatura } from '../lib/aprovacao';
import { gerarPdf, baixarPdf } from '../lib/pdf';
import { cpfValido } from '../lib/schemas/empresa';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { LinkAssinaturaOrcamento } from './LinkAssinaturaOrcamento';
import { AnexosOrcamento } from './AnexosOrcamento';
import { Botao, Campo, Cartao, Chip, Erro, Sucesso, Texto } from './ui';

const CANAIS: { id: FormaAprovacao; rotulo: string }[] = [{ id: 'presencial', rotulo: 'Presencial' }, { id: 'whatsapp', rotulo: 'WhatsApp' }, { id: 'telefone', rotulo: 'Telefone' }];
const mascaraCpf = (v: string) => v.replace(/\D/g, '').slice(0, 11).replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2');
const msgErro = (m: string) => (m.includes('vencido') ? 'O orçamento está vencido.' : m.includes('aguardando') ? 'Este orçamento não está mais aguardando aprovação.' : /CPF inválido/.test(m) ? 'CPF inválido. Corrija ou deixe em branco.' : /Anexe/.test(m) ? 'Anexe o orçamento assinado antes de confirmar.' : /já tem assinatura/.test(m) ? 'Este orçamento já tem assinatura registrada.' : 'Não foi possível registrar a aprovação. Tente novamente.');

// Aprovação do orçamento: o CANAL da autorização (presencial / WhatsApp / telefone) é separado da FORMA de assinatura (no aparelho, por link, em papel).
// Enviar link ou baixar o PDF nunca aprova sozinho; autorização verbal pode ser registrada sem assinatura.
export function AprovacaoOrcamento({ orcId, cliente, onFeito }: { orcId: string; cliente: string; onFeito: (msg: string) => void }) {
  const { empresa } = useSessao() as any; const qc = useQueryClient();
  const [modo, setModo] = useState<null | 'aparelho' | 'link' | 'manual' | 'verbal'>(null); const [canal, setCanal] = useState<FormaAprovacao>('presencial');
  const [nome, setNome] = useState(cliente); const [doc, setDoc] = useState(''); const [obs, setObs] = useState(''); const [svg, setSvg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [baixando, setBaixando] = useState(false);
  const dados = useQuery({ queryKey: ['orc-assin-dados', orcId], queryFn: async () => { const [o, t] = await Promise.all([supabase.from('orcamentos').select('numero,status,versao,clientes(whatsapp)').eq('id', orcId).single(), supabase.from('orcamentos_totais').select('total').eq('orcamento_id', orcId).maybeSingle()]); if (o.error) throw o.error; return { ...(o.data as any), total: Number((t.data as any)?.total ?? 0) }; } });
  const sit = useQuery({ queryKey: ['orc-assin', orcId], queryFn: async () => { const { data, error } = await supabase.rpc('orcamento_assinatura_situacao', { p_orc: orcId }); if (error) throw error; return data as any; },
    refetchInterval: (q) => (q.state.data?.situacao === 'aguardando' ? 8000 : false) });
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['orc-assin', orcId] }); void qc.invalidateQueries({ queryKey: ['orc-assin-dados', orcId] }); void qc.invalidateQueries({ queryKey: ['orcamento'] }); void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['os'] }); };
  const ok = (m: string) => { setModo(null); refresh(); onFeito(m); };
  const aprovar = useMutation({ mutationFn: async (comAssinatura: boolean) => {
    const v = validarAprovacao({ forma: canal, nome, obs, temAssinatura: !!svg }); if (v) throw new Error(v);
    if (doc && !cpfValido(doc)) throw new Error('CPF inválido. Corrija ou deixe em branco.');
    if (comAssinatura && !svg) throw new Error('Colha a assinatura do cliente na tela antes de confirmar.');
    let path: string | null = null;
    if (comAssinatura && svg) { path = `${empresa.id}/orcamentos/${orcId}/aprovacao-${Date.now()}.svg`; const up = await supabase.storage.from('midias').upload(path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' }); if (up.error) throw new Error('Falha ao salvar a assinatura.'); }
    const { error } = await supabase.rpc('orcamento_aprovar', { p_orc: orcId, p_forma: comAssinatura ? 'presencial' : canal, p_nome: nome.trim() || null, p_assinatura_path: path, p_obs: obs.trim() || null, p_doc: doc.replace(/\D/g, '') || null });
    if (error) throw new Error(msgErro(error.message)); },
    onSuccess: (_d, c) => ok(c ? 'Aprovação e assinatura registradas.' : 'Autorização registrada (sem assinatura).'), onError: (e: any) => setErro(e.message) });
  const manual = useMutation({ mutationFn: async () => {
    if (doc && !cpfValido(doc)) throw new Error('CPF inválido. Corrija ou deixe em branco.');
    const { error } = await supabase.rpc('orcamento_registrar_manual', { p_orc: orcId, p_nome: nome.trim() || null, p_doc: doc.replace(/\D/g, '') || null, p_obs: obs.trim() || null }); if (error) throw new Error(msgErro(error.message)); },
    onSuccess: () => ok('Aprovação manual registrada com o documento anexado.'), onError: (e: any) => setErro(e.message) });
  async function baixarManual() { setBaixando(true); setErro(null); try { const { url, nome: n } = await gerarPdf('orcamento', orcId, 'manual'); await baixarPdf(url, n); } catch (e: any) { setErro(e.message ?? 'Falha ao gerar o PDF.'); } setBaixando(false); }
  async function escolherCanal(c: FormaAprovacao) { setCanal(c); setErro(null); await supabase.rpc('orcamento_definir_canal', { p_orc: orcId, p_canal: c }); }
  const d = dados.data; const s = sit.data; const situacao = (s?.situacao ?? 'nao_solicitada') as SituacaoAssinatura; const editavel = !!d && ['rascunho', 'enviado', 'visualizado'].includes(d.status);
  const abrir = (m: typeof modo) => { setErro(null); setModo(modo === m ? null : m); };
  const campos = <>
    <Campo rotulo="Nome completo do responsável (opcional)" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} testID="aprov-nome" />
    <Campo rotulo="CPF (opcional)" value={doc} onChangeText={(v) => { setDoc(mascaraCpf(v)); setErro(null); }} keyboardType="number-pad" placeholder="000.000.000-00" testID="aprov-cpf" />
  </>;
  const podeManual = editavel || (!!d && d.status === 'aprovado' && !s?.forma);
  const blocoManual = <>
        <Botao titulo="Baixar PDF para assinatura manual" variante={modo === 'manual' ? 'primario' : 'secundario'} icone="download-outline" onPress={() => { abrir('manual'); void baixarManual(); }} carregando={baixando} testID="orc-pdf-manual" />
        {modo === 'manual' ? <View style={{ gap: 8 }}>
          <AnexosOrcamento orcId={orcId} versao={d?.versao ?? 1} editavel />
          {campos}
          <Botao titulo="Registrar aprovação manual" onPress={() => { setErro(null); manual.mutate(); }} carregando={manual.isPending} desabilitado={!s?.anexos} testID="orc-confirmar-manual" />
          {!s?.anexos ? <Texto muted>Anexe o orçamento assinado para liberar a confirmação.</Texto> : null}
        </View> : null}
  </>;
  return (
    <Cartao testID="form-aprovacao">
      <Texto style={{ fontWeight: '800' }}>Aprovação do cliente</Texto>
      <Texto testID="orc-situacao-comercial">Situação do orçamento: <Texto style={{ fontWeight: '700' }}>{ROTULO_COMERCIAL[d?.status ?? 'rascunho'] ?? '—'}</Texto></Texto>
      <Texto testID="orc-situacao-assinatura">Situação da assinatura: <Texto style={{ fontWeight: '700' }}>{ROTULO_ASSINATURA[situacao]}</Texto>{s?.em ? ` · ${new Date(s.em).toLocaleString('pt-BR')}` : ''}</Texto>
      {s?.integro === false ? <Erro mensagem="O orçamento foi alterado depois da assinatura: a assinatura vale só para a versão anterior." /> : null}
      <Texto muted>Enviar o link ou baixar o PDF não aprova o orçamento. A aprovação só é registrada quando o cliente assina ou quando você registra a autorização.</Texto>
      {editavel ? <>
        <Texto style={{ fontWeight: '700' }}>Por onde o cliente autorizou?</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CANAIS.map((c) => <Chip key={c.id} rotulo={c.rotulo} ativo={canal === c.id} testID={`aprov-${c.id}`} onPress={() => void escolherCanal(c.id)} />)}</View>
        <Texto style={{ fontWeight: '700' }}>Como será a assinatura?</Texto>
        <Botao titulo="Compartilhar link para assinatura" variante={modo === 'link' ? 'primario' : 'secundario'} icone="link-outline" onPress={() => abrir('link')} testID="abrir-aprov-link" />
        {modo === 'link' && d ? <LinkAssinaturaOrcamento orcId={orcId} numero={d.numero} cliente={cliente} whatsapp={d.clientes?.whatsapp} total={d.total} empresa={empresa?.nome} statusAtual={d.status} situacao={s?.situacao} expiraEm={s?.link_expira_em} onMudou={refresh} /> : null}
        <Botao titulo="Assinar neste dispositivo" variante={modo === 'aparelho' ? 'primario' : 'secundario'} icone="create-outline" onPress={() => abrir('aparelho')} testID="abrir-aprovacao" />
        {modo === 'aparelho' ? <View style={{ gap: 8 }}>
          {campos}
          <AssinaturaCanvas titulo="Assinatura do cliente" assinada={!!svg} onSalvar={(x) => { setSvg(x); setErro(null); }} />
          <Texto muted>Ao confirmar, o cliente aprova os serviços e valores apresentados neste orçamento.</Texto>
          <Botao titulo="Confirmar aprovação" onPress={() => { setErro(null); aprovar.mutate(true); }} carregando={aprovar.isPending} testID="aprov-confirmar" />
        </View> : null}
        {blocoManual}
        <Botao titulo="Registrar autorização sem assinatura" variante={modo === 'verbal' ? 'primario' : 'secundario'} onPress={() => abrir('verbal')} testID="abrir-aprov-verbal" />
        {modo === 'verbal' ? <View style={{ gap: 8 }}>
          <Texto muted>Use quando o cliente autorizou por WhatsApp, telefone ou pessoalmente, sem assinar. Nada será indicado como assinado.</Texto>
          <Campo rotulo="Quem autorizou? (opcional)" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} testID="aprov-nome-verbal" />
          <Campo rotulo="Observação (opcional)" value={obs} onChangeText={(v) => { setObs(v); setErro(null); }} multiline testID="aprov-obs" />
          <Botao titulo="Registrar autorização" onPress={() => { setErro(null); aprovar.mutate(false); }} carregando={aprovar.isPending} testID="aprov-confirmar-verbal" />
        </View> : null}
        {erro ? <Erro mensagem={erro} /> : null}
      </> : <>
        {s?.forma ? <Texto muted testID="orc-assin-resumo">{s.forma === 'manual' ? 'Documento assinado anexado' : 'Assinado por ' + (s.nome ?? 'responsável')}{s.ref ? ` · registro ${s.ref}` : ''}{s.integro === true ? ' · integridade verificada' : ''}</Texto> : null}
        {podeManual ? blocoManual : (d && s?.anexos ? <AnexosOrcamento orcId={orcId} versao={d.versao} editavel={false} /> : null)}
        {erro ? <Erro mensagem={erro} /> : null}
      </>}
    </Cartao>
  );
}
