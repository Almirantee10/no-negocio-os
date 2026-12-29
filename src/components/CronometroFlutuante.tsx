import React, { useEffect, useMemo, useRef, useState } from 'react';
const trava = { v: false };   // trava clique duplo nos botões do cronômetro (uma ação por vez)
import { PanResponder, Platform, Pressable, View, useWindowDimensions } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useRouter, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { useOsMutations } from '../lib/queries/os';
import { formatDuracao, horasEfetivasSeg, tempoTrabalhadoSeg, valorMaoObra } from '../lib/fluxo';
import { formatBRL } from '../lib/money';
import { useAssinando } from '../lib/assinando';
import { MENU } from '../lib/menuCores';
import { RelogioCircular } from './RelogioCircular';
import { Texto } from './ui';

// Cronômetro global: aparece em qualquer página enquanto há um apontamento ativo ou pausado do técnico. O tempo vem dos horários gravados no banco,
// nunca de uma contagem do navegador; minimizar, trocar de página, recarregar ou entrar por outro aparelho recupera o mesmo tempo.
export const CHAVE_TIMER = ['timer-ativo'];
// Permite que outras telas (ex.: Play de mão de obra) peçam a expansão do relógio global, sem criar outro cronômetro.
const ouvintes = new Set<() => void>();
export const expandirRelogioFlutuante = () => { gravarLS(CHAVE_MIN, '0'); ouvintes.forEach((f) => f()); };
const CHAVE_POS = 'cron_flutuante_pos'; const CHAVE_MIN = 'cron_flutuante_min';
const lerLS = (k: string) => { try { return Platform.OS === 'web' ? (globalThis as any).localStorage?.getItem(k) ?? null : null; } catch { return null; } };
const gravarLS = (k: string, v: string) => { try { if (Platform.OS === 'web') (globalThis as any).localStorage?.setItem(k, v); } catch { /* sem armazenamento */ } };

type Ativo = { fonte?: 'os' | 'tec'; id: string; numero: number; iniciado_em: string; encerrado_em: null; pausado_em: string | null; pausa_total_seg: number; horas_anteriores_seg: number | null; modo_horas: any; horas_manual_seg: number | null; valor_hora: number | null; clientes: { nome: string } | null };

export function useTimerAtivo() {
  const { session, empresa } = useSessao();
  return useQuery({ queryKey: [...CHAVE_TIMER, session?.user.id], enabled: !!session && !!empresa, refetchInterval: 20_000, refetchOnWindowFocus: true, refetchOnReconnect: true, staleTime: 0,
    queryFn: async () => {
      const { data, error } = await supabase.from('ordens_servico').select('id,numero,iniciado_em,encerrado_em,pausado_em,pausa_total_seg,horas_anteriores_seg,modo_horas,horas_manual_seg,valor_hora,tipo_negocio,modalidade,clientes(nome)')
        .eq('tecnico_id', session!.user.id).not('iniciado_em', 'is', null).is('encerrado_em', null).eq('modo_horas', 'automatico').not('status', 'in', '(concluida,cancelada)').order('iniciado_em', { ascending: false }).limit(1);
      if (error) throw error;
      const o = (data ?? [])[0] as any;
      if (o && o.tipo_negocio !== 'interna' && o.modalidade === 'hora_corrida') return { ...o, fonte: 'os' } as Ativo;
      // técnico adicional: cronômetro próprio em outra O.S.
      const r = await supabase.from('os_tempos_tecnico').select('os_id,iniciado_em,pausado_em,pausa_total_seg,valor_hora,ordens_servico(numero,valor_hora,clientes(nome))').eq('tecnico_id', session!.user.id).is('encerrado_em', null).order('iniciado_em', { ascending: false }).limit(1);
      if (r.error) throw r.error; const t = (r.data ?? [])[0] as any; if (!t) return null;
      return { fonte: 'tec', id: t.os_id, numero: t.ordens_servico?.numero, iniciado_em: t.iniciado_em, encerrado_em: null, pausado_em: t.pausado_em, pausa_total_seg: t.pausa_total_seg, horas_anteriores_seg: 0, modo_horas: 'automatico', horas_manual_seg: null, valor_hora: t.valor_hora ?? t.ordens_servico?.valor_hora ?? null, clientes: t.ordens_servico?.clientes ?? null } as Ativo;
    } });
}

