import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useSessao } from '../lib/queries/sessao';
import { useMetas, useSalvarMeta } from '../lib/queries/financeiro';
import { useTheme } from '../lib/useTheme';
import { formatBRL, parseBRL } from '../lib/money';
import { Botao, Campo, Cartao, Carregando, Erro, Sucesso, Texto } from './ui';

const TIPOS: { id: string; rotulo: string; fmt: (n: number) => string; limite?: boolean }[] = [
  { id: 'faturamento', rotulo: 'Faturamento mensal', fmt: formatBRL }, { id: 'recebimento', rotulo: 'Recebimento mensal', fmt: formatBRL }, { id: 'lucro', rotulo: 'Lucro estimado mensal', fmt: formatBRL },
  { id: 'qtd_servicos', rotulo: 'Quantidade de serviços', fmt: (n) => String(n) }, { id: 'limite_despesas', rotulo: 'Limite de despesas', fmt: formatBRL, limite: true }, { id: 'limite_inadimplencia', rotulo: 'Limite de inadimplência (%)', fmt: (n) => `${n}%`, limite: true }];

export function FinMetas() {
  const t = useTheme(); const { pode, empresa } = useSessao(); const metas = useMetas(); const salvar = useSalvarMeta(); const editar = pode('financeiro.editar');
  const [v, setV] = useState<Record<string, string>>({}); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  async function gravar(tipo: string) {
    setErro(null); setOk(null); const txt = (v[tipo] ?? '').trim();
    try { if (!txt) { await salvar.mutateAsync({ tipo, valor: null }); setOk('Meta removida.'); } else { const n = parseBRL(txt); if (!(n >= 0)) return setErro('Informe um valor válido.'); await salvar.mutateAsync({ tipo, valor: n }); setOk('Meta salva.'); } setV((x) => ({ ...x, [tipo]: '' })); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 12 }}>
      <Texto muted>Metas do mês corrente, calculadas automaticamente a partir das O.S., recebimentos{empresa?.usar_despesas ? ' e despesas' : ''}.</Texto>
      {ok ? <Sucesso mensagem={ok} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {metas.isLoading ? <Carregando /> : metas.error ? <Erro mensagem="Não foi possível carregar as metas." onTentar={() => metas.refetch()} /> : null}
      {TIPOS.filter((x) => !(x.id === 'limite_despesas' && !empresa?.usar_despesas)).map((x) => { const m = metas.data?.find((y) => y.tipo === x.id); const pct = m?.percentual ?? 0; const estoura = x.limite && pct > 100; return (
        <Cartao key={x.id} testID={`meta-${x.id}`}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{x.rotulo}</Text>
          {m ? <>
            <Text style={{ color: t.fg }}>Meta {x.fmt(m.meta)} · Realizado {x.fmt(m.realizado)}</Text>
            <View style={{ height: 10, borderRadius: 5, backgroundColor: t.border }}><View style={{ height: 10, borderRadius: 5, width: `${Math.min(100, Math.max(2, pct))}%`, backgroundColor: estoura ? t.danger : t.primary }} /></View>
            <Text style={{ color: estoura ? t.danger : t.fg, fontWeight: '700' }}>{pct.toLocaleString('pt-BR')}% {x.limite ? 'do limite' : 'atingido'}{!x.limite ? ` · faltam ${x.fmt(m.restante)}` : ''}</Text>
            <Text style={{ color: t.muted, fontSize: 13 }}>{m.dias_restantes} dias restantes{!x.limite ? ` · projeção de fechamento ${x.fmt(m.projecao)}` : ''}{m.por_dia_necessario ? ` · precisa de ${x.fmt(m.por_dia_necessario)} por dia` : ''}</Text>
          </> : <Texto muted>Meta não definida.</Texto>}
          {editar ? <View style={{ flexDirection: 'row', gap: 8, alignItems: 'flex-end' }}><View style={{ flex: 1 }}><Campo rotulo={m ? 'Alterar (vazio remove)' : 'Definir meta'} value={v[x.id] ?? ''} onChangeText={(s) => setV((o) => ({ ...o, [x.id]: s }))} keyboardType="decimal-pad" testID={`meta-in-${x.id}`} /></View><Botao titulo="Salvar" onPress={() => gravar(x.id)} carregando={salvar.isPending} style={{ minHeight: 48, paddingHorizontal: 16 }} testID={`meta-salvar-${x.id}`} /></View> : null}
        </Cartao>); })}
    </View>
  );
}
