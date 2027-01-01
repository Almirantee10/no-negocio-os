import React, { useEffect, useRef, useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { msgLimiteFotos, useFotosUso, useOsMutations } from '../lib/queries/os';
import { COR_MOMENTO, MOMENTOS, cartoesKm, fotosDoServico, porMomento, proximoMomento, restantes, textoUso, totalKm, type Momento } from '../lib/fotosAtendimento';
import { AvisoRetencaoFotos } from './AvisoRetencaoFotos';
import { prepararFoto } from '../lib/prepararFoto';
import { Folha } from './Apontar';
import { GaleriaFotos, SeloMomento, useFotoSrc, type FotoItem } from './GaleriaFotos';
import { useUrl } from './FotosFase';
import { PendentesDaOs } from './PendentesEnvio';
import { Ampliar } from './FotosFase';
import { Botao, Erro, Texto } from './ui';

type Midia = { id: string; path: string; fase: string; tipo: string; legenda: string | null; criado_em: string; origem?: string };
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
const kmTxt = (n: number | null) => (n == null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`);
const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;

function ImgKm({ path, onAmpliar }: { path: string | null; onAmpliar: (u: string) => void }) {
  const t = useTheme(); const url = useUrl(path ?? '');
  if (!path) return <View style={{ height: 96, borderRadius: 10, backgroundColor: t.border + '66', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="camera-outline" size={26} color={t.muted} /></View>;
  return <Pressable onPress={() => url && onAmpliar(url)} accessibilityRole="button" accessibilityLabel="Ampliar foto">{url ? <Image source={{ uri: url }} resizeMode="cover" style={{ width: '100%', height: 96, borderRadius: 10 }} /> : <View style={{ height: 96, borderRadius: 10, backgroundColor: '#8884' }} />}</Pressable>;
}
function CartaoKm({ lado, onAmpliar, testID }: { lado: ReturnType<typeof cartoesKm>[number]['ini']; onAmpliar: (u: string) => void; testID: string }) {
  const t = useTheme(); const ok = lado.estado === 'registrada';
  return (
    <View testID={testID} style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: t.border, borderRadius: 14, overflow: 'hidden', backgroundColor: t.card }}>
      <ImgKm path={lado.path} onAmpliar={onAmpliar} />
      <View style={{ padding: 10, gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 14 }}>{lado.rotulo}</Text>
          <Ionicons name={ok ? 'checkmark-circle-outline' : lado.estado === 'sem_foto' ? 'remove-circle-outline' : 'time-outline'} size={20} color={ok ? '#16A34A' : lado.estado === 'pendente' ? '#B45309' : t.muted} />
        </View>
        <Text style={{ color: t.fg, fontSize: 15 }}>{kmTxt(lado.km)}</Text>
        <Text style={{ color: t.muted, fontSize: 12 }}>{ok ? fmt(lado.em) : lado.estado === 'sem_foto' ? 'Apontado sem foto' : 'Pendente'}</Text>
      </View>
    </View>);
}

// Miniatura compacta (3 por linha no celular): imagem, selo antes/durante/depois, indicador de descrição, expandir e excluir.
function Mini({ f, onAbrir, onExcluir, onSelo, testID }: { f: FotoItem; onAbrir: () => void; onExcluir?: () => void; onSelo?: () => void; testID?: string }) {
  const t = useTheme(); const src = useFotoSrc(f); const falha = f.estado === 'erro';
  return (
    <View testID={testID} style={{ flexBasis: '31%', flexGrow: 1, maxWidth: 190, minWidth: 96, aspectRatio: 1, borderRadius: 12, overflow: 'hidden', backgroundColor: t.border + '55', borderWidth: falha ? 2 : 0, borderColor: '#DC2626' }}>
      <Pressable onPress={onAbrir} accessibilityRole="button" accessibilityLabel="Ver foto" style={{ flex: 1 }}>
        {src ? <Image source={{ uri: src }} resizeMode="cover" style={{ width: '100%', height: '100%' }} /> : <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="image-outline" size={24} color={t.muted} /></View>}
      </Pressable>
      <Pressable onPress={onSelo} disabled={!onSelo} accessibilityLabel="Alterar classificação" style={{ position: 'absolute', left: 4, top: 4 }}><SeloMomento fase={f.fase} mini /></Pressable>
      {f.legenda ? <View style={{ position: 'absolute', left: 4, bottom: 4, backgroundColor: '#000a', borderRadius: 8, padding: 3 }}><Ionicons name="chatbubble-ellipses-outline" size={13} color="#fff" /></View> : null}
      <Pressable onPress={onAbrir} hitSlop={6} accessibilityLabel="Expandir foto" style={{ position: 'absolute', right: 4, bottom: 4, backgroundColor: '#000a', borderRadius: 8, padding: 4 }}><Ionicons name="expand-outline" size={15} color="#fff" /></Pressable>
      {onExcluir ? <Pressable onPress={onExcluir} hitSlop={6} accessibilityLabel="Excluir foto" testID={testID ? `${testID}-excluir` : undefined} style={{ position: 'absolute', right: 4, top: 4, backgroundColor: '#000a', borderRadius: 8, padding: 4 }}><Ionicons name="trash-outline" size={15} color="#F87171" /></Pressable> : null}
      {f.estado === 'enviando' ? <View style={{ position: 'absolute', inset: 0, backgroundColor: '#0008', alignItems: 'center', justifyContent: 'center' }}><Text style={{ color: '#fff', fontWeight: '700', fontSize: 12 }}>Enviando…</Text></View> : null}
      {falha ? <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, backgroundColor: '#DC2626', paddingVertical: 2 }}><Text style={{ color: '#fff', fontSize: 11, textAlign: 'center', fontWeight: '700' }}>Falhou</Text></View> : null}
    </View>);
}

const TITULO_MOMENTO: Record<Momento, string> = { antes: 'de antes', outro: 'durante o serviço', depois: 'de depois' };
type Rascunho = FotoItem & { uri: string; mime: string };

// Janela de anexos: tira/seleciona várias fotos sem fechar, classifica todas de uma vez, confere o limite do plano e salva tudo com um botão.
export function JanelaFotos({ osId, momentoInicial = 'antes', momentoFixo, onFechar, onSalvo }: { osId: string; momentoInicial?: Momento; momentoFixo?: Momento; onFechar: () => void; onSalvo: (n: number) => void }) {
  const t = useTheme(); const { midia } = useOsMutations(); const router = useRouter(); const uso = useFotosUso(osId).data;
  const [fotos, setFotos] = useState<Rascunho[]>([]); const [momento, setMomento] = useState<Momento | null>(null); const [escolhendo, setEscolhendo] = useState(true);
  const [preparando, setPreparando] = useState(false); const [enviando, setEnviando] = useState<{ n: number; total: number } | null>(null);
  const [erro, setErro] = useState<string | null>(null); const [aviso, setAviso] = useState<string | null>(null); const [galeria, setGaleria] = useState<number | null>(null); const [descartar, setDescartar] = useState(false);
  const sobra = restantes(uso, fotos.length); const cheio = !!uso && sobra <= 0; const ativa = useRef(true);
  useEffect(() => () => { ativa.current = false; }, []);

  async function incluir(assets: ImagePicker.ImagePickerAsset[]) {
    setPreparando(true); setErro(null); setAviso(null);
    try {
      const usar = assets.slice(0, sobra); if (usar.length < assets.length && uso) setAviso(`Só cabem mais ${usar.length} foto(s): ${msgLimiteFotos(uso.limite, uso.plano)}`);
      const novas: Rascunho[] = [];
      for (const a of usar) { const p = await prepararFoto(a); novas.push({ key: uid(), uri: p.uri, mime: p.mime, fase: momentoFixo ?? momento ?? momentoInicial, legenda: null, estado: 'pendente' }); }
      if (novas.length) { setFotos((l) => [...l, ...novas]); setEscolhendo(false); }
    } catch (e: any) { setErro(e.message ?? 'Não foi possível preparar as fotos.'); } finally { setPreparando(false); }
  }
  async function tirar() {
    setErro(null); if (cheio) return setErro(uso ? msgLimiteFotos(uso.limite, uso.plano) : 'Limite de fotos atingido.');
    try {
      const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return setErro('Permita o uso da câmera para tirar fotos.');
      const r = await ImagePicker.launchCameraAsync({ quality: 0.8 }); if (r.canceled || !r.assets?.length) return; await incluir(r.assets);
    } catch (e: any) { setErro(e.message ?? 'Não foi possível abrir a câmera.'); }
  }
  async function galeria_() {
    setErro(null); if (cheio) return setErro(uso ? msgLimiteFotos(uso.limite, uso.plano) : 'Limite de fotos atingido.');
    try {
      const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsMultipleSelection: true, selectionLimit: Math.max(1, Math.min(sobra, 50)) });
      if (r.canceled || !r.assets?.length) return; await incluir(r.assets);
    } catch (e: any) { setErro(e.message ?? 'Não foi possível abrir a galeria.'); }
  }
  const todas = (m: Momento) => { setMomento(m); setFotos((l) => l.map((f) => ({ ...f, fase: m }))); };
  const pendentes = fotos.filter((f) => f.estado !== 'enviando');

  async function salvar() {
    if (!pendentes.length || enviando) return; setErro(null); setAviso(null);
    const fila = pendentes.slice(); let ok = 0; let falhas = 0;
    for (const [k, f] of fila.entries()) {
      if (!ativa.current) return; setEnviando({ n: k + 1, total: fila.length }); setFotos((l) => l.map((x) => (x.key === f.key ? { ...x, estado: 'enviando', erro: undefined } : x)));
      try {
        await midia.mutateAsync({ os: osId, uri: f.uri, tipo: 'foto', fase: f.fase as Momento, mime: f.mime, legenda: f.legenda ?? '' });
        ok++; setFotos((l) => l.filter((x) => x.key !== f.key));
      } catch (e: any) { falhas++; setFotos((l) => l.map((x) => (x.key === f.key ? { ...x, estado: 'erro', erro: e.message ?? 'Falha no envio.' } : x))); }
    }
    setEnviando(null);
    if (ok) onSalvo(ok);
    if (falhas) setErro(`${falhas} foto(s) não foram enviadas. As demais foram salvas. Toque em "Salvar" para tentar de novo só as que falharam.`);
    else onFechar();
  }
  const fechar = () => { if (enviando) return; if (fotos.length) setDescartar(true); else onFechar(); };
  const salvarEdicao = async (f: FotoItem, patch: { fase: Momento; legenda: string }) => setFotos((l) => l.map((x) => (x.key === f.key ? { ...x, fase: momentoFixo ?? patch.fase, legenda: patch.legenda.trim() || null } : x)));
  const excluirRasc = async (f: FotoItem) => setFotos((l) => l.filter((x) => x.key !== f.key));

  return (
    <Folha titulo={momentoFixo ? `Fotos ${TITULO_MOMENTO[momentoFixo]}` : 'Adicionar fotos do serviço'} onFechar={fechar} testID="janela-fotos">
      {uso ? <Texto muted testID="fotos-contador">{textoUso(uso, fotos.length)}</Texto> : null}
      {cheio && !fotos.length ? <View style={{ gap: 6 }}><Erro mensagem={uso ? msgLimiteFotos(uso.limite, uso.plano) : ''} />{uso?.plano === 'pro' ? <Botao titulo="Conhecer o plano MASTER" variante="secundario" onPress={() => router.push('/assinatura')} style={{ minHeight: 44 }} /> : null}</View> : null}
      {escolhendo && !cheio ? <View style={{ flexDirection: 'row', gap: 10 }}>
        <Botao titulo="Tirar foto" icone="camera-outline" variante="secundario" onPress={() => void tirar()} carregando={preparando} style={{ flex: 1 }} testID="foto-tirar" />
        <Botao titulo="Selecionar fotos" icone="images-outline" variante="secundario" onPress={() => void galeria_()} carregando={preparando} style={{ flex: 1 }} testID="foto-selecionar" />
      </View> : null}
      {fotos.length ? <>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Fotos selecionadas</Text><Text style={{ color: t.muted }}>{fotos.length} foto{fotos.length > 1 ? 's' : ''}</Text></View>
        {momentoFixo ? null : <View style={{ gap: 6 }}>
          <Texto muted style={{ fontSize: 13 }}>Classificar todas como:</Texto>
          <View style={{ flexDirection: 'row', gap: 8 }}>{MOMENTOS.map((m) => { const c = COR_MOMENTO[m.id]; const at = fotos.every((f) => f.fase === m.id);
            return <Pressable key={m.id} onPress={() => todas(m.id)} accessibilityRole="button" accessibilityState={{ selected: at }} testID={`todas-${m.id}`} style={{ flex: 1, minHeight: 42, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: at ? c.fundo : 'transparent', borderWidth: 2, borderColor: at ? c.texto : t.border }}><Text style={{ color: at ? c.texto : t.fg, fontWeight: '800' }}>{m.rotulo}</Text></Pressable>; })}</View>
          <Texto muted style={{ fontSize: 12 }}>Para mudar uma foto só, toque no selo dela (Antes, Durante, Depois).</Texto>
        </View>}
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {fotos.map((f, k) => <Mini key={f.key} f={f} testID={`rasc-${k}`} onAbrir={() => setGaleria(k)} onSelo={f.estado === 'enviando' || momentoFixo ? undefined : () => setFotos((l) => l.map((x) => (x.key === f.key ? { ...x, fase: proximoMomento(x.fase) } : x)))} onExcluir={f.estado === 'enviando' ? undefined : () => setFotos((l) => l.filter((x) => x.key !== f.key))} />)}
        </View>
        {escolhendo
          ? <View style={{ flexDirection: 'row', gap: 10 }}>
              <Botao titulo="Tirar foto" icone="camera-outline" variante="secundario" onPress={() => void tirar()} carregando={preparando} style={{ flex: 1 }} testID="foto-tirar" />
              <Botao titulo="Selecionar fotos" icone="images-outline" variante="secundario" onPress={() => void galeria_()} carregando={preparando} style={{ flex: 1 }} testID="foto-selecionar" /></View>
          : <Botao titulo={cheio ? 'Limite de fotos atingido' : 'Adicionar mais fotos'} icone="add" variante="secundario" onPress={() => setEscolhendo(true)} desabilitado={cheio} testID="adicionar-mais-fotos" />}
        <Botao titulo="Ver fotos detalhadas" icone="expand-outline" variante="secundario" onPress={() => setGaleria(0)} testID="ver-fotos-detalhadas-janela" />
      </> : null}
      {aviso ? <Erro mensagem={aviso} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {enviando ? <View testID="progresso-envio" style={{ gap: 6 }}>
        <Texto muted>Enviando foto {enviando.n} de {enviando.total}…</Texto>
        <View style={{ height: 8, borderRadius: 4, backgroundColor: t.border }}><View style={{ height: 8, borderRadius: 4, width: `${Math.round(((enviando.n - 1) / enviando.total) * 100)}%`, backgroundColor: '#16A34A' }} /></View>
      </View> : null}
      {descartar ? <View style={{ gap: 8, borderWidth: 1, borderColor: '#F59E0B', borderRadius: 12, padding: 12 }} testID="confirmar-descartar">
        <Texto style={{ fontWeight: '700' }}>Descartar {fotos.length} foto(s) que ainda não foram salvas?</Texto>
        <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Descartar" variante="secundario" onPress={onFechar} style={{ flex: 1 }} testID="descartar-fotos" /><Botao titulo="Continuar" onPress={() => setDescartar(false)} style={{ flex: 1 }} /></View>
      </View> : null}
      <Botao titulo={fotos.length ? `Salvar ${fotos.length} foto${fotos.length > 1 ? 's' : ''}` : 'Salvar fotos'} onPress={() => void salvar()} carregando={!!enviando} desabilitado={!fotos.length || !!enviando || preparando} testID="foto-salvar" />
      <Botao titulo="Cancelar" variante="secundario" onPress={fechar} desabilitado={!!enviando} testID="foto-cancelar" />
      {galeria !== null ? <GaleriaFotos fotos={fotos} inicio={galeria} onFechar={() => setGaleria(null)} editavel onSalvarEdicao={salvarEdicao} onExcluir={excluirRasc} /> : null}
    </Folha>);
}

// Aba de fotos da O.S.: (1) fotos do deslocamento (KM) e (2) fotos do serviço, em seções independentes e compactas.
export function AbaFotosOs({ osId, midias, deslocamentos, editavel, usaKm = true }: { osId: string; midias: Midia[]; deslocamentos: any[]; editavel: boolean; usaKm?: boolean }) {
  const t = useTheme(); const router = useRouter(); const uso = useFotosUso(osId).data; const cheio = !!uso && uso.usadas >= uso.limite; const { classificarMidia, excluirMidia } = useOsMutations();
  const [zoom, setZoom] = useState<string | null>(null); const [janela, setJanela] = useState(false); const [galeria, setGaleria] = useState<number | null>(null); const [ok, setOk] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const km = cartoesKm(deslocamentos); const servico = fotosDoServico(midias);
  const itens: FotoItem[] = servico.map((m) => ({ key: m.id, path: m.path, fase: m.fase, legenda: m.legenda, em: m.criado_em }));
  useEffect(() => { if (!ok) return; const h = setTimeout(() => setOk(null), 4000); return () => clearTimeout(h); }, [ok]);
  const salvarEdicao = async (f: FotoItem, p: { fase: Momento; legenda: string }) => { await classificarMidia.mutateAsync({ id: f.key, fase: p.fase, legenda: p.legenda }); };
  const excluir = async (f: FotoItem) => { await excluirMidia.mutateAsync({ id: f.key, path: f.path! }); };
  async function excluirRapido(f: FotoItem) { setErro(null); try { await excluir(f); } catch (e: any) { setErro(e.message ?? 'Não foi possível excluir a foto.'); } }
  return (
    <View style={{ gap: 14 }} testID="aba-fotos">
      <PendentesDaOs osId={osId} />
      <AvisoRetencaoFotos osId={osId} />
      {ok ? <View testID="fotos-ok" style={{ backgroundColor: '#16A34A22', borderRadius: 12, padding: 10, flexDirection: 'row', gap: 8, alignItems: 'center' }}><Ionicons name="checkmark-circle" size={20} color="#16A34A" /><Text style={{ color: t.fg, fontWeight: '700', flex: 1 }}>{ok}</Text></View> : null}
      {km.length ? (
        <View testID="fotos-km" style={{ gap: 10 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="speedometer-outline" size={20} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Fotos do deslocamento (KM)</Text></View>
          {km.map((c) => (
            <View key={c.id} style={{ gap: 6 }}>
              {c.titulo ? <Texto style={{ fontWeight: '700' }}>{c.titulo}</Texto> : null}
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <CartaoKm lado={c.ini} onAmpliar={setZoom} testID={`km-ini-${c.id}`} />
                <CartaoKm lado={c.fim} onAmpliar={setZoom} testID={`km-fim-${c.id}`} />
              </View>
            </View>))}
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Texto muted>Deslocamento total</Texto><Text testID="km-total" style={{ color: t.fg, fontWeight: '800', fontSize: 18 }}>{kmTxt(totalKm(km))}</Text></View>
          <View style={{ height: 1, backgroundColor: t.border }} />
        </View>) : null}

      <View testID="fotos-servico" style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="construct-outline" size={20} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Fotos do serviço</Text></View>
          {uso ? <Text testID="fotos-uso" style={{ color: cheio ? '#DC2626' : t.muted, fontSize: 13, fontWeight: '600' }}>{textoUso(uso, 0)}</Text> : null}
        </View>
        {uso && (usaKm || km.length) ? <Texto muted style={{ fontSize: 12 }}>As fotos do KM não entram nessa conta.</Texto> : null}
        {cheio ? <View testID="fotos-limite" style={{ gap: 6 }}><Erro mensagem={msgLimiteFotos(uso!.limite, uso!.plano)} />{uso!.plano === 'pro' ? <Botao titulo="Conhecer o plano MASTER" variante="secundario" onPress={() => router.push('/assinatura')} style={{ minHeight: 44 }} /> : null}</View> : null}
        {!servico.length ? <Texto muted testID="servico-vazio">Nenhuma foto do serviço ainda.</Texto> : null}
        {MOMENTOS.map((m) => { const l = porMomento(servico, m.id); if (!l.length) return null; const c = COR_MOMENTO[m.id];
          return (
            <View key={m.id} style={{ gap: 6 }} testID={`grupo-${m.id}`}>
              <Text style={{ color: c.texto, fontWeight: '800' }}>{m.rotulo} ({l.length})</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
                {l.map((x) => { const f = itens.find((i) => i.key === x.id)!; return <Mini key={x.id} f={f} testID={`foto-${x.id}`} onAbrir={() => setGaleria(itens.indexOf(f))} onExcluir={editavel ? () => void excluirRapido(f) : undefined} />; })}
              </View>
            </View>); })}
        {erro ? <Erro mensagem={erro} /> : null}
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {editavel ? <Botao titulo="Adicionar fotos" icone="camera-outline" variante="secundario" onPress={() => setJanela(true)} style={{ flex: 1, minWidth: 150 }} testID="adicionar-fotos" /> : null}
          {servico.length ? <Botao titulo="Ver fotos detalhadas" icone="expand-outline" variante="secundario" onPress={() => setGaleria(0)} style={{ flex: 1, minWidth: 150 }} testID="ver-fotos-detalhadas" /> : null}
        </View>
      </View>
      {janela ? <JanelaFotos osId={osId} onFechar={() => setJanela(false)} onSalvo={(n) => setOk(`${n} foto${n > 1 ? 's' : ''} adicionada${n > 1 ? 's' : ''} com sucesso.`)} /> : null}
      {galeria !== null ? <GaleriaFotos fotos={itens} inicio={galeria} onFechar={() => setGaleria(null)} editavel={editavel} onSalvarEdicao={salvarEdicao} onExcluir={excluir} /> : null}
      <Ampliar uri={zoom} onFechar={() => setZoom(null)} />
    </View>);
}

// Atalho para as etapas de diagnóstico e de serviços: abre a mesma janela de anexos.
export function BotaoFotoAtendimento({ osId, editavel, momento = 'antes' }: { osId: string; editavel: boolean; momento?: Momento }) {
  const [aberto, setAberto] = useState(false); const [ok, setOk] = useState<string | null>(null);
  if (!editavel) return null;
  return (<>
    <Botao titulo="Adicionar fotos" icone="camera-outline" variante="secundario" onPress={() => setAberto(true)} testID="atalho-fotos" />
    {ok ? <Texto muted>{ok}</Texto> : null}
    {aberto ? <JanelaFotos osId={osId} momentoInicial={momento} onFechar={() => setAberto(false)} onSalvo={(n) => setOk(`${n} foto${n > 1 ? 's' : ''} adicionada${n > 1 ? 's' : ''} com sucesso.`)} /> : null}
  </>);
}

// Campo independente de fotos de um momento (antes / durante / depois): a classificação é automática pelo campo usado.
export function CampoFotos({ osId, midias, editavel, momento, titulo }: { osId: string; midias: Midia[]; editavel: boolean; momento: Momento; titulo?: string }) {
  const t = useTheme(); const { classificarMidia, excluirMidia } = useOsMutations(); const c = COR_MOMENTO[momento];
  const [janela, setJanela] = useState(false); const [galeria, setGaleria] = useState<number | null>(null); const [ok, setOk] = useState<string | null>(null);
  const l = fotosDoServico(midias).filter((m) => m.fase === momento);
  const itens: FotoItem[] = l.map((m) => ({ key: m.id, path: m.path, fase: m.fase, legenda: m.legenda, em: m.criado_em }));
  const nome = titulo ?? `Fotos ${TITULO_MOMENTO[momento]}`; const ultima = l[l.length - 1];
  useEffect(() => { if (!ok) return; const h = setTimeout(() => setOk(null), 4000); return () => clearTimeout(h); }, [ok]);
  const pendente = momento !== 'outro' && !l.length;
  return (
    <View testID={`campo-fotos-${momento}`} style={{ borderWidth: 1, borderColor: c.texto + '55', borderRadius: 14, padding: 12, gap: 10, backgroundColor: c.fundo.slice(0, 7) + '12' }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <View style={{ width: 44, height: 44, borderRadius: 12, backgroundColor: c.fundo, alignItems: 'center', justifyContent: 'center' }}><Ionicons name="camera-outline" size={24} color={c.texto} /></View>
        <View style={{ flex: 1 }}>
          <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>{nome}</Text>
          <Text testID={`campo-fotos-qtd-${momento}`} style={{ color: t.muted, fontSize: 13 }}>{l.length ? `${l.length} foto${l.length > 1 ? 's' : ''} registrada${l.length > 1 ? 's' : ''}${ultima?.criado_em ? ` · ${fmt(ultima.criado_em)}` : ''}` : momento === 'outro' ? 'Opcional: registre reparos, trocas e testes' : 'Nenhuma foto registrada'}</Text>
        </View>
        <View testID={`campo-fotos-status-${momento}`} accessibilityLabel={l.length ? 'registradas' : 'pendente'} style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: l.length ? '#16A34A' : pendente ? '#F59E0B' : t.border, alignItems: 'center', justifyContent: 'center' }}>{l.length ? <Ionicons name="checkmark" size={16} color="#fff" /> : null}</View>
      </View>
      {ok ? <Text testID={`campo-fotos-ok-${momento}`} style={{ color: '#16A34A', fontWeight: '700' }}>{ok}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
        {editavel ? <Botao titulo="Adicionar fotos" icone="camera-outline" variante="secundario" onPress={() => setJanela(true)} style={{ flex: 1, minWidth: 140 }} testID={`campo-fotos-add-${momento}`} /> : null}
        {l.length ? <Botao titulo="Ver fotos detalhadas" icone="expand-outline" variante="secundario" onPress={() => setGaleria(0)} style={{ flex: 1, minWidth: 140 }} testID={`campo-fotos-ver-${momento}`} /> : null}
      </View>
      {janela ? <JanelaFotos osId={osId} momentoFixo={momento} onFechar={() => setJanela(false)} onSalvo={(n) => setOk(`${n} foto${n > 1 ? 's' : ''} salva${n > 1 ? 's' : ''} com sucesso.`)} /> : null}
      {galeria !== null ? <GaleriaFotos fotos={itens} inicio={galeria} onFechar={() => setGaleria(null)} editavel={editavel} onSalvarEdicao={async (f, p) => { await classificarMidia.mutateAsync({ id: f.key, fase: momento, legenda: p.legenda }); }} onExcluir={async (f) => { await excluirMidia.mutateAsync({ id: f.key, path: f.path! }); }} /> : null}
    </View>);
}