// Cartão fixo da tela Início: mesmo apontamento do flutuante, sempre visível e expandido.
export function CartaoCronometro() {
  const { empresa } = useSessao(); const q = useTimerAtivo(); const qc = useQueryClient(); const router = useRouter(); const m = useOsMutations();
  const o = q.data; const pausado = !!o?.pausado_em; const [agora, setAgora] = useState(Date.now()); const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { if (!o || pausado) return; const h = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(h); }, [o?.id, pausado]);
  useEffect(() => { setAgora(Date.now()); }, [o?.pausado_em, o?.id]);
  if (!o) return null;
  const total = horasEfetivasSeg(o as any, agora) ?? tempoTrabalhadoSeg(o as any, agora); const vh = o.valor_hora ?? (empresa as any)?.valor_hora_padrao ?? null;
  const agir = async (f: () => Promise<any>) => { if (trava.v) return; trava.v = true; setErro(null); try { await f(); await qc.invalidateQueries({ queryKey: CHAVE_TIMER }); await qc.invalidateQueries({ queryKey: ['os'] }); } catch (e: any) { setErro(e.message ?? 'Não foi possível concluir.'); } finally { trava.v = false; } };
  const Btn = ({ t, onPress, id, forte }: { t: string; onPress: () => void; id: string; forte?: boolean }) => <Pressable testID={id} accessibilityRole="button" onPress={onPress} style={{ flex: 1, minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: forte ? MENU.verde : MENU.sel }}><Texto style={{ color: forte ? MENU.sobreVerde : MENU.texto, fontWeight: '800' }}>{t}</Texto></Pressable>;
  return (
    <View testID="cartao-cronometro" style={{ backgroundColor: MENU.fundo, borderRadius: 16, padding: 16, gap: 12, alignItems: 'center' }}>
      <View style={{ width: '100%' }}><Texto style={{ color: MENU.texto, fontWeight: '800' }}>Atendimento em andamento · O.S. {o.numero}</Texto><Texto style={{ color: MENU.suave, fontSize: 13 }}>{o.clientes?.nome ?? ''}</Texto></View>
      <RelogioCircular seg={total} estado={pausado ? 'pausado' : 'andamento'} tamanho={170} escuro />
      {vh ? <Texto style={{ color: MENU.texto, fontWeight: '700' }}>Valor acumulado: {formatBRL(valorMaoObra(total, Number(vh)))}</Texto> : null}
      <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
        {pausado ? <Btn id="card-retomar" t="Retomar" forte onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecRetomar : m.retomar).mutateAsync(o.id))} /> : <Btn id="card-pausar" t="Pausar" onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecPausar.mutateAsync(o.id) : m.pausar.mutateAsync({ id: o.id })))} />}
        <Btn id="card-encerrar" t="Encerrar" onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecEncerrar : m.encerrar).mutateAsync(o.id))} />
      </View>
      <View style={{ flexDirection: 'row', width: '100%' }}><Btn id="card-abrir" t="Abrir O.S." forte onPress={() => router.push(`/os/${o.id}` as any)} /></View>
      {erro ? <Texto style={{ color: '#F87171', fontSize: 12 }}>{erro}</Texto> : null}
    </View>
  );
}

