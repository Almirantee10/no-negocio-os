import React, { useEffect, useState } from 'react';
import { Image, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { urlAssinada, useOsMutations } from '../lib/queries/os';
import { Botao, Erro, Texto } from './ui';

function Foto({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => { void urlAssinada(path).then(setUrl); }, [path]);
  return url ? <Image source={{ uri: url }} style={{ width: 96, height: 96, borderRadius: 10 }} /> : <View style={{ width: 96, height: 96, borderRadius: 10, backgroundColor: '#8884' }} />;
}

export function Midias({ osId, midias, editavel }: { osId: string; midias: any[]; editavel: boolean }) {
  const { midia } = useOsMutations(); const [erro, setErro] = useState<string | null>(null);
  async function adicionar(fase: 'antes' | 'depois', camera: boolean) {
    setErro(null);
    try {
      if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return setErro('Permita o uso da câmera para tirar fotos.'); }
      const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.6 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.6 });
      if (r.canceled || !r.assets?.[0]) return;
      const a = r.assets[0]; await midia.mutateAsync({ os: osId, uri: a.uri, tipo: 'foto', fase, mime: a.mimeType ?? 'image/jpeg' });
    } catch (e: any) { setErro(e.message ?? 'Não foi possível adicionar a foto.'); }
  }
  const fases: ('antes' | 'depois')[] = ['antes', 'depois'];
  return (
    <View style={{ gap: 10 }}>
      {fases.map((f) => (
        <View key={f} style={{ gap: 6 }}>
          <Texto style={{ fontWeight: '700' }}>Fotos — {f === 'antes' ? 'antes' : 'depois'}</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{midias.filter((m) => m.fase === f && m.tipo === 'foto').map((m) => <Foto key={m.id} path={m.path} />)}</View>
          {editavel ? <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo={`Tirar foto (${f})`} variante="secundario" onPress={() => adicionar(f, true)} style={{ flex: 1, minHeight: 44 }} />
            <Botao titulo={`Galeria (${f})`} variante="secundario" onPress={() => adicionar(f, false)} carregando={midia.isPending} style={{ flex: 1, minHeight: 44 }} /></View> : null}
        </View>))}
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
