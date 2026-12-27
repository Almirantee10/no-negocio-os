import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { urlAssinada, useOsMutations, useFotosUso, msgLimiteFotos } from '../lib/queries/os';
import { useRouter } from 'expo-router';
import { Botao, Campo, Erro, Texto } from './ui';
import { PendentesDaOs } from './PendentesEnvio';

type Midia = { id: string; path: string; fase: string; tipo: string; legenda: string | null; criado_em: string; origem?: string };
type Pendente = { key: string; uri: string; mime: string; legenda: string; em: string };
const fmt = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });

export function useUrl(path: string) { const [u, setU] = useState<string | null>(null); useEffect(() => { void urlAssinada(path).then(setU); }, [path]); return u; }

export function Ampliar({ uri, onFechar }: { uri: string | null; onFechar: () => void }) {
  return (
    <Modal visible={!!uri} transparent animationType="fade" onRequestClose={onFechar}>
      <Pressable onPress={onFechar} style={{ flex: 1, backgroundColor: '#000d', alignItems: 'center', justifyContent: 'center', padding: 12 }} testID="foto-ampliada">
        {uri ? <Image source={{ uri }} resizeMode="contain" style={{ width: '100%', height: '85%' }} /> : null}
        <Texto style={{ color: '#fff', marginTop: 8 }}>Toque para fechar</Texto>
      </Pressable>
    </Modal>
  );
}

function Salva({ m, editavel: editavelOs, onAmpliar }: { m: Midia; editavel: boolean; onAmpliar: (u: string) => void }) {
  const editavel = editavelOs && !m.origem; const url = useUrl(m.path); const { legendaMidia, excluirMidia } = useOsMutations(); const [leg, setLeg] = useState(m.legenda ?? ''); const [erro, setErro] = useState<string | null>(null);
  return (
    <View style={{ width: 150, gap: 4 }}>
      <Pressable onPress={() => url && onAmpliar(url)} accessibilityLabel="Ampliar foto">
        {url ? <Image source={{ uri: url }} style={{ width: 150, height: 120, borderRadius: 10 }} /> : <View style={{ width: 150, height: 120, borderRadius: 10, backgroundColor: '#8884' }} />}
      </Pressable>
      <Texto muted style={{ fontSize: 12 }}>{fmt(m.criado_em)}</Texto>
      {m.origem ? <Texto style={{ fontSize: 13, fontWeight: '700' }}>{m.legenda}</Texto> : null}
      {m.origem ? <Texto muted style={{ fontSize: 12 }}>Importado automaticamente da aba KM</Texto> : null}
      {editavel ? <Campo rotulo="Descrição" value={leg} onChangeText={setLeg} onBlur={() => { if ((m.legenda ?? '') !== leg.trim()) legendaMidia.mutate({ id: m.id, legenda: leg }); }} /> : (m.legenda ? <Texto style={{ fontSize: 13 }}>{m.legenda}</Texto> : null)}
      {editavel ? <Botao titulo="Excluir foto" variante="secundario" onPress={() => excluirMidia.mutate({ id: m.id, path: m.path }, { onError: (e: any) => setErro(e.message) })} style={{ minHeight: 40 }} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}

// Área de fotos de uma fase (antes/depois): captura câmera/galeria, várias fotos, descrição individual,
// pré-visualização/ampliação/exclusão ANTES de confirmar, e identificação automática da fase.
export function FotosFase({ osId, fase, midias, editavel }: { osId: string; fase: 'antes' | 'depois' | 'outro'; midias: Midia[]; editavel: boolean }) {
  const { midia } = useOsMutations(); const router = useRouter(); const uso = useFotosUso(osId).data; const cheio = !!uso && uso.usadas >= uso.limite; const [pend, setPend] = useState<Pendente[]>([]); const [erro, setErro] = useState<string | null>(null);
  const [zoom, setZoom] = useState<string | null>(null); const [enviando, setEnviando] = useState(false);
  const rotulo = fase === 'antes' ? 'Antes do serviço' : fase === 'outro' ? 'Durante o serviço' : 'Depois do serviço';
  const salvas = midias.filter((m) => m.fase === fase && m.tipo === 'foto');

  async function adicionar(camera: boolean) {
    setErro(null);
    try {
      if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return setErro('Permita o uso da câmera para tirar fotos.'); }
      const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7, allowsMultipleSelection: true });
      if (r.canceled || !r.assets?.length) return;
      // Ação direta: a foto é enviada assim que é tirada/escolhida (a descrição pode ser editada depois).
      setEnviando(true);
      for (const a of r.assets) await midia.mutateAsync({ os: osId, uri: a.uri, tipo: 'foto', fase, mime: a.mimeType ?? 'image/jpeg', legenda: '' });
    } catch (e: any) { setErro(e.message ?? 'Não foi possível adicionar a foto.'); } finally { setEnviando(false); }
  }
  async function confirmar() {
    setErro(null); setEnviando(true);
    try {
      for (const f of pend) { await midia.mutateAsync({ os: osId, uri: f.uri, tipo: 'foto', fase, mime: f.mime, legenda: f.legenda }); setPend((p) => p.filter((x) => x.key !== f.key)); }
    } catch (e: any) { setErro(e.message ?? 'Falha ao enviar as fotos.'); } finally { setEnviando(false); }
  }
  return (
    <View style={{ gap: 10 }} testID={`fotos-${fase}`}>
      <Texto style={{ fontWeight: '700' }}>{rotulo}</Texto>
      <PendentesDaOs osId={osId} />
      {uso ? <Texto muted testID={`fotos-uso-${fase}`}>Fotos desta O.S.: {uso.usadas} de {uso.limite}</Texto> : null}
      {cheio ? <View testID="fotos-limite" style={{ gap: 6 }}><Erro mensagem={msgLimiteFotos(uso!.limite, uso!.plano)} />{uso!.plano === 'pro' ? <Botao titulo="Conhecer o plano MASTER" variante="secundario" onPress={() => router.push('/assinatura')} style={{ minHeight: 44 }} testID="fotos-ver-master" /> : null}</View> : null}
      {editavel && !cheio ? <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo={`Tirar foto (${fase})`} icone="camera-outline" variante="secundario" onPress={() => adicionar(true)} carregando={enviando} style={{ flex: 1 }} testID={`foto-camera-${fase}`} />
        <Botao titulo={`Galeria (${fase})`} icone="images-outline" variante="secundario" onPress={() => adicionar(false)} carregando={enviando} style={{ flex: 1 }} testID={`foto-galeria-${fase}`} />
      </View> : null}
      {pend.length ? <View style={{ gap: 8 }}>
        <Texto muted>Fotos ainda não confirmadas — confira, descreva e confirme:</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
          {pend.map((f) => (
            <View key={f.key} style={{ width: 150, gap: 4 }}>
              <Pressable onPress={() => setZoom(f.uri)} accessibilityLabel="Ampliar foto"><Image source={{ uri: f.uri }} style={{ width: 150, height: 120, borderRadius: 10 }} /></Pressable>
              <Texto muted style={{ fontSize: 12 }}>{rotulo} · {fmt(f.em)}</Texto>
              <Campo rotulo="Descrição da foto" value={f.legenda} onChangeText={(v) => setPend((p) => p.map((x) => (x.key === f.key ? { ...x, legenda: v } : x)))} />
              <Botao titulo="Remover" variante="secundario" onPress={() => setPend((p) => p.filter((x) => x.key !== f.key))} style={{ minHeight: 40 }} />
            </View>))}
        </View>
        <Botao titulo={`Confirmar ${pend.length} foto(s)`} onPress={confirmar} carregando={enviando} />
      </View> : null}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{salvas.map((m) => <Salva key={m.id} m={m} editavel={editavel} onAmpliar={setZoom} />)}</View>
      {!salvas.length && !pend.length ? <Texto muted>Nenhuma foto {fase === 'antes' ? 'antes do serviço' : fase === 'outro' ? 'durante o serviço' : 'depois do serviço'} ainda.</Texto> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Ampliar uri={zoom} onFechar={() => setZoom(null)} />
    </View>
  );
}

