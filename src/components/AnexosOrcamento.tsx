import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../lib/supabase';
import { useSessao } from '../lib/queries/sessao';
import { validarAnexo } from '../lib/aprovacao';
import { Botao, Erro, Sucesso, Texto } from './ui';

const EXT: Record<string, string> = { 'application/pdf': 'pdf', 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
// Comprovante do orçamento assinado em papel. Não conta como foto do serviço: tem limite próprio (5 por versão, 10 MB) e fica ligado à versão do orçamento.
export function AnexosOrcamento({ orcId, versao, editavel }: { orcId: string; versao: number; editavel: boolean }) {
  const { empresa } = useSessao() as any; const qc = useQueryClient(); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['orc-anexos', orcId], queryFn: async () => { const { data, error } = await supabase.from('orcamento_anexos').select('id,versao,path,mime,nome_original,tamanho,criado_em,enviado_por').eq('orcamento_id', orcId).order('criado_em', { ascending: false }); if (error) throw error; return data ?? []; } });
  const enviar = useMutation({ mutationFn: async (a: { uri: string; mime: string; nome: string; tamanho?: number | null }) => {
    const blob = await (await fetch(a.uri)).blob(); const mime = a.mime || blob.type; const tam = blob.size || a.tamanho || 0; const v = validarAnexo(mime, tam); if (v) throw new Error(v);
    const path = `${empresa.id}/orcamentos/${orcId}/anexo-${Date.now()}.${EXT[mime]}`;
    const up = await supabase.storage.from('midias').upload(path, blob, { contentType: mime }); if (up.error) throw new Error('Falha ao enviar o arquivo. Tente novamente.');
    const { error } = await supabase.rpc('orcamento_anexo_registrar', { p_orc: orcId, p_path: path, p_mime: mime, p_nome: a.nome, p_tamanho: tam });
    if (error) { await supabase.storage.from('midias').remove([path]); throw new Error(/Limite|10 MB|Envie uma foto/.test(error.message) ? error.message.replace(/^.*?: /, '') : 'Não foi possível registrar o documento.'); } },
    onSuccess: () => { setOk('Documento anexado.'); setErro(null); void qc.invalidateQueries({ queryKey: ['orc-anexos', orcId] }); void qc.invalidateQueries({ queryKey: ['orc-assin', orcId] }); }, onError: (e: any) => { setErro(e.message); setOk(null); } });
  async function foto(camera: boolean) {
    setErro(null); setOk(null);
    const r = camera ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8 });
    const a = !r.canceled ? r.assets[0] : null; if (a) enviar.mutate({ uri: a.uri, mime: a.mimeType ?? 'image/jpeg', nome: a.fileName ?? 'foto.jpg', tamanho: a.fileSize });
  }
  async function pdf() { setErro(null); setOk(null); const r = await DocumentPicker.getDocumentAsync({ type: ['application/pdf'], copyToCacheDirectory: true }); const a = !r.canceled ? r.assets[0] : null; if (a) enviar.mutate({ uri: a.uri, mime: a.mimeType ?? 'application/pdf', nome: a.name, tamanho: a.size }); }
  async function abrir(path: string) { const { data } = await supabase.storage.from('midias').createSignedUrl(path, 300); if (data?.signedUrl) await Linking.openURL(data.signedUrl); else setErro('Não foi possível abrir o documento.'); }
  const doc = (q.data ?? []).filter((x: any) => x.versao === versao);
  return (
    <View style={{ gap: 8 }} testID="anexos-orc">
      <Texto muted>Anexe o orçamento impresso e assinado (foto, imagem da galeria ou PDF). Até 5 documentos por versão, 10 MB cada.</Texto>
      {editavel ? <View style={{ gap: 8 }}>
        <Botao titulo="Tirar foto do documento" variante="secundario" icone="camera-outline" onPress={() => void foto(true)} carregando={enviar.isPending} testID="anexo-foto" />
        <Botao titulo="Escolher imagem da galeria" variante="secundario" icone="images-outline" onPress={() => void foto(false)} testID="anexo-galeria" />
        <Botao titulo="Anexar arquivo PDF" variante="secundario" icone="document-outline" onPress={() => void pdf()} testID="anexo-pdf" />
      </View> : null}
      {doc.map((x: any) => (
        <View key={x.id} style={{ gap: 4 }} testID="anexo-item">
          <Texto>{x.nome_original ?? 'Documento'} · {(x.tamanho / 1024).toFixed(0)} KB · {new Date(x.criado_em).toLocaleString('pt-BR')}</Texto>
          <Botao titulo="Visualizar / baixar" variante="secundario" icone="download-outline" onPress={() => void abrir(x.path)} />
        </View>))}
      {!doc.length && !q.isLoading ? <Texto muted>Nenhum documento anexado nesta versão.</Texto> : null}
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
    </View>
  );
}
