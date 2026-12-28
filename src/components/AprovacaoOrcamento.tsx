import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { validarAprovacao, type FormaAprovacao } from '../lib/aprovacao';
import { AssinaturaCanvas } from './AssinaturaCanvas';
import { Botao, Campo, Cartao, Chip, Erro, Texto } from './ui';

const FORMAS: { id: FormaAprovacao; rotulo: string }[] = [{ id: 'presencial', rotulo: 'Presencial' }, { id: 'whatsapp', rotulo: 'Por WhatsApp' }, { id: 'telefone', rotulo: 'Por telefone' }];

// Registro informativo da aprovação do cliente: nada é obrigatório e não bloqueia a O.S.
export function AprovacaoOrcamento({ orcId, cliente, onFeito }: { orcId: string; cliente: string; onFeito: (msg: string) => void }) {
  const { empresa } = useSessao() as any; const qc = useQueryClient();
  const [aberto, setAberto] = useState(false); const [forma, setForma] = useState<FormaAprovacao>('presencial'); const [nome, setNome] = useState(cliente); const [obs, setObs] = useState(''); const [svg, setSvg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const m = useMutation({ mutationFn: async () => {
    const v = validarAprovacao({ forma, nome, obs, temAssinatura: !!svg }); if (v) throw new Error(v);
    let path: string | null = null;
    if (forma === 'presencial' && svg) { path = `${empresa.id}/orcamentos/${orcId}/aprovacao-${Date.now()}.svg`; const up = await supabase.storage.from('midias').upload(path, new Blob([svg], { type: 'image/svg+xml' }), { contentType: 'image/svg+xml' }); if (up.error) throw new Error('Falha ao salvar a assinatura.'); }
    const { error } = await supabase.rpc('orcamento_aprovar', { p_orc: orcId, p_forma: forma, p_nome: nome.trim() || null, p_assinatura_path: path, p_obs: obs.trim() || null });
    if (error) throw new Error(error.message.includes('vencido') ? 'O orçamento está vencido.' : error.message.includes('aguardando') ? 'Este orçamento não está mais aguardando aprovação.' : 'Não foi possível registrar a aprovação. Tente novamente.'); },
    onSuccess: () => { setAberto(false); void qc.invalidateQueries({ queryKey: ['orcamento'] }); void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['os'] }); onFeito('Aprovação registrada.'); },
    onError: (e: any) => setErro(e.message) });
  if (!aberto) return <Botao titulo="Registrar aprovação" variante="secundario" onPress={() => { setErro(null); setAberto(true); }} testID="abrir-aprovacao" />;
  return (
    <Cartao testID="form-aprovacao">
      <Texto style={{ fontWeight: '800' }}>Aprovação do cliente</Texto><Texto muted>Registre como o cliente aprovou. Enviar o orçamento por WhatsApp não conta como aprovação.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FORMAS.map((f) => <Chip key={f.id} rotulo={f.rotulo} ativo={forma === f.id} testID={`aprov-${f.id}`} onPress={() => { setForma(f.id); setErro(null); }} />)}</View>
      <Campo rotulo="Quem aprovou? (opcional)" value={nome} onChangeText={(v) => { setNome(v); setErro(null); }} testID="aprov-nome" />
      {forma === 'presencial'
        ? <AssinaturaCanvas titulo="Assinatura do cliente (opcional)" assinada={!!svg} onSalvar={(s) => { setSvg(s); setErro(null); }} />
        : <Campo rotulo="Observação (opcional)" value={obs} onChangeText={(v) => { setObs(v); setErro(null); }} multiline testID="aprov-obs" />}
      {erro ? <Erro mensagem={erro} /> : null}
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Cancelar" variante="secundario" onPress={() => setAberto(false)} style={{ flex: 1 }} />
        <Botao titulo="Confirmar aprovação" onPress={() => { setErro(null); m.mutate(); }} carregando={m.isPending} testID="aprov-confirmar" style={{ flex: 1 }} />
      </View>
    </Cartao>
  );
}
