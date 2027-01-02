import React, { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../lib/useTheme';
import { COLUNAS, PRESETS, TOM_STATUS, filtrarLinhas, paraCsv, relativo, rotuloStatus, textoCelula, contar, type Linha } from '../../lib/admin';
import { pode, useAdminLinhas, useAdminPerm } from '../../lib/queries/admin';
import { salvarTexto } from '../../lib/arquivo';
import { BotaoMini, Caixa, Estado, Janela, Pagina, Painel, Selo, TabelaAdmin, fData, fDataHora, useCoresTom, type ColunaA } from './ui';
import { formatBRL } from '../../lib/money';

// Lista padrão de empresas do painel: busca, filtros, colunas escolhidas, ordenação, paginação e exportação.
export function ListaEmpresas({ titulo, sub, presets, presetPadrao, colunasPadrao, extra }: { titulo: string; sub?: string; presets: string[]; presetPadrao?: string | null; colunasPadrao?: string[]; extra?: (l: Linha[]) => React.ReactNode }) {
  const t = useTheme(); const cor = useCoresTom(); const q = useAdminLinhas(); const perm = useAdminPerm(); const params = useLocalSearchParams<{ preset?: string; status?: string; segmento?: string }>();
  const [busca, setBusca] = useState(''); const [seg, setSeg] = useState<string | null>(params.segmento ?? null); const [uf, setUf] = useState<string | null>(null); const [prod, setProd] = useState<string | null>(null); const [colJanela, setColJanela] = useState(false);
  const presetAtual = (params.preset && PRESETS[params.preset] ? params.preset : presetPadrao ?? null) as string | null;
  const [cols, setCols] = useState<string[]>(colunasPadrao ?? COLUNAS.filter((c) => c.padrao).map((c) => c.id));
  const linhas = q.data ?? []; const filtradas = useMemo(() => filtrarLinhas(linhas, { busca, preset: presetAtual ?? undefined, status: params.status, segmento: seg ?? undefined, uf: uf ?? undefined, produto: prod ?? undefined }), [linhas, busca, presetAtual, params.status, seg, uf, prod]);
  const definidas = COLUNAS.filter((c) => cols.includes(c.id)); const ver = pode(perm.data, 'financeiro.ver');
  const colunas: ColunaA<Linha>[] = definidas.filter((c) => ver || !['mensalidade', 'ult_pag'].includes(c.id)).map((c) => ({ id: c.id, titulo: c.titulo, largura: c.id === 'nome' || c.id === 'email' ? 200 : c.id === 'segmento' ? 150 : 130, valor: (l) => (c.id === 'venc' ? l.proximo_vencimento ?? l.trial_fim ?? l.acesso_ate : c.valor(l) as any),
    render: (l) => {
      if (c.id === 'status') return <Selo texto={rotuloStatus(l.status)} tom={TOM_STATUS[l.status] ?? 'neutro'} />;
      if (c.id === 'venc') { const r = relativo(l); return <View><Text style={{ color: cor(r.tom), fontWeight: '700', fontSize: 14 }}>{r.texto}</Text><Text style={{ color: t.muted, fontSize: 12 }}>{fData(l.proximo_vencimento ?? l.trial_fim ?? l.acesso_ate ?? l.periodo_fim)}</Text></View>; }
      if (c.id === 'nome') return <View><Text style={{ color: t.fg, fontWeight: '700', fontSize: 14 }} numberOfLines={1}>{l.nome}</Text>{l.nome_fantasia && l.nome_fantasia !== l.nome ? <Text style={{ color: t.muted, fontSize: 12 }} numberOfLines={1}>{l.nome_fantasia}</Text> : null}</View>;
      if (c.id === 'ult_acesso') return fDataHora(l.ultimo_acesso) === '—' ? 'Nunca' : fDataHora(l.ultimo_acesso);
      if (c.id === 'mensalidade') return l.valor_efetivo != null ? formatBRL(l.valor_efetivo) : '—';
      return textoCelula(c, l) || '—';
    } }));
  const segs = useMemo(() => contar(linhas, (l) => l.segmento).map((x) => x[0]), [linhas]); const ufs = useMemo(() => contar(linhas, (l) => l.uf).map((x) => x[0]).sort(), [linhas]);
  const exportar = async () => { await salvarTexto(`${titulo.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.csv`, paraCsv(filtradas, definidas.filter((c) => ver || !['mensalidade', 'ult_pag'].includes(c.id)))); };
  const irPreset = (p: string | null) => router.setParams({ preset: p ?? '' } as any);
  return (
    <Pagina titulo={titulo} sub={sub} acoes={<><BotaoMini titulo="Colunas" icone="options-outline" onPress={() => setColJanela(true)} testID="btn-colunas" /><BotaoMini titulo="Exportar Excel (CSV)" icone="download-outline" onPress={exportar} testID="btn-exportar" /></>}>
      <Estado carregando={q.isLoading} erro={q.error} onTentar={() => q.refetch()}>
        {extra ? extra(linhas) : null}
        <Painel>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>
            <View style={{ flex: 2, minWidth: 240 }}><Caixa valor={busca} onChange={setBusca} placeholder="Buscar por nome, e-mail, telefone ou CPF/CNPJ" testID="busca-empresas" /></View>
          </View>
          {presets.length > 1 ? <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
            <BotaoMini titulo={`Todos (${linhas.filter((l) => presets.some((p) => PRESETS[p].teste(l, new Date()))).length})`} ativo={!presetAtual} onPress={() => irPreset(null)} testID="preset-todos" />
            {presets.map((p) => <BotaoMini key={p} testID={`preset-${p}`} titulo={`${PRESETS[p].rotulo} (${linhas.filter((l) => PRESETS[p].teste(l, new Date())).length})`} ativo={presetAtual === p} onPress={() => irPreset(p)} />)}</View> : null}
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }} testID="filtro-produto">
            <Text style={{ color: t.muted, fontSize: 13 }}>Produto:</Text><BotaoMini titulo="Todos" ativo={!prod} onPress={() => setProd(null)} />{[['os', 'O.S.'], ['automotivo', 'Automotivo'], ['transportadora', 'Transportadora'], ['aluguel', 'Aluguel']].map(([id, rot]) => <BotaoMini key={id} testID={`produto-${id}`} titulo={`${rot} (${linhas.filter((l) => (l.produto ?? 'os') === id).length})`} ativo={prod === id} onPress={() => setProd(prod === id ? null : id)} />)}
          </View>
          <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
            <Text style={{ color: t.muted, fontSize: 13 }}>Segmento:</Text><BotaoMini titulo="Todos" ativo={!seg} onPress={() => setSeg(null)} />{segs.map((s) => <BotaoMini key={s} titulo={s} ativo={seg === s} onPress={() => setSeg(seg === s ? null : s)} />)}
            {ufs.length ? <><Text style={{ color: t.muted, fontSize: 13, marginLeft: 8 }}>Estado:</Text>{ufs.map((u) => <BotaoMini key={u} titulo={u} ativo={uf === u} onPress={() => setUf(uf === u ? null : u)} />)}</> : null}
          </View>
        </Painel>
        <TabelaAdmin testID="tabela-empresas" colunas={colunas} linhas={filtradas} onAbrir={(l) => router.push(`/admin/empresa/${l.id}` as any)} vazio="Nenhuma empresa encontrada com estes filtros." ordemInicial={{ coluna: 'criado', desc: true }} />
      </Estado>
      <Janela titulo="Escolher colunas" aberto={colJanela} onFechar={() => setColJanela(false)}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{COLUNAS.filter((c) => ver || !['mensalidade', 'ult_pag'].includes(c.id)).map((c) => <BotaoMini key={c.id} titulo={c.titulo} ativo={cols.includes(c.id)} onPress={() => setCols((l) => (l.includes(c.id) ? (l.length > 1 ? l.filter((x) => x !== c.id) : l) : [...l, c.id]))} testID={`col-op-${c.id}`} />)}</View>
        <BotaoMini titulo="Concluir" ativo onPress={() => setColJanela(false)} />
      </Janela>
    </Pagina>
  );
}
