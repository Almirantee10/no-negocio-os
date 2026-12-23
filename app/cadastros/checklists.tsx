import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { useModelos, useRecebimentoMut, type Finalidade } from '../../src/lib/queries/recebimento';
import { MODELO_ELETRONICA_AGRICOLA } from '../../src/lib/cadastros';
import { useCadastro } from '../../src/lib/queries/cadastros';
import { CadastrosCabecalho, useCategoriaSel } from '../../src/components/CadastrosCabecalho';
import { Seletor } from '../../src/components/Seletor';
import { ETAPAS } from '../../src/lib/catalogoPadrao';
import { MODELOS_PADRAO, normalizaModelo } from '../../src/lib/recebimento';
import { TESTES_PADRAO } from '../../src/lib/qualidade';
import { Botao, Cabecalho, Campo, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Modelos editáveis do checklist de recebimento, por tipo de equipamento (um item por linha).
export default function Checklists() {
  const t = useTheme();
  const [fin, setFin] = useState<Finalidade>('entrada'); const q = useModelos(fin); const { salvarModelo } = useRecebimentoMut(); const { catId } = useCategoriaSel(); const tiposQ = useCadastro('tipos_equipamento'); const TIPOS = (tiposQ.data ?? []).filter((x) => x.categoria_id === catId && x.ativo).map((x) => x.nome); const [tipoSel, setTipo] = useState<string | null>(null); const tipo = tipoSel && TIPOS.includes(tipoSel) ? tipoSel : TIPOS[0] ?? ''; const [texto, setTexto] = useState(''); const [novoItem, setNovoItem] = useState(''); const [inativos, setInativos] = useState<string[]>([]);
  const itens = texto ? texto.split('\n') : []; const setItens = (l: string[]) => setTexto(l.join('\n'));
  const addItem = () => { const v = novoItem.trim(); if (!v) return; if (itens.some((x) => x.trim().toLowerCase() === v.toLowerCase())) return setErro('Esse item já existe neste modelo.'); setErro(null); setItens([...itens, v]); setNovoItem(''); };
  const mover = (i: number, d: number) => { const n = [...itens]; [n[i], n[i + d]] = [n[i + d], n[i]]; setItens(n); };
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { setOk(null); setErro(null); }, [tipo, fin]);
  useEffect(() => { if (q.data) { const ina = q.data.inativos[tipo] ?? []; setInativos(ina); setTexto([...(q.data.mapa[tipo] ?? []), ...ina].join('\n')); } }, [tipo, q.data, fin]);
  async function salvar() { setErro(null); setOk(null); const ina = inativos.filter((x) => itens.includes(x)); const ativos = normalizaModelo(itens.filter((x) => !ina.includes(x)).join('\n')); if (!ativos.length) return setErro('O modelo precisa ter pelo menos um item ativo.'); try { await salvarModelo.mutateAsync({ tipo, itens: ativos, inativos: ina, finalidade: fin }); setOk('Modelo salvo. Vale para os próximos recebimentos.'); } catch (e: any) { setErro(e.message); } }
  async function restaurar() { setErro(null); setOk(null); try { await salvarModelo.mutateAsync({ tipo, itens: null, finalidade: fin }); setInativos([]); setTexto((((fin === 'qualidade' ? TESTES_PADRAO : MODELOS_PADRAO) as Record<string, string[]>)[tipo] ?? []).join('\n')); setOk('Modelo padrão restaurado.'); } catch (e: any) { setErro(e.message); } }
  return (
    <Tela>
      <CadastrosCabecalho aba="checklists" />
      <Seletor rotulo="Tipo de equipamento" titulo="Tipo de equipamento" opcoes={TIPOS.map((x) => ({ id: x, rotulo: x }))} valor={tipo || null} onChange={(v) => v && setTipo(v)} testID="cad-tipo-ck" />
      <Seletor rotulo="Etapa do checklist" titulo="Etapa" opcoes={ETAPAS.map((e) => ({ id: e.id, rotulo: e.rotulo }))} valor={fin} onChange={(v) => v && setFin(v as Finalidade)} testID="cad-etapa" />
      <Texto muted>Cada equipamento tem o seu checklist por etapa. Alterações valem para as próximas O.S.; checklists já preenchidos, assinados ou finalizados não mudam. Só os itens ativos aparecem na O.S.</Texto>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar os modelos." onTentar={() => q.refetch()} /> : <>
        {!tipo ? <Texto muted>Esta categoria ainda não tem equipamentos cadastrados.</Texto> : q.data?.personalizados.has(tipo) ? null : <Texto muted>Ainda não há checklist para este equipamento nesta etapa. Copie de outro equipamento ou adicione item por item.</Texto>}
        <Seletor rotulo="Copiar itens de outro equipamento (não altera o original)" titulo="Copiar de" opcoes={Object.keys(q.data?.mapa ?? {}).filter((k) => k !== tipo && (q.data?.mapa[k] ?? []).length).map((k) => ({ id: k, rotulo: k, sub: `${(q.data?.mapa[k] ?? []).length} itens` }))} valor={null} onChange={(k) => { if (!k) return; const novos = (q.data?.mapa[k] ?? []).filter((x) => !itens.some((y) => y.trim().toLowerCase() === x.toLowerCase())); setItens([...itens, ...novos]); }} placeholder="Escolher equipamento" testID="cad-copiar" />
        <Texto style={{ fontWeight: '800' }}>Itens de verificação ({itens.filter((x) => !inativos.includes(x)).length} ativos{inativos.length ? `, ${inativos.length} desativados` : ''})</Texto>
        {itens.map((it, i) => (
          <View key={i} testID={`item-${i}`} style={{ gap: 6, borderRadius: 14, borderWidth: 1, borderColor: t.border, backgroundColor: t.bg === '#FFFFFF' ? '#FFFFFF' : t.card, padding: 12, opacity: inativos.includes(it) ? 0.7 : 1 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <View style={{ flex: 1 }}><Campo rotulo={`Item ${i + 1}`} value={it} onChangeText={(v) => { if (inativos.includes(it)) setInativos(inativos.map((x) => (x === it ? v : x))); setItens(itens.map((x, k) => (k === i ? v : x))); }} /></View>
              <Pressable testID={`item-ativo-${i}`} accessibilityRole="button" accessibilityLabel={`${inativos.includes(it) ? 'Ativar' : 'Desativar'} item ${i + 1}`} onPress={() => setInativos(inativos.includes(it) ? inativos.filter((x) => x !== it) : [...inativos, it])}>
                <Ionicons name={inativos.includes(it) ? 'ellipse-outline' : 'checkmark-circle'} size={30} color={inativos.includes(it) ? t.muted : '#16A34A'} /></Pressable>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <Text style={{ color: inativos.includes(it) ? t.muted : '#16A34A', fontSize: 14 }}>{inativos.includes(it) ? 'Inativo' : 'Ativo'}</Text>
              <View style={{ flexDirection: 'row', gap: 4 }}>
                {([['arrow-up', 'Subir', i === 0, () => mover(i, -1), `item-subir-${i}`], ['arrow-down', 'Descer', i === itens.length - 1, () => mover(i, 1), `item-descer-${i}`], ['trash-outline', 'Excluir', false, () => { setInativos(inativos.filter((x) => x !== it)); setItens(itens.filter((_, k) => k !== i)); }, `item-remover-${i}`]] as [any, string, boolean, () => void, string][]).map(([ic, rot, off, fn, tid]) => (
                  <Pressable key={rot} testID={tid} disabled={off} accessibilityRole="button" accessibilityLabel={`${rot} item ${i + 1}`} onPress={fn} style={{ width: 48, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center', opacity: off ? 0.3 : 1 }}><Ionicons name={ic} size={21} color={t.fg} /></Pressable>))}
              </View>
            </View>
          </View>))}
        <Campo rotulo="Novo item" value={novoItem} onChangeText={setNovoItem} testID="modelo-novo-item" onSubmitEditing={addItem} />
        <Botao titulo="+ Adicionar item" variante="secundario" onPress={addItem} testID="modelo-add-item" />
        {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
        <Botao titulo="Salvar modelo" onPress={salvar} carregando={salvarModelo.isPending} testID="modelo-salvar" />
        {q.data?.personalizados.has(tipo) ? <Botao titulo="Restaurar modelo padrão" variante="secundario" onPress={restaurar} /> : null}
      </>}
    </Tela>
  );
}