export function CronometroFlutuante() {
  const { empresa, session } = useSessao(); const q = useTimerAtivo(); const qc = useQueryClient(); const router = useRouter(); const path = usePathname();
  const ins = useSafeAreaInsets(); const { width: W, height: H } = useWindowDimensions(); const m = useOsMutations();
  const coletando = useAssinando();
  const [min, setMin] = useState<boolean>(() => lerLS(CHAVE_MIN) !== '0');
  useEffect(() => { const f = () => setMin(false); ouvintes.add(f); return () => { ouvintes.delete(f); }; }, []); const [agora, setAgora] = useState(Date.now()); const [erro, setErro] = useState<string | null>(null);
  const o = q.data; const pausado = !!o?.pausado_em; const desktop = Platform.OS === 'web' && W >= 900;
  useEffect(() => { if (!o || pausado) return; const h = setInterval(() => setAgora(Date.now()), 1000); return () => clearInterval(h); }, [o?.id, pausado]);
  useEffect(() => { setAgora(Date.now()); }, [o?.pausado_em, o?.id]);
  const LARG = min ? 120 : 290; const ALT = min ? 120 : 500;
  const base = useMemo(() => ({ x: W - LARG - 16, y: H - ALT - (desktop ? 20 : 84 + ins.bottom) }), [W, H, LARG, ALT, desktop, ins.bottom]);
  const [pos, setPos] = useState<{ x: number; y: number } | null>(() => { try { const v = JSON.parse(lerLS(CHAVE_POS) ?? 'null'); return v && typeof v.x === 'number' ? v : null; } catch { return null; } });
  const atual = pos ?? base; const x = Math.min(Math.max(8, atual.x), Math.max(8, W - LARG - 8)); const y = Math.min(Math.max(ins.top + 8, atual.y), Math.max(8, H - ALT - 8));
  const ref = useRef({ x, y }); ref.current = { x, y }; const ini = useRef({ x: 0, y: 0 }); const moveu = useRef(false);
  const pan = useMemo(() => PanResponder.create({
    onStartShouldSetPanResponder: () => false, onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) + Math.abs(g.dy) > 6,
    onPanResponderGrant: () => { ini.current = { ...ref.current }; moveu.current = true; },
    onPanResponderMove: (_e, g) => setPos({ x: ini.current.x + g.dx, y: ini.current.y + g.dy }),
    onPanResponderRelease: (_e, g) => { const p = { x: ini.current.x + g.dx, y: ini.current.y + g.dy }; setPos(p); gravarLS(CHAVE_POS, JSON.stringify(p)); setTimeout(() => { moveu.current = false; }, 50); },
  }), []);
  if (!session || !empresa || !o) return null;
  const naPropriaOs = path === `/os/${o.id}`; // na própria O.S. o cronômetro já aparece no atendimento
  const noInicio = path === '/' || path === '/index';
  if (coletando || path.startsWith('/admin') || path.startsWith('/p/') || path.startsWith('/a/')) return null;
  const seg = tempoTrabalhadoSeg(o as any, agora); const total = horasEfetivasSeg(o as any, agora) ?? seg; const vh = o.valor_hora ?? (empresa as any).valor_hora_padrao ?? null;
  const acumulado = vh ? valorMaoObra(total, Number(vh)) : null;
  const alterna = (v: boolean) => { setMin(v); gravarLS(CHAVE_MIN, v ? '1' : '0'); };
  const apos = () => qc.invalidateQueries({ queryKey: CHAVE_TIMER }).then(() => qc.invalidateQueries({ queryKey: ['os'] }));
  const agir = async (f: () => Promise<any>) => { if (trava.v) return; trava.v = true; setErro(null); try { await f(); await apos(); } catch (e: any) { setErro(e.message ?? 'Não foi possível concluir.'); } finally { trava.v = false; } };
  const caixa: any = { position: Platform.OS === 'web' ? 'fixed' : 'absolute', left: x, top: y, width: LARG, zIndex: 40, backgroundColor: MENU.fundo, borderRadius: min ? 60 : 22, borderWidth: 1, borderColor: MENU.linha, shadowColor: '#000', shadowOpacity: 0.25, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 8 };
  const Btn = ({ t, onPress, id, forte, ic, perigo }: { t: string; onPress: () => void; id: string; forte?: boolean; ic?: any; perigo?: boolean }) => <Pressable testID={id} accessibilityRole="button" onPress={onPress} style={{ flex: 1, minHeight: 46, borderRadius: 23, flexDirection: 'row', gap: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: forte ? MENU.verde : 'transparent', borderWidth: forte ? 0 : 1.5, borderColor: perigo ? '#EF4444' : MENU.linha }}>{ic ? <Ionicons name={ic} size={18} color={forte ? MENU.sobreVerde : perigo ? '#EF4444' : MENU.texto} /> : null}<Texto style={{ color: forte ? MENU.sobreVerde : perigo ? '#EF4444' : MENU.texto, fontWeight: '800', fontSize: 15 }}>{t}</Texto></Pressable>;
  return (
    <>
    {!min ? <Pressable testID="cron-fundo" accessibilityLabel="Minimizar cronômetro" onPress={() => alterna(true)} style={{ position: Platform.OS === 'web' ? 'fixed' : 'absolute', left: 0, top: 0, right: 0, bottom: 0, zIndex: 39 } as any} /> : null}
    <View testID="cronometro-flutuante" pointerEvents="box-none" style={caixa} {...pan.panHandlers}>
      {min ? (
        <Pressable testID="cron-expandir" accessibilityRole="button" accessibilityLabel="Expandir cronômetro" onPress={() => { if (!moveu.current) alterna(false); }} style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center' }}>
          <View testID="cron-tempo"><RelogioCircular semId seg={total} estado={pausado ? 'pausado' : 'andamento'} tamanho={116} escuro topo={`O.S. #${o.numero}`} rotuloEstado={pausado ? 'PAUSADO' : 'EM ATIVIDADE'} espessura={5} /></View>
        </Pressable>
      ) : (
        <View style={{ padding: 14, gap: 10, alignItems: 'center' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
            <View style={{ flex: 1 }}><Texto style={{ color: MENU.texto, fontWeight: '800' }}>O.S. {o.numero}</Texto><Texto style={{ color: MENU.suave, fontSize: 12 }}>{o.clientes?.nome ?? ''}</Texto></View>
            <Pressable testID="cron-minimizar" accessibilityRole="button" accessibilityLabel="Minimizar cronômetro" onPress={() => alterna(true)} style={{ minWidth: 40, minHeight: 40, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="remove" size={22} color={MENU.texto} /></Pressable>
          </View>
          <RelogioCircular semId seg={total} estado={pausado ? 'pausado' : 'andamento'} tamanho={170} escuro topo="TEMPO TRABALHADO" rotuloEstado={pausado ? 'PAUSADO' : 'EM ATIVIDADE'} espessura={5} />
          <Texto style={{ color: MENU.suave, fontSize: 12 }} testID="cron-status">Técnico: {(session.user.user_metadata as any)?.nome ?? 'Você'} · {pausado ? 'Apontamento pausado' : 'Em atividade'}</Texto>
          {vh ? <Texto style={{ color: MENU.suave, fontSize: 12 }}>Valor da hora técnica: {formatBRL(Number(vh))}</Texto> : null}
          {acumulado != null ? <View style={{ alignItems: 'center' }}><Texto style={{ color: MENU.suave }}>Valor acumulado</Texto><Texto style={{ color: MENU.verde, fontWeight: '800', fontSize: 30 }} testID="cron-valor">{formatBRL(acumulado)}</Texto></View> : null}
          <View style={{ flexDirection: 'row', gap: 8, width: '100%' }}>
            {pausado ? <Btn id="cron-retomar" t="Retomar" ic="play" forte onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecRetomar : m.retomar).mutateAsync(o.id))} /> : <Btn id="cron-pausar" t="Pausar" ic="pause-circle-outline" onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecPausar.mutateAsync(o.id) : m.pausar.mutateAsync({ id: o.id })))} />}
            <Btn id="cron-encerrar" t="Encerrar" perigo ic="stop-outline" onPress={() => void agir(() => (o.fonte === 'tec' ? m.tecEncerrar : m.encerrar).mutateAsync(o.id))} />
          </View>
          {naPropriaOs ? null : <Btn id="cron-voltar" t="Abrir O.S." forte onPress={() => router.push(`/os/${o.id}` as any)} />}
          {erro ? <Texto style={{ color: '#F87171', fontSize: 12 }}>{erro}</Texto> : null}
        </View>
      )}
    </View>
    </>
  );
}
