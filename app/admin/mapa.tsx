import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { useTheme } from '../../src/lib/useTheme';
import { pode, rpcAdmin, useAdminLinhas, useAdminPerm, useAdminRpc } from '../../src/lib/queries/admin';
import { consultaGeo, contarPor, legenda, montarPontos, type Cor, type Geo } from '../../src/lib/adminMapa';
import { formatBRL } from '../../src/lib/money';
import { MapaLeaflet } from '../../src/components/admin/MapaLeaflet';
import { BarrasContagem, BotaoMini, Estado, GradeAuto, Kpi, Pagina, Painel } from '../../src/components/admin/ui';

const POR: { id: Cor; rotulo: string }[] = [{ id: 'segmento', rotulo: 'Segmento' }, { id: 'plano', rotulo: 'Plano' }, { id: 'status', rotulo: 'Assinatura' }, { id: 'nivel', rotulo: 'Utilização' }, { id: 'uf', rotulo: 'Estado' }];

// Converte cidade/UF em coordenadas (localização aproximada do município) uma única vez por empresa; o resultado fica salvo no banco.
function useGeocodificador(habilitado: boolean) {
  const qc = useQueryClient(); const [prog, setProg] = useState<{ feitos: number; total: number } | null>(null); const rodou = useRef(false);
  useEffect(() => {
    if (!habilitado || rodou.current) return; rodou.current = true;
    (async () => {
      const pend = await rpcAdmin<any[]>('admin_geo_pendentes').catch(() => []); if (!pend.length) return;
      setProg({ feitos: 0, total: pend.length });
      for (let i = 0; i < pend.length; i++) {
        const e = pend[i]; const q = consultaGeo(e.cidade, e.uf);
        if (q) {
          for (const [consulta, precisao] of [[q, e.cidade ? 'cidade' : 'estado'], [consultaGeo('', e.uf), 'estado']] as const) {
            if (!consulta) continue;
            try {
              const r = await fetch(`https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=br&q=${encodeURIComponent(consulta)}`, { headers: { 'Accept-Language': 'pt-BR' } });
              const j = await r.json(); await new Promise((ok) => setTimeout(ok, 1200));
              if (j?.[0]) { await rpcAdmin('admin_geo_salvar', { p_empresa: e.id, p_lat: Number(j[0].lat), p_lng: Number(j[0].lon), p_precisao: precisao }); break; }
            } catch { await new Promise((ok) => setTimeout(ok, 1200)); }
          }
        }
        setProg({ feitos: i + 1, total: pend.length });
      }
      qc.invalidateQueries({ queryKey: ['admin-mapa'] }); setProg(null);
    })();
  }, [habilitado, qc]);
  return prog;
}

