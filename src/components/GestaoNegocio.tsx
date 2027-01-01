import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { router } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { useLayout } from '../lib/useLayout';
import { useSessao } from '../lib/queries/sessao';
import { useEquipe } from '../lib/queries/equipe';
import { useDashboard, useDesempenhoTecnicos, useIndicadoresAssistencia } from '../lib/queries/dashboard';
import { useGestaoAnalise, useGestaoSerie, useGestaoSituacao } from '../lib/queries/gestao';
import { useCadastro } from '../lib/queries/cadastros';
import { catsVisiveis } from '../lib/categoriasSeg';
import { perfilPainel } from '../lib/painelSegmento';
import { tiposDaEmpresa } from '../lib/tiposNegocio';
import { ROTULO_STATUS } from '../lib/os';
import { formatBRL } from '../lib/money';
import { ymd } from '../lib/agenda';
import { COR_STATUS, SEM_RESPONSAVEL, gerarBuckets, granularidade, mapaCores, periodoAnterior, resolverPeriodo, rotuloPeriodo, totaisPorTecnico, totalGeral, valoresPorBucket, variacaoPct, type Bucket, type Metrica, type PeriodoId } from '../lib/gestao';
import { Botao, Cartao, Carregando, Chip, Erro, Grade, Texto } from './ui';
import { Recolhivel } from './Recolhivel';
import { PainelTecnicos, TabelaTecnicos } from './PainelTecnicos';
import { BarrasH, ColunasEvolucao, LinhasEvolucao, Rosca, type SerieG } from './gestao/Graficos';
import { ComposicaoFaturado } from './gestao/Composicao';
import { totalDesempenho } from '../lib/desempenho';
import { Barras, CartaoReceber, CartaoReceita, Kpi } from './gestao/Cartoes';

// Filtros ficam guardados fora do componente: ao voltar de um detalhamento a tela continua no mesmo período e técnico.
const memo: { per: PeriodoId; ano: number; custom: { ini: string; fim: string } | null; tec: string | null; cat: string | null; fatur: 'barras' | 'rosca'; evo: Metrica } = { per: 'mes', ano: new Date().getFullYear(), custom: null, tec: null, cat: null, fatur: 'barras', evo: 'faturado' };
const PERIODOS_G: [PeriodoId, string][] = [['hoje', 'Hoje'], ['7d', 'Últimos 7 dias'], ['mes', 'Este mês'], ['mes_ant', 'Mês anterior'], ['ano', 'Este ano'], ['custom', 'Personalizado']];
const dec = (n: number) => String(Math.round(n * 10) / 10).replace('.', ',');
const fmtH = (n: number) => `${dec(n)} h`; const fmtN = (n: number) => String(Math.round(n));
const isoDeBR = (s: string) => { const m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})$/); if (!m) return null; const d = new Date(Date.UTC(+m[3]!, +m[2]! - 1, +m[1]!)); return d.getUTCMonth() === +m[2]! - 1 ? `${m[3]}-${m[2]}-${m[1]}` : null; };
const mascaraData = (v: string) => v.replace(/\D/g, '').slice(0, 8).replace(/(\d{2})(\d)/, '$1/$2').replace(/(\d{2})\/(\d{2})(\d)/, '$1/$2/$3');
const NOME_GRAN = { hora: 'hora', dia: 'dia', mes: 'mês' } as const;

