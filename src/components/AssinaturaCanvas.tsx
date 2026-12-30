import React, { useEffect, useRef, useState } from 'react';
import { Modal, PanResponder, Platform, SafeAreaView, View, useWindowDimensions } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { svgDoTraco } from '../lib/os';
import { Botao, Texto } from './ui';
import { assinando } from '../lib/assinando';

// Área de desenho com proporção fixa 2:1. Os traços são guardados normalizados (0..1),
// então girar o aparelho ou redimensionar a janela não distorce nem perde a assinatura.
const RAZAO = 2, SVG_W = 800, SVG_H = 400;
type Ponto = [number, number];

function travarPagina(ativo: boolean) {
  if (Platform.OS !== 'web' || typeof document === 'undefined') return;
  const html = document.documentElement, body = document.body;
  if (ativo) {
    (travarPagina as any).antes = { ho: html.style.overflow, hb: html.style.overscrollBehavior, bo: body.style.overflow, bt: body.style.touchAction };
    html.style.overflow = 'hidden'; html.style.overscrollBehavior = 'none'; body.style.overflow = 'hidden'; body.style.touchAction = 'none';
  } else {
    const a = (travarPagina as any).antes; if (!a) return;
    html.style.overflow = a.ho; html.style.overscrollBehavior = a.hb; body.style.overflow = a.bo; body.style.touchAction = a.bt;
  }
}

// Área realmente visível: no Safari do iPhone a altura da janela inclui o que fica atrás da barra do navegador; o visualViewport traz só o visível.
function useAreaVisivel() {
  const d = useWindowDimensions();
  const ler = () => { if (Platform.OS === 'web' && typeof window !== 'undefined' && (window as any).visualViewport) { const v = (window as any).visualViewport; return { w: Math.round(v.width), h: Math.round(v.height), top: Math.round(v.offsetTop), left: Math.round(v.offsetLeft) }; } return { w: d.width, h: d.height, top: 0, left: 0 }; };
  const [a, setA] = useState(ler);
  useEffect(() => {
    setA(ler());
    if (Platform.OS !== 'web' || typeof window === 'undefined' || !(window as any).visualViewport) return;
    const v = (window as any).visualViewport; const f = () => setA(ler());
    v.addEventListener('resize', f); v.addEventListener('scroll', f); window.addEventListener('orientationchange', f);
    return () => { v.removeEventListener('resize', f); v.removeEventListener('scroll', f); window.removeEventListener('orientationchange', f); };
  }, [d.width, d.height]);
  return a;
}

