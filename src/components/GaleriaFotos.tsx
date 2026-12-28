import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Image, Modal, Platform, Pressable, ScrollView, Text, useWindowDimensions, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { urlAssinada } from '../lib/queries/os';
import { COR_MOMENTO, MOMENTOS, rotuloMomento, type Momento } from '../lib/fotosAtendimento';
import { Botao, Campo, Erro } from './ui';

export type FotoItem = { key: string; path?: string; uri?: string; fase: string; legenda: string | null; em?: string | null; estado?: 'pendente' | 'enviando' | 'erro'; erro?: string };

// Endereço exibível: foto local (ainda não salva) ou foto salva (URL assinada, carregada só quando precisa).
export function useFotoSrc(f: { path?: string; uri?: string }) {
  const [u, setU] = useState<string | null>(f.uri ?? null);
  useEffect(() => {
    if (f.uri) { setU(f.uri); return; }
    let vivo = true; if (f.path) void urlAssinada(f.path).then((x) => { if (vivo) setU(x); }); return () => { vivo = false; };
  }, [f.uri, f.path]);
  return u;
}

export function SeloMomento({ fase, mini }: { fase: string; mini?: boolean }) {
  const c = COR_MOMENTO[fase] ?? COR_MOMENTO.antes;
  return <View style={{ backgroundColor: c.fundo, borderRadius: 999, paddingHorizontal: mini ? 7 : 10, paddingVertical: mini ? 2 : 3 }}><Text style={{ color: c.texto, fontWeight: '800', fontSize: mini ? 11 : 13 }}>{rotuloMomento(fase)}</Text></View>;
}

function Pagina({ f, larg, alt, zoom, onToque }: { f: FotoItem; larg: number; alt: number; zoom: boolean; onToque: () => void }) {
  const src = useFotoSrc(f); const k = zoom ? 2.6 : 1;
  return (
    <View style={{ width: larg, height: alt }}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ width: larg * k }} maximumZoomScale={3} minimumZoomScale={1} scrollEnabled={zoom}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ height: alt * k, width: larg * k, alignItems: 'center', justifyContent: 'center' }} scrollEnabled={zoom} maximumZoomScale={3} minimumZoomScale={1}>
          <Pressable onPress={onToque} accessibilityLabel={zoom ? 'Reduzir foto' : 'Ampliar foto'} style={{ width: larg * k, height: alt * k, alignItems: 'center', justifyContent: 'center' }}>
            {src ? <Image source={{ uri: src }} resizeMode="contain" style={{ width: larg * k, height: alt * k }} /> : <Text style={{ color: '#fff' }}>Carregando…</Text>}
          </Pressable>
        </ScrollView>
      </ScrollView>
    </View>);
}

function Miniaturas({ fotos, i, ir }: { fotos: FotoItem[]; i: number; ir: (n: number) => void }) {
  return (
    <FlatList horizontal data={fotos} keyExtractor={(f) => f.key} showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingHorizontal: 12 }} style={{ flexGrow: 0 }}
      renderItem={({ item, index }) => <MiniFaixa f={item} ativo={index === i} onPress={() => ir(index)} />} />);
}
function MiniFaixa({ f, ativo, onPress }: { f: FotoItem; ativo: boolean; onPress: () => void }) {
  const src = useFotoSrc(f);
  return <Pressable onPress={onPress} accessibilityLabel="Ir para a foto">{src ? <Image source={{ uri: src }} style={{ width: 48, height: 48, borderRadius: 8, borderWidth: 2, borderColor: ativo ? '#16A34A' : 'transparent', opacity: ativo ? 1 : 0.6 }} /> : <View style={{ width: 48, height: 48, borderRadius: 8, backgroundColor: '#555' }} />}</Pressable>;
}

