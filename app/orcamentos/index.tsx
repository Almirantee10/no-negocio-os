import { useSessao } from '../../src/lib/queries/sessao';
import React, { useMemo, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../src/lib/useTheme';
import { corOrc } from '../../src/lib/statusCor';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { CartaoIndicador, GradeIndicadores } from '../../src/components/CartaoIndicador';
import { router } from 'expo-router';
import { diasDesde, statusEfetivo, useOrcamentos } from '../../src/lib/queries/orcamentos';
import { formatBRL } from '../../src/lib/money';
import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import { Botao, Cabecalho, Campo, Chip, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { EsqueletoCartoesOs, EstadoLista } from '../../src/components/EstadosOs';
import { AbasContador, BotaoCartao, BotaoMais, CartaoPadrao, Pilula, casa, useLimite } from '../../src/components/ListaPadrao';
import { gerarPdf } from '../../src/lib/pdf';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Linking } from 'react-native';

export const ROTULO: Record<string, string> = { rascunho: 'Rascunho', enviado: 'Enviado', visualizado: 'Visualizado', aprovado: 'Aprovado', recusado: 'Recusado', vencido: 'Vencido', convertido: 'Convertido em O.S.' };

const ABAS: { id: string; rotulo: string; ok: (s: string) => boolean }[] = [
  { id: 'todos', rotulo: 'Todos', ok: () => true }, { id: 'rascunho', rotulo: 'Rascunhos', ok: (s) => s === 'rascunho' }, { id: 'enviado', rotulo: 'Enviados', ok: (s) => s === 'enviado' || s === 'visualizado' },
  { id: 'aprovado', rotulo: 'Aprovados', ok: (s) => s === 'aprovado' }, { id: 'convertido', rotulo: 'Convertidos', ok: (s) => s === 'convertido' }, { id: 'recusado', rotulo: 'Recusados', ok: (s) => s === 'recusado' }, { id: 'vencido', rotulo: 'Vencidos', ok: (s) => s === 'vencido' },
];
export default function Orcamentos() {
  const [aba, setAba] = useState('todos'); const [busca, setBusca] = useState(''); const [ordem, setOrdem] = useState('recentes');
  const { data, isLoading, error, refetch } = useOrcamentos(); const { pode } = useSessao(); const L = useLayout(); const t = useTheme(); const [filtro, setFiltro] = useState<'aguardando' | 'aprovados' | null>(null);
  const ind = useMemo(() => { const l = (data ?? []).map((o) => ({ st: statusEfetivo(o), total: Number(o.total) || 0 })); const ag = l.filter((x) => ['enviado', 'visualizado'].includes(x.st)); const ap = l.filter((x) => ['aprovado', 'convertido'].includes(x.st)); const dec = ap.length + l.filter((x) => ['recusado', 'vencido'].includes(x.st)).length;
    return { aguardando: ag.length, aprovados: ap.length, negociacao: ag.reduce((a, x) => a + x.total, 0), taxa: dec ? Math.round((ap.length / dec) * 100) : null }; }, [data]);
  const lista = useMemo(() => (data ?? []).filter((o) => { const st = statusEfetivo(o); return filtro === 'aguardando' ? ['enviado', 'visualizado'].includes(st) : filtro === 'aprovados' ? ['aprovado', 'convertido'].includes(st) : true; }), [data, filtro]);
  const visiveisTodos = useMemo(() => {
    const ab = ABAS.find((a) => a.id === aba) ?? ABAS[0]!;
    const l = lista.filter((o) => ab.ok(statusEfetivo(o)) && (!busca.trim() || casa(busca, [o.numero, o.cliente_nome, ROTULO[statusEfetivo(o)], formatBRL(o.total)])));
    const cmp: Record<string, (a: any, b: any) => number> = { recentes: (a, b) => b.numero - a.numero, antigos: (a, b) => a.numero - b.numero, valor: (a, b) => b.total - a.total, cliente: (a, b) => String(a.cliente_nome ?? '').localeCompare(String(b.cliente_nome ?? ''), 'pt-BR'), validade: (a, b) => String(a.validade ?? '9999').localeCompare(String(b.validade ?? '9999')) };
    return [...l].sort(cmp[ordem] ?? cmp.recentes!);
  }, [lista, aba, busca, ordem]);
  const { limite, mais } = useLimite([aba, busca, ordem, filtro]); const pagina = visiveisTodos.slice(0, limite);
  return (
    <Tela>
      <Cabecalho titulo="Orçamentos" />
      {pode('orcamento.criar') ? <Botao titulo="+ Novo orçamento" onPress={() => router.push('/orcamentos/novo')} /> : null}
      {!isLoading && !error && data?.length ? <>
          <GradeIndicadores>
            <CartaoIndicador testID="orc-kpi-aguardando" rotulo="Aguardando aprovação" valor={String(ind.aguardando)} cor="#CA8A04" icone="time-outline" onPress={() => setFiltro(filtro === 'aguardando' ? null : 'aguardando')} />
            <CartaoIndicador testID="orc-kpi-aprovados" rotulo="Aprovados" valor={String(ind.aprovados)} cor="#16A34A" icone="checkmark-circle-outline" onPress={() => setFiltro(filtro === 'aprovados' ? null : 'aprovados')} />
            <CartaoIndicador rotulo="Valor em negociação" valor={formatBRL(ind.negociacao)} cor="#2563EB" icone="wallet-outline" />
            <CartaoIndicador rotulo="Taxa de aprovação" valor={ind.taxa == null ? '—' : `${ind.taxa}%`} cor="#9333EA" icone="trending-up-outline" />
          </GradeIndicadores>
          {filtro ? <View style={{ flexDirection: 'row' }}><Chip testID="orc-filtro" rotulo={`Filtro: ${filtro === 'aguardando' ? 'Aguardando aprovação' : 'Aprovados'} ✕`} ativo onPress={() => setFiltro(null)} /></View> : null}
      </> : null}
      {!isLoading && !error && data?.length ? <>
        <AbasContador abas={ABAS.map((a) => ({ id: a.id, rotulo: a.rotulo, n: (data ?? []).filter((o) => a.ok(statusEfetivo(o))).length }))} ativa={aba} onChange={setAba} />
        <Campo rotulo="Buscar: nº, cliente, status…" value={busca} onChangeText={setBusca} testID="orc-busca" />
        <View style={{ maxWidth: 320 }}><Seletor rotulo="Ordenar por" opcoes={[{ id: 'recentes', rotulo: 'Mais recentes' }, { id: 'antigos', rotulo: 'Mais antigos' }, { id: 'valor', rotulo: 'Maior valor' }, { id: 'cliente', rotulo: 'Nome do cliente' }, { id: 'validade', rotulo: 'Validade' }]} valor={ordem} onChange={(v) => setOrdem((v as string) || 'recentes')} testID="orc-ordem" /></View>
      </> : null}
      {isLoading ? <EsqueletoCartoesOs /> : error && !data ? <EstadoLista testID="orc-erro" icone="alert-circle-outline" titulo="Não foi possível carregar as informações." texto="Tente novamente em instantes." acao="Tentar novamente" onAcao={() => refetch()} /> :
        !data?.length ? <EstadoLista testID="orc-vazio" icone="document-text-outline" titulo="Nenhum orçamento encontrado" texto="Crie um orçamento e envie para seu cliente." acao={pode('orcamento.criar') ? 'Novo orçamento' : undefined} onAcao={() => router.push('/orcamentos/novo')} /> :
        !visiveisTodos.length ? <EstadoLista testID="orc-sem-resultado" icone="search-outline" titulo="Nenhum resultado encontrado" texto="Tente alterar sua pesquisa ou escolher outra aba." acao="Limpar filtros" onAcao={() => { setBusca(''); setAba('todos'); setFiltro(null); }} /> :
        L.desktop ? <Tabela testID="tabela-orcamentos" linhas={visiveisTodos as any[]} onAbrir={(o: any) => router.push(`/orcamentos/${o.id}`)} ordemInicial={{ coluna: 'numero', desc: true }} colunas={[
          { id: 'numero', titulo: 'Nº', largura: 70, render: (o: any) => `#${o.numero}`, valor: (o: any) => o.numero },
          { id: 'cliente', titulo: 'Cliente', flex: 3, render: (o: any) => o.cliente_nome, valor: (o: any) => o.cliente_nome },
          { id: 'status', titulo: 'Status', flex: 1.5, render: (o: any) => ROTULO[statusEfetivo(o)] ?? statusEfetivo(o), valor: (o: any) => statusEfetivo(o) },
          { id: 'total', titulo: 'Valor', flex: 1.2, alinhar: 'right', render: (o: any) => formatBRL(o.total), valor: (o: any) => o.total },
          { id: 'criado', titulo: 'Criado em', flex: 1.2, render: (o: any) => new Date(o.criado_em).toLocaleDateString('pt-BR'), valor: (o: any) => o.criado_em },
        ]} /> :
        <>
          {pagina.map((o) => {
            const st = statusEfetivo(o); const c = corOrc(st); const parado = ['enviado', 'visualizado'].includes(st) ? diasDesde(o.criado_em) : 0;
            const abrir = () => router.push(`/orcamentos/${o.id}`);
            return (
              <CartaoPadrao key={o.id} testID={`orc-card-${o.numero}`} onPress={abrir}
                topoEsq={<Pilula rotulo={ROTULO[st] ?? st} cor={c.cor} fundo={c.cor + '1F'} icone={c.icone} />}
                topoDir={<Texto muted style={{ fontSize: 13 }}>{new Date(o.criado_em).toLocaleDateString('pt-BR')}</Texto>}
                menu={<MenuAcoes itens={[
                  { rotulo: 'Visualizar orçamento', onPress: abrir },
                  { rotulo: 'Visualizar PDF', onPress: () => { void gerarPdf('orcamento', o.id).then((r) => Linking.openURL(r.url)).catch(() => {}); } },
                  ...((o as any).cliente_whatsapp ? [{ rotulo: 'Falar com o cliente no WhatsApp', onPress: () => { void Linking.openURL(whatsappLink((o as any).cliente_whatsapp)); } }] : []),
                ]} />}
                titulo={`Orçamento Nº ${String(o.numero).padStart(4, '0')}`}
                campos={[{ rotulo: 'Cliente', valor: o.cliente_nome }, { rotulo: 'Valor total', valor: formatBRL(o.total) }, { rotulo: 'Validade', valor: o.validade ? new Date(o.validade + 'T12:00:00').toLocaleDateString('pt-BR') : null }]}
                rodapeEsq={<BotaoCartao principal testID={`orc-abrir-${o.numero}`} rotulo="Detalhes" icone="document-text-outline" onPress={abrir} />}
                rodapeDir={parado >= 3 ? <Texto style={{ color: '#CA8A04', fontWeight: '700', fontSize: 13 }}>Sem resposta há {parado} dias</Texto> : undefined} />);
          })}
          <BotaoMais total={visiveisTodos.length} limite={limite} onMais={mais} />
        </>}
    </Tela>
  );
}