export function AssinaturaCanvas({ titulo, onSalvar, carregando, assinada, semTitulo }: { titulo: string; onSalvar: (svg: string) => void; carregando?: boolean; assinada?: boolean; semTitulo?: boolean }) {
  const [aberto, setAberto] = useState(false);
  useEffect(() => { if (!aberto) return; assinando(true); return () => assinando(false); }, [aberto]);
  const [tracos, setTracos] = useState<Ponto[][]>([]); const [erro, setErro] = useState<string | null>(null);
  const vis = useAreaVisivel(); const { w: width, h: height } = vis; const [livre, setLivre] = useState<{ w: number; h: number } | null>(null);
  const atual = useRef<Ponto[]>([]); const caixa = useRef({ w: 1, h: 1 });
  const el = useRef<any>(null);

  // Maior retângulo 2:1 que cabe na janela, descontando a barra de botões.
  // Mede o espaço que sobra entre o texto e os botões, em vez de estimar.
  const dispW = Math.max(1, (livre?.w ?? width - 24) - 4), dispH = Math.max(1, (livre?.h ?? height - 230) - 4);
  const cw = Math.min(dispW, dispH * RAZAO), ch = cw / RAZAO;
  caixa.current = { w: cw, h: ch };

  useEffect(() => { travarPagina(aberto); return () => travarPagina(false); }, [aberto]);
  useEffect(() => {
    if (!aberto || Platform.OS !== 'web') return;
    const n = el.current as HTMLElement | null; if (!n || !n.addEventListener) return;
    const bloquear = (e: Event) => e.preventDefault();
    n.addEventListener('touchstart', bloquear, { passive: false }); n.addEventListener('touchmove', bloquear, { passive: false });
    document.addEventListener('gesturestart', bloquear as any, { passive: false } as any);
    return () => { n.removeEventListener('touchstart', bloquear); n.removeEventListener('touchmove', bloquear); document.removeEventListener('gesturestart', bloquear as any); };
  }, [aberto, width, height]);

  const norm = (x: number, y: number): Ponto => [Math.min(1, Math.max(0, x / caixa.current.w)), Math.min(1, Math.max(0, y / caixa.current.h))];
  const pan = useRef(PanResponder.create({
    onStartShouldSetPanResponder: () => true, onMoveShouldSetPanResponder: () => true,
    onPanResponderTerminationRequest: () => false, onShouldBlockNativeResponder: () => true,
    onPanResponderGrant: (e) => { atual.current = [norm(e.nativeEvent.locationX, e.nativeEvent.locationY)]; setTracos((p) => [...p, atual.current]); },
    onPanResponderMove: (e) => { atual.current = [...atual.current, norm(e.nativeEvent.locationX, e.nativeEvent.locationY)]; setTracos((p) => [...p.slice(0, -1), atual.current]); },
  })).current;

  const dTela = tracos.filter((x) => x.length > 1).map((x) => 'M' + x.map(([a, b]) => `${a * cw} ${b * ch}`).join(' L')).join(' ');
  const abrir = () => { setTracos([]); setErro(null); setAberto(true); };
  function confirmar() {
    const svg = svgDoTraco(tracos.map((t) => t.map(([a, b]) => [a * SVG_W, b * SVG_H] as Ponto)), SVG_W, SVG_H);
    if (!svg) return setErro('Desenhe a assinatura antes de confirmar.');
    setErro(null); setAberto(false); onSalvar(svg);
  }

  return (
    <View style={{ gap: 8 }}>
      {semTitulo ? null : <Texto style={{ fontWeight: '700' }}>{titulo}{assinada ? ' ✔' : ''}</Texto>}
      <Botao icone={assinada ? 'create-outline' : 'pencil-outline'} titulo={assinada ? 'Refazer assinatura' : 'Abrir área de assinatura'} variante={assinada ? 'secundario' : 'primario'} onPress={abrir} carregando={carregando} />
      <Modal visible={aberto} animationType="slide" presentationStyle="fullScreen" supportedOrientations={['portrait', 'landscape', 'landscape-left', 'landscape-right']} onRequestClose={() => setAberto(false)}>
        <SafeAreaView style={[{ flex: 1, backgroundColor: '#fff', padding: 12, gap: 8 }, Platform.OS === 'web' ? ({ position: 'fixed', top: vis.top, left: vis.left, width: vis.w, height: vis.h, flex: 'none', boxSizing: 'border-box', overflow: 'hidden' } as any) : null]} testID="area-assinatura">
          <Texto style={{ fontWeight: '700', color: '#000', fontSize: 15 }}>{titulo} — assine com o dedo ou caneta. Gire o aparelho para ter mais espaço.</Texto>
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 0 }} onLayout={(e) => { const { width: w, height: h } = e.nativeEvent.layout; setLivre((o) => (o && Math.abs(o.w - w) < 1 && Math.abs(o.h - h) < 1 ? o : { w, h })); }}>
            <View ref={el} testID={`canvas-${titulo}`} {...pan.panHandlers}
              style={[{ width: cw, height: ch, backgroundColor: '#fff', borderRadius: 12, borderWidth: 2, borderColor: '#000', overflow: 'hidden' }, Platform.OS === 'web' ? ({ touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', WebkitTouchCallout: 'none', cursor: 'crosshair' } as any) : null]}>
              <Svg width={cw} height={ch} pointerEvents="none"><Path d={dTela} stroke="#000" strokeWidth={3} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg>
            </View>
          </View>
          {erro ? <Texto style={{ color: '#B91C1C', fontWeight: '700' }} testID="assinatura-erro">{erro}</Texto> : null}
          <View style={{ gap: 8 }}>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Botao icone="trash-outline" titulo="Limpar assinatura" variante="secundario" superficie="clara" onPress={() => { setTracos([]); setErro(null); }} style={{ flex: 1, minWidth: 0 }} />
              <Botao icone="arrow-undo-outline" titulo="Desfazer último traço" variante="secundario" superficie="clara" onPress={() => setTracos((p) => p.slice(0, -1))} style={{ flex: 1, minWidth: 0 }} />
            </View>
            <View style={{ flexDirection: 'row', gap: 8 }}>
              <Botao titulo="Cancelar" variante="secundario" superficie="clara" onPress={() => setAberto(false)} style={{ flex: 1, minWidth: 0 }} />
              <Botao icone="checkmark-circle-outline" titulo="Confirmar assinatura" superficie="clara" onPress={confirmar} style={{ flex: 1.4, minWidth: 0 }} />
            </View>
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}
