import React, { useState } from 'react';
import { Linking, Platform, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { portalUrl } from '../lib/links';
import { whatsappLink } from '../lib/schemas/cliente';
import { formatBRL } from '../lib/money';
import { mensagemLinkAssinatura } from '../lib/aprovacao';
import { Botao, Chip, Erro, Sucesso, Texto } from './ui';

const VALIDADES = [{ d: 7, r: '7 dias' }, { d: 15, r: '15 dias' }, { d: 30, r: '30 dias' }];
// Link exclusivo e seguro (vinculado à versão atual do orçamento). Gerar um novo link cancela o anterior. Enviar o link NÃO aprova o orçamento.
export function LinkAssinaturaOrcamento({ orcId, numero, cliente, whatsapp, total, empresa, statusAtual, situacao, expiraEm, onMudou }: { orcId: string; numero: number; cliente: string; whatsapp?: string | null; total: number; empresa?: string | null; statusAtual: string; situacao?: string; expiraEm?: string | null; onMudou: () => void }) {
  const qc = useQueryClient(); const [dias, setDias] = useState(15); const [link, setLink] = useState<string | null>(null); const [copiado, setCopiado] = useState(false); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const refresh = () => { void qc.invalidateQueries({ queryKey: ['orc-assin', orcId] }); void qc.invalidateQueries({ queryKey: ['orcamento'] }); void qc.invalidateQueries({ queryKey: ['orcamentos'] }); void qc.invalidateQueries({ queryKey: ['os'] }); onMudou(); };
  const gerar = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'orcamento', p_alvo: orcId, p_dias: dias }); if (error || !data) throw new Error(error?.message?.includes('sem acesso') ? 'Você não tem permissão para gerar o link.' : 'Não foi possível gerar o link. Tente novamente.');
    if (statusAtual === 'rascunho') await supabase.from('orcamentos').update({ status: 'enviado' }).eq('id', orcId).eq('status', 'rascunho');
    return portalUrl(String(data)); },
    onSuccess: (u) => { setLink(u); setOk('Link gerado. O link anterior (se existia) foi cancelado.'); setErro(null); refresh(); }, onError: (e: any) => { setErro(e.message); setOk(null); } });
  const cancelar = useMutation({ mutationFn: async () => { const { error } = await supabase.rpc('orcamento_link_cancelar', { p_orc: orcId }); if (error) throw new Error('Não foi possível cancelar o link.'); },
    onSuccess: () => { setLink(null); setOk('Link cancelado.'); setErro(null); refresh(); }, onError: (e: any) => { setErro(e.message); setOk(null); } });
  const texto = link ? mensagemLinkAssinatura({ cliente, numero, total: formatBRL(total), link, empresa }) : '';
  async function copiar() { try { if (Platform.OS === 'web' && (navigator as any).clipboard) await (navigator as any).clipboard.writeText(link!); setCopiado(true); } catch { setCopiado(false); } }
  const ativo = situacao === 'aguardando';
  return (
    <View style={{ gap: 8 }} testID="link-assinatura-orc">
      <Texto muted>O cliente abre o link no próprio celular ou computador, sem instalar o aplicativo nem criar conta. O link vale só para esta versão do orçamento.</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{VALIDADES.map((v) => <Chip key={v.d} rotulo={`Válido por ${v.r}`} ativo={dias === v.d} onPress={() => setDias(v.d)} testID={`link-dias-${v.d}`} />)}</View>
      <Botao titulo={ativo || link ? 'Reenviar com novo link' : 'Gerar link de assinatura'} variante={link ? 'secundario' : 'primario'} onPress={() => { setErro(null); setOk(null); gerar.mutate(); }} carregando={gerar.isPending} testID="orc-link-gerar" />
      {ativo && !link ? <Texto muted testID="orc-link-ativo">Há um link ativo{expiraEm ? ` até ${new Date(expiraEm).toLocaleDateString('pt-BR')}` : ''}. Por segurança ele não é exibido de novo: gere um novo link para reenviar (o anterior é cancelado).</Texto> : null}
      {link ? <>
        <Texto testID="orc-link">{link}</Texto>
        <Botao titulo="Compartilhar pelo WhatsApp" icone="logo-whatsapp" onPress={() => void Linking.openURL(whatsapp ? whatsappLink(whatsapp, texto) : `https://wa.me/?text=${encodeURIComponent(texto)}`)} testID="orc-link-whats" />
        <Botao titulo={copiado ? 'Link copiado' : 'Copiar link'} variante="secundario" icone="copy-outline" onPress={copiar} testID="orc-link-copiar" />
      </> : null}
      {ativo ? <Botao titulo="Cancelar link" variante="secundario" onPress={() => { setErro(null); setOk(null); cancelar.mutate(); }} carregando={cancelar.isPending} testID="orc-link-cancelar" /> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    </View>
  );
}
