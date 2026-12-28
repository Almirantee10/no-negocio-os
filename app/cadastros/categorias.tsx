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
import { Botao, Campo } from '../../src/components/ui';
import { CORES_CAT, ICONES_CAT, segDaCat, segmentosVisiveis } from '../../src/lib/categoriasSeg';

const PRINCIPAIS: { nome: string; icone: any; cor: string }[] = [
  { nome: 'Agrícola', icone: 'leaf-outline', cor: '#16A34A' },
  { nome: 'Celulares', icone: 'phone-portrait-outline', cor: '#2563EB' },
  { nome: 'Eletrodomésticos', icone: 'tv-outline', cor: '#7C3AED' },
];

// Categorias principais: ativar/desativar por empresa. Desativar só oculta (nada é apagado); pelo menos uma precisa ficar ativa (também validado no servidor).
export default function Categorias() {
  const { pode, empresa } = useSessao(); const t = useTheme(); const qc = useQueryClient(); const q = useCadastro('categorias_equipamento');
  const [erro, setErro] = useState<string | null>(null); const [busy, setBusy] = useState<string | null>(null);
  if (!pode('config.editar')) return <Tela><Erro mensagem="Somente o administrador pode alterar este cadastro." /></Tela>;
  const segs = segmentosVisiveis(empresa as any); const todasSeg = q.data ?? []; const todas = todasSeg.filter((c) => segDaCat(c) === 'interna'); const urbanas = todasSeg.filter((c) => segDaCat(c) === 'urbano'); const ativas = todas.filter((c) => c.ativo); const urbAtivas = urbanas.filter((c) => c.ativo);
  const principais = PRINCIPAIS.map((p) => ({ ...p, reg: todas.find((c) => c.nome === p.nome) })).filter((p) => p.reg);
  const outras = todas.filter((c) => !PRINCIPAIS.some((p) => p.nome === c.nome));
  async function alternar(id: string, ativo: boolean) {
    setErro(null);
    const alvo = todasSeg.find((c) => c.id === id); const mesmas = todasSeg.filter((c) => c.ativo && segDaCat(c) === segDaCat(alvo));
    if (!ativo && mesmas.length <= 1 && mesmas.some((c) => c.id === id)) return setErro('Mantenha pelo menos uma categoria principal ativa.');
    setBusy(id);
    const { error } = await supabase.from('categorias_equipamento').update({ ativo }).eq('id', id);
    setBusy(null);
    if (error) return setErro(error.message.includes('pelo menos uma') ? 'Mantenha pelo menos uma categoria principal ativa.' : 'Não foi possível alterar a categoria.');
    await qc.invalidateQueries({ queryKey: ['cad'] });
  }
  // formulário de categoria personalizada (urbano)
  const [form, setForm] = useState<null | { id?: string; nome: string; descricao: string; icone: string; cor: string }>(null); const [salvando, setSalvando] = useState(false);
  async function salvarCat() {
    if (!form || !empresa) return; setErro(null); const nome = form.nome.trim().replace(/\s+/g, ' ');
    if (nome.length < 2) return setErro('Informe o nome da categoria (mínimo 2 caracteres).');
    if (todasSeg.some((c) => c.id !== form.id && c.nome.trim().toLowerCase() === nome.toLowerCase())) return setErro('Já existe uma categoria com esse nome.');
    setSalvando(true);
    const dados = { nome, descricao: form.descricao.trim() || null, icone: form.icone, cor: form.cor };
    const { error } = form.id ? await supabase.from('categorias_equipamento').update(dados).eq('id', form.id) : await supabase.from('categorias_equipamento').insert({ ...dados, empresa_id: empresa.id, segmento: 'urbano', personalizada: true, ativo: true, ordem: todasSeg.reduce((m, c) => Math.max(m, c.ordem + 1), 0) });
    setSalvando(false);
    if (error) return setErro(error.code === '23505' ? 'Já existe uma categoria com esse nome.' : 'Não foi possível salvar a categoria.');
    setForm(null); await qc.invalidateQueries({ queryKey: ['cad'] });
  }
  const Cartao = ({ id, nome, ativo, icone, cor, descricao, extra }: { id: string; nome: string; ativo: boolean; icone: any; cor: string; descricao?: string | null; extra?: React.ReactNode }) => (
    <View testID={`cat-${nome}`} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}>
      <View style={{ width: 48, height: 48, borderRadius: 12, backgroundColor: cor + '26', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone} size={26} color={cor} /></View>
      <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontSize: 18, fontWeight: '800' }}>{nome}</Text><Text style={{ color: ativo ? '#16A34A' : t.muted, fontWeight: '600' }}>{ativo ? 'Ativada' : 'Desativada'}</Text>{descricao ? <Text style={{ color: t.muted, fontSize: 13 }}>{descricao}</Text> : null}{extra}</View>
      <Switch value={ativo} disabled={busy === id} onValueChange={(v) => alternar(id, v)} accessibilityLabel={`${ativo ? 'Desativar' : 'Ativar'} ${nome}`} testID={`cat-sw-${nome}`} trackColor={{ true: '#16A34A', false: '#9CA3AF' }} />
    </View>);
  return <Tela><CadastrosCabecalho aba="categorias" semCategoria />
    {segs.includes('urbano') ? <>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>Serviços urbanos</Text>
      <Texto muted>Ative as categorias que sua empresa atende. Só elas aparecem na abertura da O.S.; as desativadas ficam guardadas (nada é apagado) e voltam ao reativar.</Texto>
      {!urbAtivas.length && urbanas.length ? <Erro mensagem="Ative pelo menos uma categoria para abrir novas ordens de serviço neste segmento." /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {urbanas.map((c) => <Cartao key={c.id} id={c.id} nome={c.nome} ativo={c.ativo} icone={(c.icone ?? 'albums-outline') as any} cor={c.cor ?? '#6B7280'} descricao={c.descricao} extra={c.personalizada ? <Pressable onPress={() => setForm({ id: c.id, nome: c.nome, descricao: c.descricao ?? '', icone: c.icone ?? ICONES_CAT[0], cor: c.cor ?? CORES_CAT[0] })} testID={`cat-editar-${c.nome}`} style={{ minHeight: 32, justifyContent: 'center' }}><Text style={{ color: '#16A34A', fontWeight: '700' }}>Editar categoria personalizada</Text></Pressable> : null} />)}
      {urbAtivas.length === 1 ? <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12, gap: 4 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Como aparecerá na nova O.S.</Text><Text style={{ color: t.muted }}>{urbAtivas[0].nome} — preenchida automaticamente, sem precisar selecionar.</Text></View> : null}
      {form ? <View testID="cat-form" style={{ gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.card }}>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{form.id ? 'Editar categoria' : 'Nova categoria personalizada'}</Text>
        <Campo rotulo="Nome *" value={form.nome} onChangeText={(v) => setForm({ ...form, nome: v })} testID="cat-nome" />
        <Campo rotulo="Descrição" value={form.descricao} onChangeText={(v) => setForm({ ...form, descricao: v })} testID="cat-descricao" />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{ICONES_CAT.map((ic) => <Pressable key={ic} onPress={() => setForm({ ...form, icone: ic })} accessibilityLabel={`Ícone ${ic}`} style={{ width: 44, height: 44, borderRadius: 12, borderWidth: 2, borderColor: form.icone === ic ? form.cor : t.border, alignItems: 'center', justifyContent: 'center' }}><Ionicons name={ic as any} size={22} color={form.cor} /></Pressable>)}</View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{CORES_CAT.map((cr) => <Pressable key={cr} onPress={() => setForm({ ...form, cor: cr })} accessibilityLabel={`Cor ${cr}`} style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: cr, borderWidth: form.cor === cr ? 3 : 0, borderColor: t.fg }} />)}</View>
        <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setForm(null)} style={{ flex: 1 }} /><Botao titulo="Salvar categoria" onPress={salvarCat} carregando={salvando} testID="cat-salvar" style={{ flex: 1 }} /></View>
      </View> : <Botao titulo="+ Nova categoria personalizada" variante="secundario" onPress={() => setForm({ nome: '', descricao: '', icone: ICONES_CAT[0], cor: CORES_CAT[0] })} testID="cat-nova" />}
    </> : null}
    {segs.includes('interna') ? <>
    <Texto muted>Ative somente as categorias que sua empresa atende. As desativadas somem da abertura da O.S., dos orçamentos e do cadastro de equipamentos, mas nada é apagado e tudo volta ao reativar.</Texto>
    {erro ? <Erro mensagem={erro} /> : null}
    {principais.map((p) => <Cartao key={p.reg!.id} id={p.reg!.id} nome={p.nome} ativo={p.reg!.ativo} icone={p.icone} cor={p.cor} />)}
    {ativas.length === 1 ? <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 12, gap: 4 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Como aparecerá na nova O.S.</Text><Text style={{ color: t.muted }}>{ativas[0].nome} — preenchida automaticamente, sem precisar selecionar.</Text></View> : null}
    {outras.length ? <><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16, marginTop: 8 }}>Outras categorias (para revisão)</Text>
      <Texto muted>Cadastros antigos que não são uma das três categorias principais. Mantidos sem alteração.</Texto>
      {outras.map((c) => <Cartao key={c.id} id={c.id} nome={c.nome} ativo={c.ativo} icone="albums-outline" cor="#6B7280" />)}</> : null}
    </> : null}
  </Tela>;
}