export default function MapaClientes() {
  const t = useTheme(); const perm = useAdminPerm(); const fin = pode(perm.data, 'financeiro.ver'); const linhas = useAdminLinhas();
  const geo = useAdminRpc<Geo[]>('mapa', 'admin_mapa_clientes', {}, pode(perm.data, 'empresas.ver'));
  const prog = useGeocodificador(pode(perm.data, 'empresas.ver') && !!linhas.data);
  const [por, setPor] = useState<Cor>('segmento'); const [calor, setCalor] = useState(false); const [uf, setUf] = useState<string | null>(null); const [plano, setPlano] = useState<string | null>(null); const [status, setStatus] = useState<string | null>(null);
  const todos = useMemo(() => montarPontos(linhas.data ?? [], geo.data ?? []), [linhas.data, geo.data]);
  const pontos = useMemo(() => todos.filter((p) => (!uf || p.uf === uf) && (!plano || p.plano === plano) && (!status || p.status === status)), [todos, uf, plano, status]);
  const leg = useMemo(() => legenda(pontos, por), [pontos, por]); const cores = useMemo(() => Object.fromEntries(leg.map((l) => [l.rotulo, l.cor])), [leg]);
  const semLocal = (linhas.data?.length ?? 0) - todos.length;
  const opc = (xs: string[], atual: string | null, set: (v: string | null) => void) => <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}><BotaoMini titulo="Todos" ativo={!atual} onPress={() => set(null)} />{[...new Set(xs)].filter(Boolean).sort().map((x) => <BotaoMini key={x} titulo={x.replace(/_/g, ' ')} ativo={atual === x} onPress={() => set(atual === x ? null : x)} />)}</View>;
  const cidades = contarPor(pontos, (p) => (p.cidade !== '—' ? `${p.cidade}/${p.uf}` : null));
  const abrir = React.useCallback((id: string) => router.push(`/admin/empresa/${id}` as any), []);
  return (
    <Pagina titulo="Mapa de clientes" sub="Distribuição geográfica das empresas assinantes (localização aproximada do município)">
      <Estado carregando={linhas.isLoading || geo.isLoading} erro={linhas.error || geo.error} onTentar={() => { linhas.refetch(); geo.refetch(); }}>
        {prog ? <Text style={{ color: t.muted }}>Localizando empresas no mapa… {prog.feitos} de {prog.total}</Text> : null}
        <GradeAuto min={160}>
          <Kpi rotulo="Empresas no mapa" valor={String(pontos.length)} sub={semLocal > 0 ? `${semLocal} sem localização` : undefined} />
          <Kpi rotulo="Estados atendidos" valor={String(new Set(pontos.map((p) => p.uf).filter(Boolean)).size)} />
          <Kpi rotulo="Cidades atendidas" valor={String(cidades.length)} />
          <Kpi rotulo="Regiões" valor={String(new Set(pontos.map((p) => p.regiao)).size)} />
        </GradeAuto>
        <Painel titulo="Filtros">
          <Text style={{ color: t.muted, fontWeight: '700' }}>Colorir por</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{POR.map((o) => <BotaoMini key={o.id} titulo={o.rotulo} ativo={por === o.id} onPress={() => setPor(o.id)} testID={`mapa-por-${o.id}`} />)}<BotaoMini titulo={calor ? 'Mapa de calor: ligado' : 'Mapa de calor'} icone="flame-outline" ativo={calor} onPress={() => setCalor(!calor)} testID="mapa-calor" /></View>
          <Text style={{ color: t.muted, fontWeight: '700' }}>Estado</Text>{opc(todos.map((p) => p.uf), uf, setUf)}
          <Text style={{ color: t.muted, fontWeight: '700' }}>Plano</Text>{opc(todos.map((p) => p.plano), plano, setPlano)}
          <Text style={{ color: t.muted, fontWeight: '700' }}>Situação da assinatura</Text>{opc(todos.map((p) => p.status), status, setStatus)}
        </Painel>
        {!todos.length ? <Painel><Text style={{ color: t.muted }}>{prog ? 'Aguarde: as empresas estão sendo localizadas.' : 'Nenhuma empresa com cidade e estado informados para exibir no mapa.'}</Text></Painel> : <>
          <MapaLeaflet pontos={pontos} cores={cores} por={por} calor={calor} onAbrir={abrir} />
          {!calor ? <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>{leg.map((l) => <View key={l.rotulo} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}><View style={{ width: 12, height: 12, borderRadius: 6, backgroundColor: l.cor }} /><Text style={{ color: t.fg }}>{l.rotulo} · {l.n}</Text></View>)}</View> : null}
          <GradeAuto min={340}>
            <Painel titulo="Empresas por região"><BarrasContagem itens={contarPor(pontos, (p) => p.regiao)} /></Painel>
            <Painel titulo="Estados com mais clientes"><BarrasContagem itens={contarPor(pontos, (p) => p.uf).slice(0, 10)} /></Painel>
            <Painel titulo="Cidades com mais clientes"><BarrasContagem itens={cidades.slice(0, 10)} /></Painel>
            <Painel titulo="Ordens de serviço por região"><BarrasContagem itens={contarPor(pontos, (p) => p.regiao, (p) => p.os)} /></Painel>
            <Painel titulo="Distribuição dos segmentos"><BarrasContagem itens={contarPor(pontos, (p) => p.segmento)} /></Painel>
            {fin ? <Painel titulo="Receita mensal por estado"><BarrasContagem itens={contarPor(pontos.filter((p) => p.valor), (p) => p.uf, (p) => p.valor ?? 0).map(([k, v]) => [k, Math.round(v)] as [string, number])} formato={(n) => formatBRL(n)} /></Painel> : null}
          </GradeAuto>
        </>}
      </Estado>
    </Pagina>
  );
}
