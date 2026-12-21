import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSessao } from '../../src/lib/queries/sessao';
import { supabase } from '../../src/lib/supabase';
import { useTheme } from '../../src/lib/useTheme';
import { Erro, Tela, Texto, Titulo } from '../../src/components/ui';

type Item = { t: string; i: keyof typeof Ionicons.glyphMap; r?: string; perm?: string; acao?: 'sair' | 'fotos' };
const GRUPOS: { g: string; itens: Item[] }[] = [
  { g: 'Operacional', itens: [
    { t: 'Ordens de serviço', i: 'construct-outline', r: '/os' }, { t: 'Orçamentos', i: 'document-text-outline', r: '/orcamentos' },
    { t: 'Agenda', i: 'calendar-outline', r: '/agenda' }, { t: 'Clientes e equipamentos', i: 'people-outline', r: '/clientes' } ] },
  { g: 'Cadastros', itens: [
    { t: 'Produtos, peças e serviços', i: 'cube-outline', r: '/produtos' },
    { t: 'Tipos de atendimento', i: 'pricetags-outline', r: '/cadastros/tipos', perm: 'config.editar' }, { t: 'Categorias de serviço', i: 'albums-outline', r: '/cadastros/tipos?aba=categorias', perm: 'config.editar' } ] },
  { g: 'Gestão', itens: [{ t: 'Financeiro', i: 'wallet-outline', r: '/financeiro', perm: 'financeiro.ver' }] },
  { g: 'Configurações', itens: [{ t: 'Meu negócio · Atendimento', i: 'settings-outline', r: '/negocio/atendimento', perm: 'config.editar' }, { t: 'Sair', i: 'log-out-outline', acao: 'sair' }] },
];

export default function Mais() {
  const t = useTheme(); const { empresa, sair, pode, recarregar } = useSessao(); const [erro, setErro] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  async function alternarFotos() {
    setErro(null); setSalvando(true);
    const { error } = await supabase.from('empresas').update({ fotos_obrigatorias: !empresa?.fotos_obrigatorias }).eq('id', empresa!.id);
    if (error) setErro('Não foi possível salvar a configuração.'); else await recarregar();
    setSalvando(false);
  }
  return (
    <Tela>
      <Titulo>Mais</Titulo><Texto muted>{empresa?.nome}</Texto>
      {GRUPOS.map((g) => { const itens = g.itens.filter((i) => !i.perm || pode(i.perm)); if (!itens.length) return null; return (
        <View key={g.g} style={{ gap: 6 }}>
          <Text style={{ color: t.muted, fontSize: 12, fontWeight: '800', letterSpacing: 0.8, textTransform: 'uppercase', marginTop: 8 }}>{g.g}</Text>
          <View style={{ borderRadius: 14, borderWidth: 1, borderColor: t.border, overflow: 'hidden' }}>
            {itens.map((i, n) => (
              <Pressable key={i.t} accessibilityRole="button" accessibilityLabel={i.t} disabled={salvando} onPress={() => i.acao === 'sair' ? sair() : i.acao === 'fotos' ? alternarFotos() : router.push(i.r as any)}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, minHeight: 52, borderTopWidth: n ? 1 : 0, borderTopColor: t.border }}>
                <Ionicons name={i.i} size={22} color={i.acao === 'sair' ? t.danger : t.primary} />
                <Text style={{ flex: 1, color: i.acao === 'sair' ? t.danger : t.fg, fontSize: 16, fontWeight: '600' }}>{i.t}</Text>
                {i.acao === 'fotos' ? <Text style={{ color: empresa?.fotos_obrigatorias ? t.primary : t.muted, fontWeight: '700' }}>{empresa?.fotos_obrigatorias ? 'Ligado' : 'Desligado'}</Text> : i.acao ? null : <Ionicons name="chevron-forward" size={18} color={t.muted} />}
              </Pressable>))}
          </View>
        </View>); })}
      {erro ? <Erro mensagem={erro} /> : null}
    </Tela>
  );
}