// Galeria de visualização ampliada (parecida com a galeria do celular): uma foto por vez, deslizar para trocar,
// setas no computador, zoom por toque, contador "Foto N de M", faixa de miniaturas, descrição e classificação.
export function GaleriaFotos({ fotos, inicio = 0, onFechar, editavel, onSalvarEdicao, onExcluir }: {
  fotos: FotoItem[]; inicio?: number; onFechar: () => void; editavel?: boolean;
  onSalvarEdicao?: (f: FotoItem, patch: { fase: Momento; legenda: string }) => Promise<void>; onExcluir?: (f: FotoItem) => Promise<void>;
}) {
  const { width, height } = useWindowDimensions(); const lista = useRef<FlatList<FotoItem>>(null);
  const [i, setI] = useState(Math.min(inicio, Math.max(0, fotos.length - 1))); const [zoom, setZoom] = useState(false);
  const [editando, setEditando] = useState(false); const [fase, setFase] = useState<Momento>('antes'); const [leg, setLeg] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ocupado, setOcupado] = useState(false); const [excluir, setExcluir] = useState(false);
  const atual = fotos[i]; const alt = Math.max(220, height - 330); const web = Platform.OS === 'web';
  const ir = (n: number) => { const k = Math.max(0, Math.min(fotos.length - 1, n)); setI(k); setZoom(false); setEditando(false); setExcluir(false); lista.current?.scrollToIndex({ index: k, animated: true }); };
  useEffect(() => { if (!fotos.length) onFechar(); else if (i > fotos.length - 1) setI(fotos.length - 1); }, [fotos.length]);
  useEffect(() => {
    if (!web) return; const h = (e: KeyboardEvent) => { if (e.key === 'ArrowRight') ir(i + 1); else if (e.key === 'ArrowLeft') ir(i - 1); else if (e.key === 'Escape') onFechar(); };
    document.addEventListener('keydown', h); return () => document.removeEventListener('keydown', h);
  });
  if (!atual) return null;
  const abrirEdicao = () => { setFase((atual.fase as Momento) ?? 'antes'); setLeg(atual.legenda ?? ''); setErro(null); setEditando(true); };
  async function salvar() { setOcupado(true); setErro(null); try { await onSalvarEdicao!(atual, { fase, legenda: leg }); setEditando(false); } catch (e: any) { setErro(e.message ?? 'Não foi possível salvar.'); } finally { setOcupado(false); } }
  async function remover() { setOcupado(true); setErro(null); try { await onExcluir!(atual); setExcluir(false); } catch (e: any) { setErro(e.message ?? 'Não foi possível excluir.'); } finally { setOcupado(false); } }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onFechar}>
      <View style={{ flex: 1, backgroundColor: '#000' }} testID="galeria-fotos">
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 14, paddingTop: Platform.OS === 'web' ? 14 : 48, paddingBottom: 8 }}>
          <Pressable onPress={onFechar} hitSlop={12} accessibilityRole="button" accessibilityLabel="Fechar" testID="galeria-fechar"><Ionicons name="close" size={28} color="#fff" /></Pressable>
          <Text style={{ color: '#fff', fontWeight: '800', fontSize: 16 }} testID="galeria-contador">Foto {i + 1} de {fotos.length}</Text>
          <Pressable onPress={() => setZoom((z) => !z)} hitSlop={12} accessibilityRole="button" accessibilityLabel="Zoom" testID="galeria-zoom"><Ionicons name={zoom ? 'remove-circle-outline' : 'add-circle-outline'} size={28} color="#fff" /></Pressable>
        </View>
        <View style={{ height: alt }}>
          <FlatList ref={lista} data={fotos} horizontal pagingEnabled showsHorizontalScrollIndicator={false} keyExtractor={(f) => f.key} initialScrollIndex={i} scrollEnabled={!zoom}
            getItemLayout={(_, k) => ({ length: width, offset: width * k, index: k })}
            onMomentumScrollEnd={(e) => { const k = Math.round(e.nativeEvent.contentOffset.x / width); if (k !== i) { setI(k); setZoom(false); setEditando(false); setExcluir(false); } }}
            renderItem={({ item, index }) => <Pagina f={item} larg={width} alt={alt} zoom={zoom && index === i} onToque={() => setZoom((z) => !z)} />} />
          {web && i > 0 ? <Pressable onPress={() => ir(i - 1)} accessibilityLabel="Foto anterior" testID="galeria-anterior" style={{ position: 'absolute', left: 8, top: alt / 2 - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-back" size={26} color="#fff" /></Pressable> : null}
          {web && i < fotos.length - 1 ? <Pressable onPress={() => ir(i + 1)} accessibilityLabel="Próxima foto" testID="galeria-proxima" style={{ position: 'absolute', right: 8, top: alt / 2 - 22, width: 44, height: 44, borderRadius: 22, backgroundColor: '#000a', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="chevron-forward" size={26} color="#fff" /></Pressable> : null}
        </View>
        {fotos.length > 1 ? <View style={{ paddingVertical: 8 }}><Miniaturas fotos={fotos} i={i} ir={ir} /></View> : null}
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 14, gap: 10 }} keyboardShouldPersistTaps="handled">
          {!editando ? <>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}><SeloMomento fase={atual.fase} />{atual.em ? <Text style={{ color: '#aaa', fontSize: 12 }}>{new Date(atual.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Text> : null}</View>
            <Text style={{ color: atual.legenda ? '#fff' : '#888', fontSize: 15 }}>{atual.legenda || 'Sem descrição.'}</Text>
            {atual.erro ? <Erro mensagem={atual.erro} /> : null}
            {editavel && (onSalvarEdicao || onExcluir) ? <View style={{ flexDirection: 'row', gap: 8 }}>
              {onSalvarEdicao ? <Botao titulo="Editar" icone="create-outline" variante="secundario" onPress={abrirEdicao} style={{ flex: 1 }} testID="galeria-editar" /> : null}
              {onExcluir && !excluir ? <Botao titulo="Excluir" icone="trash-outline" variante="secundario" onPress={() => setExcluir(true)} style={{ flex: 1 }} testID="galeria-excluir" /> : null}
            </View> : null}
            {excluir ? <View style={{ gap: 8 }}><Text style={{ color: '#fff' }}>Excluir esta foto?</Text><View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Confirmar exclusão" onPress={() => void remover()} carregando={ocupado} style={{ flex: 1 }} testID="galeria-confirmar-excluir" /><Botao titulo="Cancelar" variante="secundario" onPress={() => setExcluir(false)} style={{ flex: 1 }} /></View></View> : null}
          </> : <View style={{ gap: 10 }} testID="galeria-edicao">
            <View style={{ flexDirection: 'row', gap: 8 }}>{MOMENTOS.map((m) => {
              const c = COR_MOMENTO[m.id]; const at = fase === m.id;
              return <Pressable key={m.id} onPress={() => setFase(m.id)} accessibilityRole="button" accessibilityState={{ selected: at }} testID={`galeria-momento-${m.id}`} style={{ flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: at ? c.fundo : '#222', borderWidth: 2, borderColor: at ? c.texto : '#333' }}><Text style={{ color: at ? c.texto : '#ccc', fontWeight: '800' }}>{m.rotulo}</Text></Pressable>;
            })}</View>
            <Campo rotulo="Descrição (opcional)" value={leg} onChangeText={setLeg} multiline testID="galeria-legenda" />
            {erro ? <Erro mensagem={erro} /> : null}
            <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Salvar" onPress={() => void salvar()} carregando={ocupado} style={{ flex: 1 }} testID="galeria-salvar-edicao" /><Botao titulo="Cancelar" variante="secundario" onPress={() => setEditando(false)} style={{ flex: 1 }} /></View>
          </View>}
          {erro && !editando ? <Erro mensagem={erro} /> : null}
        </ScrollView>
      </View>
    </Modal>);
}
