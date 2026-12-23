import React, { useState } from 'react';
import { Pressable, Switch, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useQueryClient } from '@tanstack/react-query';
import { Erro, Tela, Texto } from '../../src/components/ui';
import { useSessao } from '../../src/lib/queries/sessao';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { supabase } from '../../src/lib/supabase';
import { useTheme } from '../../src/lib/useTheme';
import { CadastrosCabecalho } from '../../src/components/CadastrosCabecalho';

const PRINCIPAIS: { nome: string; icone: any; cor: string }[] = [
  { nome: 'Agrícola', icone: 'leaf-outline', cor: '#16A34A' },
  { nome: 'Celulares', icone: 'phone-portrait-outline', cor: '#2563EB' },
  { nome: 'Eletrodomésticos', icone: 'tv-outline', cor: '#7C3AED' },
];

// Categorias principais: ativar/desativar por empresa. Desativar só oculta (nada é apagado); pelo menos uma precisa ficar ativa (também validado no servidor).
export default function Categorias() {
  const { pode } = useSessao(); const t = useTheme(); const qc = useQueryClient(); const q = useCadastro('categorias_equipamento');
  const [erro, setErro] = useState<string | null>(null); const [busy, setBusy] = useState<string | null>(null);
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  const todas = q.data ?? []; const ativas = todas.filter((c) => c.ativo);
  const principais = PRINCIPAIS.map((p) => ({ ...p, reg: todas.find((c) => c.nome === p.nome) })).filter((p) => p.reg);
  const outras = todas.filter((c) => !PRINCIPAIS.some((p) => p.nome === c.nome));
  async function alternar(id: string, ativo: boolean) {
    setErro(null);
    if (!ativo && ativas.length <= 1 && ativas.some((c) => c.id === id)) return setErro('Mantenha pelo menos uma categoria principal ativa.');
    setBusy(id);
    const { error } = await supabase.from('categorias_equipamento').update({ ativo }).eq('id', id);
    setBusy(null);
    if (error) return setErro(error.message.includes('pelo menos uma') ? 'Mantenha pelo menos uma categoria principal ativa.' : 'Não foi possível alterar a categoria.');
    await qc.invalidateQueries({ queryKey: ['cad'] });
  }
  const Cartao = ({ id, nome, ativo, icone, cor }: { id: string; nome: string; ativo: boolean; icone: any; cor: string }) => (
    <View testID={`cat-${nome}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}>
      <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: cor + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone} size={26} color={cor} /></View>
      <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: '800' }}>{nome}</Text><Text style={{ color: ativo ? '#16A34A' : t.muted, fontWeight: '600' }}>{ativo ? 'Ativada' : 'Desativada'}</Text></View>
      <Switch value={ativo} disabled={busy === id} onValueChange={(v) => alternar(id, v)} accessibilityLabel={`${ativo ? 'Desativar' : 'Ativar'} ${nome}`} testID={`cat-sw-${nome}`} trackColor={{ true: '#16A34A', false: '#9CA3AF' }} />
    </View>);
  return <Tela><CadastrosCabecalho aba="categorias" semCategoria />
    <Texto muted>Ative somente as categorias que sua empresa atende. As desativadas somem da abertura da O.S., dos orçamentos e do cadastro de equipamentos, mas nada é apagado e tudo volta ao reativar.</Texto>
    {erro ? <Erro mensagem={erro} /> : null}
    {principais.map((p) => <Cartao key={p.reg!.id} id={p.reg!.id} nome={p.nome} ativo={p.reg!.ativo} icone={p.icone} cor={p.cor} />)}
    {ativas.length === 1 ? <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12, gap: 4 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Como aparecerá na nova O.S.</Text><Text style={{ color: t.muted }}>{ativas[0].nome} — preenchida automaticamente, sem precisar selecionar.</Text></View> : null}
    {outras.length ? <><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16, marginTop: 8 }}>Outras categorias (para revisão)</Text>
      <Texto muted>Cadastros antigos que não são uma das três categorias principais. Mantidos sem alteração.</Texto>
      {outras.map((c) => <Cartao key={c.id} id={c.id} nome={c.nome} ativo={c.ativo} icone="albums-outline" cor="#6B7280" />)}</> : null}
  </Tela>;
}
