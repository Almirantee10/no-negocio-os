import React, { useState } from 'react';
import { Platform, Pressable, ScrollView, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { useSessao } from '../lib/queries/sessao';
import { useEquipe } from '../lib/queries/equipe';
import { useDesempenhoTecnicos } from '../lib/queries/dashboard';
import { GRUPO_OS, colunasDesempenho, csvDesempenho, fmtDesempenho, htmlDesempenho, totalDesempenho } from '../lib/desempenho';
import { intervalo } from '../lib/periodos';
import { recursosDaEmpresa } from '../lib/recursos';
import { tiposDaEmpresa } from '../lib/tiposNegocio';
import { salvarTexto } from '../lib/arquivo';
import { CampoData } from './CampoData';
import { ComposicaoFaturado } from './gestao/Composicao';
import { Botao, Carregando, Chip, Erro } from './ui';

const PER: [string, string][] = [['hoje', 'Hoje'], ['semana', 'Esta semana'], ['mes', 'Este mês'], ['mes_ant', 'Mês anterior'], ['ano', 'Este ano'], ['custom', 'Personalizado']];
const dBR = (iso: string) => iso.split('-').reverse().join('/');
export function DesempenhoRelatorio({ categoria = null }: { categoria?: string | null }) {
  const t = useTheme(); const { empresa, pode } = useSessao(); const eqp = useEquipe();
  const [per, setPer] = useState('mes'); const hoje = intervalo('hoje').ini; const [ci, setCi] = useState(hoje); const [cf, setCf] = useState(hoje);
  const { ini, fim } = per === 'custom' ? { ini: ci, fim: cf } : intervalo(per); const [tec, setTec] = useState<string | null>(null); const [compAb, setCompAb] = useState<Set<string>>(new Set()); const [msg, setMsg] = useState<string | null>(null);
  const valido = /^\d{4}-\d{2}-\d{2}$/.test(ini) && /^\d{4}-\d{2}-\d{2}$/.test(fim) && ini <= fim;
  const q = useDesempenhoTecnicos(ini, fim, tec, valido, categoria); const rec = recursosDaEmpresa(tiposDaEmpresa(empresa));
  const op = { financeiro: pode('financeiro.ver'), horas: rec.horas, km: rec.km }; const cols = colunasDesempenho(op); const tecnicos = (eqp.data ?? []).filter((m) => m.atende || m.ativo);
  const dados = q.data ?? []; const periodo = `Período: ${dBR(ini)} a ${dBR(fim)}${tec ? ` · ${dados[0]?.nome ?? ''}` : ' · Todos os técnicos'}`;
  const baixar = async () => { setMsg(null); try { await salvarTexto(`desempenho-por-tecnico-${ini}-a-${fim}.csv`, csvDesempenho(dados, op)); setMsg('Arquivo gerado. Ele abre no Excel.'); } catch (e: any) { setMsg(e.message ?? 'Não foi possível gerar o arquivo.'); } };
  const pdf = () => { const w = window.open('', '_blank'); if (!w) { setMsg('O navegador bloqueou a janela. Libere pop-ups e tente de novo.'); return; } w.document.write(htmlDesempenho(dados, op, 'Desempenho por técnico', periodo)); w.document.close(); w.focus(); setTimeout(() => w.print(), 300); };
  const total = dados.length > 1 ? totalDesempenho(dados) : null;
  const abrir = (id: string, user: string) => { const g = GRUPO_OS[id]; if (g) router.push(`/os?grupo=${g}&tec=${user}` as any); };
  const Linha = ({ l, destaque }: { l: (typeof dados)[number]; destaque?: boolean }) => (
    <View testID={`desemp-${l.user_id}`} style={{ borderWidth: 1, borderColor: t.border, borderRadius: 12, backgroundColor: destaque ? (t.claro ? '#F0F6F2' : '#20372A') : t.card, padding: 12, gap: 8 }}>
      <Text style={{ color: t.fg, fontWeight: '700', fontSize: 16 }}>{l.nome}{l.user_id !== 'total' && !l.ativo ? ' (desativado)' : ''}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
        {cols.map((c) => { const total = c.id === 'valor_total'; const toque = total || (l.user_id !== 'total' && !!GRUPO_OS[c.id as string]); return (
          <Pressable key={String(c.id)} disabled={!toque} accessibilityRole={toque ? 'button' : undefined} onPress={() => total ? setCompAb((a) => { const n = new Set(a); if (n.has(l.user_id)) n.delete(l.user_id); else n.add(l.user_id); return n; }) : abrir(c.id as string, l.user_id)} style={{ minWidth: 120, flexGrow: 1, flexBasis: 120, gap: 2 }}>
            <Text style={{ color: t.muted, fontSize: 12 }}>{c.rotulo}</Text>
            <Text style={{ color: c.id === 'atrasadas' && Number(l[c.id]) > 0 ? t.danger : t.fg, fontSize: 16, fontWeight: '600', textDecorationLine: toque ? 'underline' : 'none' }}>{fmtDesempenho(c, l[c.id])}</Text>
          </Pressable>); })}
      </View>
      {compAb.has(l.user_id) && op.financeiro ? <ComposicaoFaturado testID={`desemp-comp-${l.user_id}`} linha={l} comKm={op.km} /> : null}
    </View>);
  return (
    <View testID="rel-desempenho" style={{ gap: 12 }}>
      <Text style={{ color: t.muted, fontSize: 13 }}>Período</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{PER.map(([id, n]) => <Chip key={id} testID={`desemp-per-${id}`} rotulo={n} ativo={per === id} onPress={() => setPer(id)} />)}</View>
      {per === 'custom' ? <View style={{ gap: 8 }}><CampoData rotulo="De (AAAA-MM-DD)" value={ci} onChangeText={setCi} testID="desemp-de" /><CampoData rotulo="Até (AAAA-MM-DD)" value={cf} onChangeText={setCf} testID="desemp-ate" />{!valido ? <Erro mensagem="Informe um período válido: a data inicial não pode ser depois da final." /> : null}</View> : null}
      <Text style={{ color: t.muted, fontSize: 13 }}>Técnico</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
        <Chip testID="desemp-tec-todos" rotulo="Todos os técnicos" ativo={!tec} onPress={() => setTec(null)} />
        {tecnicos.map((m) => <Chip key={m.user_id} testID={`desemp-tec-${m.user_id}`} rotulo={(m.nome.trim().split(/\s+/)[0] || m.nome) + (m.ativo ? '' : ' (desativado)')} ativo={tec === m.user_id} onPress={() => setTec(m.user_id)} />)}
      </ScrollView>
      {q.isLoading && valido ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar o relatório." onTentar={() => q.refetch()} /> : valido ? (
        !dados.length ? <Text style={{ color: t.muted }}>Nenhum técnico com atividade neste período.</Text> : <View style={{ gap: 10 }}>
          {dados.map((l) => <Linha key={l.user_id} l={l} />)}
          {total ? <Linha l={total} destaque /> : null}
          <Text style={{ color: t.muted, fontSize: 12 }}>O valor total da O.S. fica com o técnico responsável (sem contar em dobro). Toque nos números sublinhados para ver as O.S.; toque no valor total para ver mão de obra, peças e KM.</Text>
          <Botao testID="desemp-excel" titulo="Exportar para Excel (CSV)" variante="secundario" onPress={baixar} />
          {Platform.OS === 'web' ? <Botao testID="desemp-pdf" titulo="Exportar PDF" variante="secundario" onPress={pdf} /> : null}
          {msg ? <Text style={{ color: t.muted, fontSize: 13 }}>{msg}</Text> : null}
        </View>) : null}
    </View>);
}