function Bloco({ titulo, children, testID }: { titulo: string; children: React.ReactNode; testID?: string }) {
  const t = useTheme();
  return <View testID={testID} style={{ gap: 10 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{titulo}</Text>{children}</View>;
}
function CartaoG({ titulo, sub, children, testID }: { titulo: string; sub?: string; children: React.ReactNode; testID?: string }) {
  const t = useTheme();
  return (
    <View testID={testID} style={{ backgroundColor: t.card, borderRadius: 12, borderWidth: 1, borderColor: t.border, padding: 12, gap: 10 }}>
      <View><Text style={{ color: t.fg, fontWeight: '700', fontSize: 14 }}>{titulo}</Text>{sub ? <Text style={{ color: t.muted, fontSize: 12 }}>{sub}</Text> : null}</View>
      {children}
    </View>);
}
const Vazio = () => <Texto muted>Nenhum atendimento registrado neste período.</Texto>;

export function GestaoNegocio() {
  const t = useTheme(); const L = useLayout(); const { empresa, pode } = useSessao(); const eqp = useEquipe(); const hoje = ymd(new Date());
  const [f, setF] = useState({ ...memo }); const set = (p: Partial<typeof memo>) => { Object.assign(memo, p); setF({ ...memo }); };
  const [compAberta, setCompAberta] = useState(false);
  const [ocultos, setOcultos] = useState<Set<string>>(new Set()); const [de, setDe] = useState(''); const [ate, setAte] = useState(''); const [erroData, setErroData] = useState<string | null>(null);
  const tiposEmp = tiposDaEmpresa(empresa); const fin = !!pode('financeiro.ver'); const todas = !!pode('os.ver_todas');
  const tecnicos = (eqp.data ?? []).filter((m) => m.ativo && m.atende); const equipeUI = tecnicos.length >= 2 && todas;
  const catsQ = useCadastro('categorias_equipamento'); const cats = catsVisiveis(((catsQ.data ?? []) as any[]).filter((c) => c.ativo), empresa as any);
  const catUI = cats.length > 1; const categoria = catUI && cats.some((c: any) => c.id === f.cat) ? f.cat : null;
  const tec = equipeUI ? f.tec : null;
  const { ini, fim } = resolverPeriodo(f.per, f.ano, f.custom, hoje); const gran = granularidade(ini, fim);
  const buckets = useMemo(() => gerarBuckets(ini, fim, gran, hoje, new Date().getHours()), [ini, fim, gran, hoje]);
  const ant = periodoAnterior(ini, fim);
  const dash = useDashboard(ini, fim, tec, categoria); const serie = useGestaoSerie(ini, fim, tec, gran, true, categoria); const serieAnt = useGestaoSerie(ant.ini, ant.fim, tec, gran, fin, categoria); const ana = useGestaoAnalise(ini, fim, tec, categoria);
  const sit = useGestaoSituacao(ini, fim, tec, categoria); const des = useDesempenhoTecnicos(ini, fim, null, equipeUI, categoria); const ia = useIndicadoresAssistencia(ini, tiposEmp.includes('interna') && !tec);
  const anoAtual = Number(hoje.slice(0, 4)); const anoIni = Math.min(anoAtual - 1, Number(String((empresa as any)?.criado_em ?? '').slice(0, 4)) || anoAtual - 1);
  const rows = serie.data ?? []; const d = dash.data;
  // Urbano só com valor fechado: sem horas nem KM registrados no período, esses indicadores não aparecem (nada é apagado).
  const temHK = rows.some((r: any) => Number(r.horas ?? 0) > 0) || (des.data ?? []).some((x) => x.horas > 0 || x.km > 0);
  const perfil = perfilPainel(tiposEmp, { horasKmComDados: temHK }); const rec = perfil.rec; const oficina = perfil.oficina;

  const nomes = new Map<string, string>(); for (const m of eqp.data ?? []) nomes.set(m.user_id, m.nome); for (const x of des.data ?? []) nomes.set(x.user_id, x.nome); nomes.set(SEM_RESPONSAVEL, 'Sem responsável');
  const cores = useMemo(() => mapaCores([...(eqp.data ?? []).map((m) => m.user_id), ...(des.data ?? []).map((x) => x.user_id), ...rows.map((r) => r.user_id ?? SEM_RESPONSAVEL)]), [eqp.data, des.data, rows]);
  const nomeTec = tec ? (nomes.get(tec) ?? '') : '';
  const detalhe = (ind: string, tid: string | null, b?: Bucket) => router.push(`/desempenho?ind=${ind}&ini=${b?.ini ?? ini}&fim=${b?.fim ?? fim}${tid ? `&tec=${tid}` : ''}&nome=${encodeURIComponent(tid ? (nomes.get(tid) ?? '') : 'Equipe')}` as any);
  const lista = (id: string | null) => router.push(`/os?${id ? `tec=${id}&` : ''}` as any);

  const totFat = totalGeral(rows, 'faturado'); const totFatAnt = totalGeral(serieAnt.data ?? [], 'faturado'); const varFat = serieAnt.data ? variacaoPct(totFat, totFatAnt) : null;
  const passados = Math.max(1, buckets.filter((b) => !b.futuro).length);
  const corBase = t.claro ? '#166534' : '#4ADE80'; const corAzul = t.claro ? '#2563EB' : '#60A5FA';
  const serieFat: SerieG[] = [{ id: 'faturado', rotulo: 'Faturamento', cor: corBase, valores: valoresPorBucket(rows, buckets, 'faturado') }];
  const serieAt: SerieG[] = [{ id: 'abertas', rotulo: perfil.rotulos.recebidasXEntregues[0], cor: corAzul, valores: valoresPorBucket(rows, buckets, 'abertas') }, { id: 'finalizadas', rotulo: perfil.rotulos.recebidasXEntregues[1], cor: corBase, valores: valoresPorBucket(rows, buckets, 'finalizadas') }];

  // Técnicos exibidos nos comparativos: os da equipe com atividade (mesmo critério dos cartões) + "Sem responsável" quando há valor.
  const base = (des.data ?? []).filter((x) => x.ativo || x.finalizadas > 0 || x.responsavel > 0); const dadosTec = tec ? base.filter((x) => x.user_id === tec) : base;
  const compTotal = fin && dadosTec.length ? totalDesempenho(dadosTec) : null;
  const linhasMetrica = (m: Metrica) => { const tot = totaisPorTecnico(rows, m); const ids = [...base.map((x) => x.user_id)]; if ((tot.get(SEM_RESPONSAVEL) ?? 0) > 0) ids.push(SEM_RESPONSAVEL);
    return ids.map((id) => ({ id, rotulo: nomes.get(id) ?? 'Técnico', valor: tot.get(id) ?? 0, cor: cores.get(id) ?? '#475569' })).sort((a, b) => b.valor - a.valor); };
  const fmtM = (m: Metrica) => (m === 'faturado' || m === 'recebido' ? formatBRL : m === 'horas' ? fmtH : fmtN);
  const serieEquipe = (m: Metrica): SerieG[] => linhasMetrica(m).map((l) => ({ id: l.id, rotulo: l.rotulo, cor: l.cor, valores: valoresPorBucket(rows, buckets, m, l.id) })).filter((s) => s.valores.some((v) => v > 0) || !ocultos.has(s.id));
  const METR: [Metrica, string, boolean][] = [['faturado', 'Faturamento', fin], ['finalizadas', 'O.S. finalizadas', true], ['horas', 'Horas', rec.horas], ['abertas', 'O.S. abertas', true]];
  const evo = METR.find((x) => x[0] === f.evo && x[2]) ? f.evo : 'finalizadas';
  const totalOs = (sit.data ?? []).reduce((a, x) => a + x.n, 0);
  const total = (m: Metrica) => totalGeral(rows, m);
  const minKpi = L.desktop ? 210 : 150; const larg = L.desktop ? 420 : 300;
  const periodoTxt = `${rotuloPeriodo(ini, fim)} · por ${NOME_GRAN[gran]}`;

  function aplicarCustom() {
    const a = isoDeBR(de), b = isoDeBR(ate); if (!a || !b) return setErroData('Informe as datas no formato dd/mm/aaaa.'); if (b < a) return setErroData('A data final deve ser igual ou posterior à inicial.');
    if ((new Date(b).getTime() - new Date(a).getTime()) / 86400000 > 1095) return setErroData('Escolha um período de até 3 anos.');
    setErroData(null); set({ per: 'custom', custom: { ini: a, fim: b } });
  }
  const carregando = dash.isLoading;
  const falha = dash.error;
  const erroSerie = serie.error ? <Erro mensagem="Não foi possível carregar a evolução do período." onTentar={() => { void serie.refetch(); void sit.refetch(); }} /> : null;

  return (
    <View testID="gestao-negocio" style={{ gap: 14 }}>
      {/* Filtros gerais: valem para todos os blocos */}
      <View style={{ gap: 8 }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
          {PERIODOS_G.slice(0, 5).map(([id, n]) => <Chip key={id} testID={`gp-${id}`} rotulo={n} ativo={f.per === id && (id !== 'ano' || f.ano === anoAtual)} onPress={() => set({ per: id, ano: anoAtual })} />)}
          <Chip testID="gp-ano_ant" rotulo="Ano anterior" ativo={f.per === 'ano' && f.ano === anoAtual - 1} onPress={() => set({ per: 'ano', ano: anoAtual - 1 })} />
          <Chip testID="gp-custom" rotulo="Personalizado" ativo={f.per === 'custom'} onPress={() => set({ per: 'custom' })} />
        </ScrollView>
        {f.per === 'ano' && anoIni < anoAtual - 1 ? <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{Array.from({ length: anoAtual - anoIni + 1 }, (_, i) => anoAtual - i).map((a) => <Chip key={a} testID={`gp-ano-${a}`} rotulo={String(a)} ativo={f.ano === a} onPress={() => set({ per: 'ano', ano: a })} />)}</ScrollView> : null}
        {f.per === 'custom' ? (
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
              {[['De', de, setDe, 'gp-de'], ['Até', ate, setAte, 'gp-ate']].map(([r, v, fn, id]: any) => <TextInput key={id} testID={id} accessibilityLabel={r} value={v} onChangeText={(x) => fn(mascaraData(x))} placeholder={`${r} dd/mm/aaaa`} placeholderTextColor={t.muted} keyboardType="number-pad" style={{ flexGrow: 1, flexBasis: 130, minHeight: 44, borderWidth: 1, borderColor: t.border, borderRadius: 10, paddingHorizontal: 10, color: t.fg, backgroundColor: t.campo }} />)}
              <Botao titulo="Aplicar" onPress={aplicarCustom} style={{ minHeight: 44 }} />
            </View>
            {erroData ? <Text style={{ color: t.danger, fontSize: 13 }}>{erroData}</Text> : null}
          </View>) : null}
        {equipeUI ? (
          <View testID="painel-tecnico" style={{ gap: 6 }}>
            <Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>Técnico</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
              <Chip testID="dash-tec-todos" rotulo="Todos os técnicos" ativo={!tec} onPress={() => set({ tec: null })} />
              {tecnicos.map((m) => <Chip key={m.user_id} testID={`dash-tec-${m.user_id}`} rotulo={m.nome.trim().split(/\s+/)[0] || m.nome} ativo={tec === m.user_id} onPress={() => set({ tec: m.user_id })} />)}
            </ScrollView>
          </View>) : null}
        {catUI ? (
          <View testID="painel-categoria" style={{ gap: 6 }}>
            <Text style={{ color: t.fg, fontWeight: '500', fontSize: 14 }}>Categoria</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 8 }}>
              <Chip testID="dash-cat-todas" rotulo="Todas" ativo={!categoria} onPress={() => set({ cat: null })} />
              {cats.map((c: any) => <Chip key={c.id} testID={`dash-cat-${c.id}`} rotulo={c.nome} ativo={categoria === c.id} onPress={() => set({ cat: c.id })} />)}
            </ScrollView>
          </View>) : null}
        <Text style={{ color: t.muted, fontSize: 12 }}>{periodoTxt}{tec ? ` · ${nomeTec}` : ''}{categoria ? ` · ${cats.find((c: any) => c.id === categoria)?.nome ?? ''}` : ''}</Text>
      </View>

      {carregando ? <Carregando /> : falha || !d ? <Erro mensagem="Não foi possível carregar o painel." onTentar={() => { void dash.refetch(); void serie.refetch(); }} /> : <>
        {/* Bloco 1 — Resumo financeiro */}
        {fin && d.faturado !== undefined ? (
          <Bloco titulo="Resumo financeiro" testID="bloco-financeiro">
            <CartaoReceita aberto={compAberta} rotulo={tec ? `Faturamento de ${nomeTec.split(' ')[0]}` : 'Faturado (O.S. concluídas)'} valor={formatBRL(d.faturado!)} onPress={compTotal ? () => setCompAberta((x) => !x) : () => detalhe('valor_total', tec)} id="kpi-faturado" />
            {compAberta && compTotal ? <ComposicaoFaturado testID="composicao-faturado" linha={compTotal} comKm={rec.km} onVer={() => detalhe('valor_total', tec)} /> : null}
            {varFat != null ? <Text testID="var-faturamento" style={{ color: varFat >= 0 ? (t.claro ? '#15803D' : '#86EFAC') : '#DC2626', fontSize: 12, fontWeight: '600' }}>{varFat >= 0 ? '▲' : '▼'} {String(Math.abs(varFat)).replace('.', ',')}% em relação ao período anterior ({formatBRL(totFatAnt)})</Text> : null}
            <View style={{ gap: 10 }}>
              <Kpi cheio i={18} rotulo="Recebido (dinheiro que entrou)" valor={formatBRL(d.recebido!)} cor="#16A34A" onPress={() => detalhe('recebido', tec)} id="kpi-recebido" />
              <CartaoReceber aReceber={formatBRL(d.a_receber!)} vencido={formatBRL(d.vencido!)} onPress={() => router.push('/financeiro')} />
            </View>
          </Bloco>) : null}

        {/* Bloco 2 — Resumo operacional */}
        <Bloco titulo="Resumo operacional" testID="bloco-operacional">
          <Grade min={minKpi} gap={10}>
            {perfil.agenda ? <Kpi i={10} rotulo="Agendadas hoje" cor="#7C3AED" valor={String(d.agendadas_hoje)} onPress={() => router.push('/agenda')} /> : null}
            {!oficina ? <Kpi i={11} rotulo="O.S. abertas" cor="#2563EB" valor={String(d.os_abertas)} onPress={() => router.push(`/os?grupo=abertas${tec ? `&tec=${tec}` : ''}` as any)} id="kpi-abertas" /> : null}
            {!oficina ? <Kpi i={12} rotulo="O.S. atrasadas" valor={String(d.os_atrasadas)} alerta={d.os_atrasadas > 0} onPress={() => router.push(`/os?grupo=atrasadas${tec ? `&tec=${tec}` : ''}` as any)} /> : null}
          </Grade>
          <Recolhivel titulo="Mais indicadores" aberto={L.desktop} testID="mais-indicadores">
            <Grade min={minKpi} gap={10}>
              <Kpi i={16} rotulo={oficina ? 'Entregues no período' : 'Concluídas no período'} valor={String(d.os_concluidas)} cor="#15803D" onPress={() => detalhe('finalizadas', tec)} />
              {rec.horas ? <Kpi i={17} rotulo="Horas trabalhadas" valor={fmtH(total('horas'))} onPress={() => detalhe('horas', tec)} id="kpi-horas" /> : null}
              {todas && !tec ? <Kpi i={17} rotulo="Orçamentos pendentes" valor={String(d.orcamentos_pendentes)} onPress={() => router.push('/orcamentos')} /> : null}
              {fin ? <Kpi i={19} rotulo="Ticket médio" valor={formatBRL(d.ticket_medio!)} /> : null}
              {fin && !tec ? <Kpi i={20} rotulo="Lucro estimado (caixa)" valor={formatBRL(d.lucro_estimado!)} /> : null}
            </Grade>
          </Recolhivel>
          {ia.data ? <Cartao testID="painel-assistencia">
            <Texto style={{ fontWeight: '800' }}>Assistência técnica</Texto>
            <Grade min={minKpi} gap={10}>
              <Kpi i={21} rotulo="Equipamentos recebidos" valor={String(ia.data.recebidos)} onPress={() => router.push('/os')} id="ia-recebidos" />
              <Kpi i={22} rotulo="Aguardando aprovação" valor={String(ia.data.aguardando_aprovacao)} cor="#0284C7" onPress={() => router.push('/os?grupo=aprovacao')} />
              <Kpi i={23} rotulo="Aguardando peças" valor={String(ia.data.aguardando_pecas)} cor="#EA580C" onPress={() => router.push('/os?grupo=pecas')} />
              <Kpi i={24} rotulo="Em reparo" valor={String(ia.data.em_reparo)} cor="#16A34A" onPress={() => router.push('/os?grupo=andamento')} />
              <Kpi i={25} rotulo="Prontos para retirada" valor={String(ia.data.prontos)} cor="#15803D" onPress={() => router.push('/os')} id="ia-prontos" />
              <Kpi i={26} rotulo="Entregues no período" valor={String(ia.data.entregues)} />
              <Kpi i={27} rotulo="Prazos vencidos" valor={String(ia.data.atrasados)} alerta={ia.data.atrasados > 0} />
            </Grade>
          </Cartao> : null}
        </Bloco>

        {/* Bloco 3 — Evolução do negócio */}
        <Bloco titulo="Evolução do negócio" testID="bloco-evolucao">
          <Grade min={larg} gap={12}>
            {fin ? <CartaoG testID="graf-evolucao-fin" titulo="Evolução financeira" sub={`Faturamento por ${NOME_GRAN[gran]} · média ${formatBRL(totFat / passados)} por ${NOME_GRAN[gran]}`}>
              {erroSerie ?? (totFat === 0 && total('finalizadas') === 0 ? <Vazio /> : <ColunasEvolucao buckets={buckets} series={serieFat} fmt={formatBRL} media={totFat / passados} onAbrir={(i) => detalhe('valor_total', tec, buckets[i])} />)}
            </CartaoG> : null}
            <CartaoG testID="graf-situacao" titulo="Situação das O.S." sub="Em aberto agora, mais concluídas e canceladas no período">
              {sit.isLoading ? <Carregando /> : sit.error ? <Erro mensagem="Não foi possível carregar a situação das O.S." onTentar={() => sit.refetch()} /> : !totalOs ? <Vazio /> : <Rosca centroTitulo={String(totalOs)} centroSub="O.S." fmt={fmtN}
                fatias={(sit.data ?? []).filter((x) => x.n > 0).sort((a, b) => b.n - a.n).map((x) => ({ id: x.status, rotulo: (ROTULO_STATUS as any)[x.status] ?? x.status, valor: x.n, cor: COR_STATUS[x.status] ?? '#64748B' }))}
                onAbrir={(s) => (s === 'concluida' ? detalhe('finalizadas', tec) : router.push(`/os?st=${s}${tec ? `&tec=${tec}` : ''}` as any))} />}
            </CartaoG>
            <CartaoG testID="graf-atendimentos" titulo={perfil.rotulos.atendimentosTitulo} sub={oficina ? 'Equipamentos recebidos × entregues por período' : 'O.S. abertas × finalizadas'}>
              {erroSerie ?? (total('abertas') === 0 && total('finalizadas') === 0 ? <Vazio /> : <ColunasEvolucao buckets={buckets} series={serieAt} fmt={fmtN} onAbrir={(i, s) => detalhe(s, tec, buckets[i])} />)}
            </CartaoG>
          </Grade>
        </Bloco>

        {/* Análise do negócio — só o que faz sentido para a atividade (mesma origem e filtros dos gráficos) */}
        {(() => {
          const A = ana.data; const AN = perfil.analise; if (!AN.tempos && !AN.orcamentos && !AN.servicos && !AN.equipamentos && !AN.porTipo) return null;
          const dias = (n: number | null) => (n == null ? '—' : `${dec(n)} dias`); const o = A?.orcamentos; const decididos = o ? o.aprovados + o.recusados : 0;
          const top = (l: { nome: string; n: number }[], cor: string) => l.map((x, i) => ({ id: `${i}-${x.nome}`, rotulo: x.nome.charAt(0).toUpperCase() + x.nome.slice(1), valor: x.n, cor }));
          const vazioTudo = !!A && !A.recebidos && !A.entregues && !(o && o.total);
          return (
            <Bloco titulo="Análise do negócio" testID="bloco-analise">
              {ana.isLoading ? <Carregando /> : ana.error || !A ? <Erro mensagem="Não foi possível carregar as análises do período." onTentar={() => ana.refetch()} /> : vazioTudo ? <Vazio /> : <>
                <Grade min={minKpi} gap={10}>
                  {AN.tempos ? <Kpi i={30} rotulo="Tempo médio: recebimento até finalização" valor={dias(A.dias_recebimento_finalizacao)} id="ana-dias-fin" /> : null}
                  {AN.tempos ? <Kpi i={31} rotulo="Tempo médio: pronto até retirada" valor={dias(A.dias_pronto_retirada)} id="ana-dias-ret" /> : null}
                  {AN.orcamentos && o && decididos > 0 ? <Kpi i={32} rotulo="Taxa de aprovação de orçamentos" valor={`${Math.round((100 * o.aprovados) / decididos)}%`} id="ana-taxa" /> : null}
                  {AN.orcamentos && fin && o && o.total > 0 ? <Kpi i={33} rotulo="Orçamentos aprovados (valor)" valor={formatBRL(o.valor_aprovado ?? 0)} onPress={() => router.push('/orcamentos')} /> : null}
                  {AN.orcamentos && fin && o && o.total > 0 ? <Kpi i={34} rotulo="Orçamentos pendentes (valor)" valor={formatBRL(o.valor_pendente ?? 0)} onPress={() => router.push('/orcamentos')} /> : null}
                </Grade>
                <Grade min={larg} gap={12}>
                  {AN.orcamentos && o && o.total > 0 ? <CartaoG testID="graf-orcamentos" titulo={oficina ? 'Orçamentos aprovados × não aprovados' : 'Conversão de orçamentos'} sub="Orçamentos enviados no período">
                    <Rosca centroTitulo={String(o.total)} centroSub="orçamentos" fmt={fmtN} fatias={[{ id: 'aprovado', rotulo: 'Aprovados', valor: o.aprovados, cor: corBase }, { id: 'pendente', rotulo: 'Aguardando', valor: o.pendentes, cor: '#0284C7' }, { id: 'recusado', rotulo: 'Recusados', valor: o.recusados, cor: '#DC2626' }].filter((x) => x.valor > 0)} onAbrir={() => router.push('/orcamentos')} />
                  </CartaoG> : null}
                  {AN.orcamentos && gran === 'mes' && (A.orcamentos_por_mes ?? []).length ? <CartaoG testID="graf-orc-mensal" titulo="Orçamentos aprovados por mês" sub={periodoTxt}>
                    <ColunasEvolucao buckets={buckets} series={[{ id: 'orc', rotulo: 'Orçamentos aprovados', cor: corBase, valores: buckets.map((b) => (A.orcamentos_por_mes ?? []).find((x) => x.mes === b.key)?.n ?? 0) }]} fmt={fmtN} />
                  </CartaoG> : null}
                  {AN.porTipo && fin && A.por_tipo?.length ? <CartaoG testID="graf-por-tipo" titulo="Faturamento por tipo de serviço" sub="O.S. finalizadas no período">
                    <BarrasH linhas={A.por_tipo.filter((x) => x.valor > 0).map((x, i) => ({ id: `${i}-${x.nome}`, rotulo: x.nome, valor: x.valor, cor: ['#166534', '#2563EB', '#EA580C', '#7C3AED', '#0D9488', '#DB2777'][i % 6]! }))} fmt={formatBRL} />
                  </CartaoG> : null}
                  {AN.servicos && A.servicos_top.length ? <CartaoG testID="graf-servicos-top" titulo="Serviços mais realizados" sub="Por número de lançamentos nas O.S. do período">
                    <BarrasH linhas={top(A.servicos_top, corBase)} fmt={fmtN} />
                  </CartaoG> : null}
                  {AN.equipamentos && A.equipamentos_top.length ? <CartaoG testID="graf-equip-top" titulo={oficina ? 'Equipamentos mais atendidos' : 'Atendimentos por equipamento'} sub="Marca e modelo nas O.S. do período">
                    <BarrasH linhas={top(A.equipamentos_top, corAzul)} fmt={fmtN} />
                  </CartaoG> : null}
                </Grade>
              </>}
            </Bloco>);
        })()}

        {/* Bloco 4 — Desempenho da equipe (só com Todos os técnicos) */}
        {equipeUI && !tec ? (
          <Bloco titulo="Desempenho da equipe" testID="bloco-equipe">
            {des.isLoading ? <Carregando /> : serie.isLoading ? <Carregando /> : erroSerie ?? <Grade min={larg} gap={12}>
              {fin ? <CartaoG testID="graf-fat-tecnico" titulo="Faturamento por técnico" sub={`Total da equipe: ${formatBRL(total('faturado'))}`}>
                <View style={{ flexDirection: 'row', gap: 8 }}><Chip testID="fat-barras" rotulo="Barras" ativo={f.fatur === 'barras'} onPress={() => set({ fatur: 'barras' })} /><Chip testID="fat-rosca" rotulo="Participação" ativo={f.fatur === 'rosca'} onPress={() => set({ fatur: 'rosca' })} /></View>
                {total('faturado') === 0 ? <Vazio /> : f.fatur === 'barras'
                  ? <BarrasH linhas={linhasMetrica('faturado')} fmt={formatBRL} onAbrir={(id) => detalhe('valor_total', id)} />
                  : <Rosca centroTitulo={formatBRL(total('faturado'))} centroSub="faturamento" fmt={formatBRL} fatias={linhasMetrica('faturado')} onAbrir={(id) => detalhe('valor_total', id)} />}
              </CartaoG> : null}
              <CartaoG testID="graf-fin-tecnico" titulo="O.S. finalizadas por técnico" sub={`Total da equipe: ${total('finalizadas')}`}>
                {total('finalizadas') === 0 ? <Vazio /> : <BarrasH linhas={linhasMetrica('finalizadas')} fmt={fmtN} onAbrir={(id) => detalhe('finalizadas', id)} />}
              </CartaoG>
              {rec.horas ? <CartaoG testID="graf-horas-tecnico" titulo="Horas trabalhadas por técnico" sub={`Total da equipe: ${fmtH(total('horas'))}`}>
                {total('horas') === 0 ? <Vazio /> : <BarrasH linhas={linhasMetrica('horas')} fmt={fmtH} onAbrir={(id) => detalhe('horas', id)} />}
              </CartaoG> : null}
              {!rec.horas ? <CartaoG testID="graf-andamento-tecnico" titulo={oficina ? 'Equipamentos em atendimento por técnico' : 'Atendimentos em andamento por técnico'} sub="Situação atual de cada técnico">
                {(() => { const l = base.map((x) => ({ id: x.user_id, rotulo: nomes.get(x.user_id) ?? x.nome, valor: x.em_andamento, cor: cores.get(x.user_id) ?? '#475569' })).sort((a, b) => b.valor - a.valor);
                  return l.every((x) => x.valor === 0) ? <Vazio /> : <BarrasH linhas={l} fmt={fmtN} onAbrir={(id) => router.push(`/os?grupo=andamento&tec=${id}` as any)} />; })()}
              </CartaoG> : null}
              <CartaoG testID="graf-equipe-evolucao" titulo="Evolução da equipe" sub="Uma linha por técnico; toque na legenda para ocultar ou mostrar">
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{METR.filter((x) => x[2]).map(([m, n]) => <Chip key={m} testID={`evo-${m}`} rotulo={n} ativo={evo === m} onPress={() => set({ evo: m })} />)}</ScrollView>
                {total(evo) === 0 ? <Vazio /> : <LinhasEvolucao buckets={buckets} series={serieEquipe(evo)} ocultos={ocultos} onAlternar={(id) => setOcultos((o) => { const n = new Set(o); if (n.has(id)) n.delete(id); else n.add(id); return n; })} fmt={fmtM(evo)}
                  onAbrir={(i, id) => detalhe(evo === 'faturado' ? 'valor_total' : evo, id, buckets[i])} />}
              </CartaoG>
            </Grade>}
          </Bloco>) : null}

        {/* Bloco 5 — Detalhamento individual */}
        {equipeUI ? (
          <Bloco titulo="Detalhamento por técnico" testID="bloco-detalhe">
            {des.isLoading ? <Carregando /> : des.error ? <Erro mensagem="Não foi possível carregar o desempenho dos técnicos." onTentar={() => des.refetch()} /> : dadosTec.length ? <>
              <PainelTecnicos dados={dadosTec} op={{ financeiro: fin, horas: rec.horas, km: rec.km, oficina }} ini={ini} fim={fim} />
              {!tec && dadosTec.length > 1 ? <Recolhivel titulo="Comparativo completo" testID="comparativo-completo"><TabelaTecnicos dados={dadosTec} op={{ financeiro: fin, horas: rec.horas, km: rec.km, oficina }} /></Recolhivel> : null}
            </> : <Vazio />}
          </Bloco>) : null}

        {/* Análises complementares: despesas e categorias (não repetem os gráficos acima) */}
        {fin && (!tec && d.por_mes || d.por_categoria?.length) ? <Recolhivel titulo="Gráficos e análises" aberto={L.desktop} testID="graficos-dashboard">
          <Grade min={L.desktop ? 440 : 300} gap={12}>
            {!tec && d.por_mes ? <Cartao><Texto style={{ fontWeight: '800' }}>Receitas × despesas (6 meses)</Texto><Texto muted>Verde: recebido · Cinza: despesas pagas</Texto>
              <Barras dados={d.por_mes.map((m) => ({ rotulo: `${m.mes.slice(5)}/${m.mes.slice(2, 4)} — ${formatBRL(m.recebido)} / ${formatBRL(m.despesas)}`, a: m.recebido, b: m.despesas }))} /></Cartao> : null}
            {d.por_categoria?.length ? <Cartao><Texto style={{ fontWeight: '800' }}>Faturamento por categoria</Texto>
              <BarrasH linhas={d.por_categoria.map((c, i) => ({ id: c.categoria, rotulo: c.categoria, valor: c.total, cor: ['#166534', '#2563EB', '#EA580C', '#7C3AED', '#0D9488', '#DB2777'][i % 6]! }))} fmt={formatBRL} /></Cartao> : null}
          </Grade>
        </Recolhivel> : null}
      </>}
    </View>);
}
