import React, { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { useModelos, useRecebimentoMut, type Finalidade } from '../../src/lib/queries/recebimento';
import { MODELO_ELETRONICA_AGRICOLA } from '../../src/lib/cadastros';
import { useSessao } from '../../src/lib/queries/sessao';
import { useNegocioMut } from '../../src/lib/queries/negocio';
import { useTiposAtivos } from '../../src/lib/queries/cadastros';
import { MODELOS_PADRAO, normalizaModelo } from '../../src/lib/recebimento';
import { TESTES_PADRAO } from '../../src/lib/qualidade';
import { Botao, Cabecalho, Campo, Carregando, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

// Modelos editáveis do checklist de recebimento, por tipo de equipamento (um item por linha).
export default function Checklists() {
  const t = useTheme();
  const [fin, setFin] = useState<Finalidade>('entrada'); const q = useModelos(fin); const { salvarModelo } = useRecebimentoMut(); const { tipos: tiposCad } = useTiposAtivos(); const TIPOS = tiposCad.map((x) => x.nome); const [tipoSel, setTipo] = useState<string | null>(null); const tipo = tipoSel ?? TIPOS[0] ?? ''; const [texto, setTexto] = useState(''); const [novoItem, setNovoItem] = useState(''); const { empresa, recarregar } = useSessao() as any; const negMut = useNegocioMut(); const ocultos: string[] = empresa?.modelos_base_ocultos ?? []; const [verOcultos, setVerOcultos] = useState(false);
  const alternaOculto = async (k: string) => { setErro(null); try { await negMut.salvarEmpresa.mutateAsync({ modelos_base_ocultos: ocultos.includes(k) ? ocultos.filter((x) => x !== k) : [...ocultos, k] }); await recarregar(); } catch (e: any) { setErro(e.message); } };
  const itens = texto ? texto.split('\n') : []; const setItens = (l: string[]) => setTexto(l.join('\n'));
  const addItem = () => { const v = novoItem.trim(); if (!v) return; if (itens.some((x) => x.trim().toLowerCase() === v.toLowerCase())) return setErro('Esse item já existe neste modelo.'); setErro(null); setItens([...itens, v]); setNovoItem(''); };
  const mover = (i: number, d: number) => { const n = [...itens]; [n[i], n[i + d]] = [n[i + d], n[i]]; setItens(n); };
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  useEffect(() => { setOk(null); setErro(null); }, [tipo, fin]);
  useEffect(() => { if (q.data) setTexto((q.data.mapa[tipo] ?? []).join('\n')); }, [tipo, q.data, fin]);
  async function salvar() { setErro(null); setOk(null); const itens = normalizaModelo(texto); if (!itens.length) return setErro('O modelo precisa ter pelo menos um item.'); try { await salvarModelo.mutateAsync({ tipo, itens, finalidade: fin }); setOk('Modelo salvo. Vale para os próximos recebimentos.'); } catch (e: any) { setErro(e.message); } }
  async function restaurar() { setErro(null); setOk(null); try { await salvarModelo.mutateAsync({ tipo, itens: null, finalidade: fin }); setTexto((((fin === 'qualidade' ? TESTES_PADRAO : MODELOS_PADRAO) as Record<string, string[]>)[tipo] ?? []).join('\n')); setOk('Modelo padrão restaurado.'); } catch (e: any) { setErro(e.message); } }
  return (
    <Tela>
      <Cabecalho titulo="Modelos de checklist" />
      <View style={{ flexDirection: 'row', gap: 8 }}><Chip rotulo="Recebimento (entrada)" ativo={fin === 'entrada'} onPress={() => setFin('entrada')} testID="fin-entrada" /><Chip rotulo="Testes de qualidade (saída)" ativo={fin === 'qualidade'} onPress={() => setFin('qualidade')} testID="fin-qualidade" /></View>
      <Texto muted>{fin === 'entrada' ? 'Itens conferidos no recebimento de cada tipo de equipamento. Cada item pode ficar em: boas condições, avaria, não testado ou não se aplica. O recebimento já feito não muda.' : 'Testes feitos antes de liberar o aparelho, por tipo de equipamento. Só libera para retirada com todos aprovados ou não se aplica. O checklist de uma O.S. já iniciada não muda.'}</Texto>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{TIPOS.map((x) => <Chip key={x} rotulo={x} ativo={tipo === x} onPress={() => setTipo(x)} />)}</View>
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar os modelos." onTentar={() => q.refetch()} /> : <>
        {q.data?.personalizados.has(tipo) ? <Texto muted>Modelo personalizado da sua empresa.</Texto> : <Texto muted>Modelo padrão do sistema.</Texto>}
        {(() => { const bases: Record<string, string[]> = fin === 'qualidade' ? (TESTES_PADRAO as Record<string, string[]>) : { ...(MODELOS_PADRAO as Record<string, string[]>), 'Agrícola': MODELO_ELETRONICA_AGRICOLA };
          return (<>{!itens.length ? <Texto muted>Este tipo ainda não tem itens. Comece a partir de um modelo pronto (você poderá editar tudo) ou adicione item por item.</Texto> : null}
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{Object.keys(bases).filter((k) => verOcultos || !ocultos.includes(`${fin}:${k}`)).map((k) => { const oc = ocultos.includes(`${fin}:${k}`); return (
              <View key={k} style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: t.border, borderRadius: 999, opacity: oc ? 0.5 : 1 }}>
                <Pressable testID={`base-${k}`} accessibilityRole="button" onPress={() => { const novos = bases[k].filter((x) => !itens.some((y) => y.trim().toLowerCase() === x.toLowerCase())); setItens([...itens, ...novos]); }} style={{ paddingVertical: 8, paddingLeft: 14, paddingRight: 8 }}>
                  <Text style={{ color: t.fg, fontWeight: '600' }}>{itens.length ? 'Acrescentar' : 'Usar'}: {k}</Text></Pressable>
                <Pressable testID={`ocultar-${k}`} accessibilityRole="button" accessibilityLabel={oc ? `Mostrar ${k}` : `Ocultar ${k}`} hitSlop={8} onPress={() => alternaOculto(`${fin}:${k}`)} style={{ paddingVertical: 8, paddingRight: 12, paddingLeft: 4, flexDirection: 'row', alignItems: 'center', gap: 2 }}>
                  <Ionicons name={oc ? 'add-circle-outline' : 'close'} size={15} color={t.muted} /><Text style={{ color: t.muted, fontSize: 11 }}>{oc ? 'mostrar' : 'ocultar'}</Text></Pressable></View>); })}</View>
            {ocultos.some((o) => o.startsWith(`${fin}:`)) ? <Pressable testID="ver-ocultos" onPress={() => setVerOcultos(!verOcultos)}><Text style={{ color: t.muted, fontSize: 13, textDecorationLine: 'underline' }}>{verOcultos ? 'Recolher ocultos' : `Mostrar ocultos (${ocultos.filter((o) => o.startsWith(`${fin}:`)).length})`}</Text></Pressable> : null}
          </>); })()}
        <Texto style={{ fontWeight: '800' }}>Itens de verificação ({itens.length})</Texto>
        {itens.map((it, i) => (
          <View key={i} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} testID={`item-${i}`}>
            <View style={{ flex: 1 }}><Campo rotulo={`Item ${i + 1}`} value={it} onChangeText={(v) => setItens(itens.map((x, k) => (k === i ? v : x)))} /></View>
            <Botao titulo="↑" variante="secundario" style={{ minHeight: 44, width: 44 }} desabilitado={i === 0} onPress={() => mover(i, -1)} />
            <Botao titulo="↓" variante="secundario" style={{ minHeight: 44, width: 44 }} desabilitado={i === itens.length - 1} onPress={() => mover(i, 1)} />
            <Botao titulo="✕" variante="secundario" style={{ minHeight: 44, width: 44 }} testID={`item-remover-${i}`} onPress={() => setItens(itens.filter((_, k) => k !== i))} />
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
