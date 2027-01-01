import React, { useState } from 'react';
import { Linking, Platform, Pressable, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../lib/useTheme';
import { useMutation } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { acompanhamentoUrl } from '../lib/links';
import { mensagemAcompanhamento } from '../lib/acompanhamento';
import { whatsappLink } from '../lib/schemas/cliente';
import { Botao, Cartao, Erro, Texto } from './ui';

// Link público para o cliente acompanhar o aparelho (válido por 90 dias). Gerar de novo cria outro link.
export function AcompanhamentoCliente({ os }: { os: { id: string; numero: number; clientes: { nome: string; whatsapp: string | null } } }) {
  const { empresa, pode } = useSessao() as any; const [link, setLink] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null); const [copiado, setCopiado] = useState(false); const [aberto, setAberto] = useState(false); const t = useTheme();
  const m = useMutation({ mutationFn: async () => {
    const { data, error } = await supabase.rpc('criar_token_portal', { p_escopo: 'os', p_alvo: os.id, p_dias: 90 }); if (error || !data) throw new Error('Não foi possível gerar o link.'); return acompanhamentoUrl(String(data)); },
    onSuccess: (u) => { setLink(u); setErro(null); setCopiado(false); }, onError: (e: any) => setErro(e.message) });
  if (!pode('os.criar')) return null;
  const msg = link ? mensagemAcompanhamento({ cliente: os.clientes.nome, empresa: empresa?.nome, numero: os.numero, link }) : '';
  async function copiar() { try { if (Platform.OS === 'web' && (navigator as any).clipboard) await (navigator as any).clipboard.writeText(link!); setCopiado(true); } catch { setCopiado(false); } }
  return (
    <Cartao testID="acompanhamento-cliente">
      <Pressable testID="acomp-alternar" accessibilityRole="button" accessibilityState={{ expanded: aberto || !!link }} onPress={() => setAberto(!aberto)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 36 }}>
        <Ionicons name="link-outline" size={20} color={t.muted} /><Texto style={{ fontWeight: '800', flex: 1 }}>Acompanhamento pelo cliente</Texto><Ionicons name={aberto || link ? 'chevron-up' : 'chevron-down'} size={20} color={t.muted} />
      </Pressable>
      {aberto || link ? <View style={{ gap: 8 }}>
      <Texto muted>O cliente vê só a etapa do aparelho (sem valores), sem precisar de login.</Texto>
      {link ? <><Texto testID="acomp-link">{link}</Texto>
        <Botao titulo={copiado ? 'Link copiado' : 'Copiar link'} variante="secundario" onPress={copiar} testID="acomp-copiar" />
        {os.clientes.whatsapp ? <Botao titulo="Enviar por WhatsApp" variante="secundario" testID="acomp-whats" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp!, msg))} /> : null}</> : null}
      <Botao titulo={link ? 'Gerar novo link' : 'Gerar link de acompanhamento'} variante={link ? 'secundario' : 'primario'} onPress={() => m.mutate()} carregando={m.isPending} testID="acomp-gerar" />
      {erro ? <Erro mensagem={erro} /> : null}
      </View> : null}
    </Cartao>
  );
}