export function AntesDepois({ midias }: { midias: Midia[] }) {
  const [zoom, setZoom] = useState<string | null>(null);
  const antes = midias.filter((m) => m.fase === 'antes' && m.tipo === 'foto'), depois = midias.filter((m) => m.fase === 'depois' && m.tipo === 'foto');
  const col = (titulo: string, l: Midia[]) => (
    <View style={{ flex: 1, gap: 6, minWidth: 140 }}>
      <Texto style={{ fontWeight: '700' }}>{titulo}</Texto>
      {l.length ? l.map((m) => <Linha key={m.id} m={m} onAmpliar={setZoom} />) : <Texto muted>Sem fotos.</Texto>}
    </View>);
  return (
    <View style={{ gap: 8 }} testID="antes-depois">
      <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap' }}>{col('Antes', antes)}{col('Depois', depois)}</View>
      <Ampliar uri={zoom} onFechar={() => setZoom(null)} />
    </View>
  );
}
function Linha({ m, onAmpliar }: { m: Midia; onAmpliar: (u: string) => void }) {
  const url = useUrl(m.path);
  return (
    <Pressable onPress={() => url && onAmpliar(url)} accessibilityLabel="Ampliar foto" style={{ gap: 2 }}>
      {url ? <Image source={{ uri: url }} style={{ width: '100%', height: 130, borderRadius: 10 }} resizeMode="cover" /> : <View style={{ height: 130, borderRadius: 10, backgroundColor: '#8884' }} />}
      <Texto muted style={{ fontSize: 12 }}>{fmt(m.criado_em)}{m.legenda ? ` · ${m.legenda}` : ''}</Texto>
    </Pressable>
  );
}
