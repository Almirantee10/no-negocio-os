import React, { useState } from 'react';
import { Image, Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useTheme } from '../lib/useTheme';
import { msgLimiteFotos, useFotosUso, useOsMutations } from '../lib/queries/os';
import { COR_MOMENTO, FINALIDADES, MOMENTOS, cartoesKm, fotosDoAtendimento, grupoFinalidade, rotuloFinalidade, rotuloMomento, totalKm, type Finalidade, type Momento } from '../lib/fotosAtendimento';
import { Folha } from './Apontar';
import { Ampliar, useUrl } from './FotosFase';
import { PendentesDaOs } from './PendentesEnvio';
import { Botao, Campo, Chip, Erro, Texto } from './ui';

type Midia = { id: string; path: string; fase: string; tipo: string; legenda: string | null; criado_em: string; origem?: string; finalidade?: string | null };
const fmt = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '');
const kmTxt = (n: number | null) => (n == null ? '—' : `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`);

function Miniatura({ path, altura, onAmpliar }: { path: string | null; altura: number; onAmpliar?: (u: string) => void }) {
  const t = useTheme(); const url = useUrl(path ?? '');
  if (!path) return <View style={{ height: altura, borderRadius: 10, backgroundColor: t.border + '66', alignItems: 'center', justifyContent: 'center' }}><Ionicons name="camera-outline" size={26} color={t.muted} /></View>;
  return (
    <Pressable onPress={() => url && onAmpliar?.(url)} accessibilityRole="button" accessibilityLabel="Ampliar foto">
      {url ? <Image source={{ uri: url }} resizeMode="cover" style={{ width: '100%', height: altura, borderRadius: 10 }} /> : <View style={{ height: altura, borderRadius: 10, backgroundColor: '#8884' }} />}
    </Pressable>);
}

function CartaoKm({ lado, onAmpliar, testID }: { lado: ReturnType<typeof cartoesKm>[number]['ini']; onAmpliar: (u: string) => void; testID: string }) {
  const t = useTheme(); const ok = lado.estado === 'registrada';
  return (
    <View testID={testID} style={{ flex: 1, minWidth: 0, borderWidth: 1, borderColor: t.border, borderRadius: 14, overflow: 'hidden', backgroundColor: t.card }}>
      <Miniatura path={lado.path} altura={96} onAmpliar={onAmpliar} />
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

function CartaoFoto({ m, editavel, onAmpliar, onEditar }: { m: Midia; editavel: boolean; onAmpliar: (u: string) => void; onEditar: (m: Midia) => void }) {
  const t = useTheme(); const cor = COR_MOMENTO[m.fase] ?? COR_MOMENTO.antes; const fin = rotuloFinalidade(m.finalidade);
  return (
    <View testID={`foto-atend-${m.id}`} style={{ flexBasis: '48%', flexGrow: 1, minWidth: 140, borderWidth: 1, borderColor: t.border, borderRadius: 14, overflow: 'hidden', backgroundColor: t.card }}>
      <Miniatura path={m.path} altura={104} onAmpliar={onAmpliar} />
      <View style={{ padding: 10, gap: 6 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          <View style={{ backgroundColor: cor.fundo, borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: cor.texto, fontWeight: '700', fontSize: 12 }}>{rotuloMomento(m.fase)}</Text></View>
          {fin ? <View style={{ backgroundColor: t.border + '88', borderRadius: 999, paddingHorizontal: 9, paddingVertical: 3 }}><Text style={{ color: t.fg, fontWeight: '600', fontSize: 12 }}>{fin}</Text></View> : null}
        </View>
        {m.legenda ? <Text style={{ color: t.fg, fontSize: 13 }} numberOfLines={3}>{m.legenda}</Text> : null}
        <Text style={{ color: t.muted, fontSize: 11 }}>{fmt(m.criado_em)}</Text>
        {editavel ? <Pressable testID={`foto-editar-${m.id}`} accessibilityRole="button" onPress={() => onEditar(m)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}><Ionicons name="create-outline" size={16} color={t.primary} /><Text style={{ color: t.primary, fontWeight: '700', fontSize: 13 }}>Editar ou excluir</Text></Pressable> : null}
      </View>
    </View>);
}

type Form = { id?: string; uri?: string; mime?: string; path?: string; finalidade: Finalidade | null; momento: Momento; legenda: string };

function FormFoto({ osId, inicial, onFechar, cheio }: { osId: string; inicial: Form; onFechar: () => void; cheio: boolean }) {
  const { midia, classificarMidia, excluirMidia } = useOsMutations(); const [f, setF] = useState<Form>(inicial);
  const [erro, setErro] = useState<string | null>(null); const [salvando, setSalvando] = useState(false); const [excluir, setExcluir] = useState(false);
  const edicao = !!f.id; const url = useUrl(f.path ?? '');
  async function escolher(camera: boolean) {
    setErro(null);
    try {
      if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return setErro('Permita o uso da câmera para tirar fotos.'); }
      const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (r.canceled || !r.assets?.[0]) return; const a = r.assets[0]; setF((x) => ({ ...x, uri: a.uri, mime: a.mimeType ?? 'image/jpeg' }));
    } catch (e: any) { setErro(e.message ?? 'Não foi possível abrir a câmera ou a galeria.'); }
  }
  async function salvar() {
    setErro(null); if (!edicao && !f.uri) return setErro('Tire uma foto ou escolha uma imagem da galeria.');
    setSalvando(true);
    try {
      if (edicao) await classificarMidia.mutateAsync({ id: f.id!, fase: f.momento, finalidade: f.finalidade, legenda: f.legenda });
      else await midia.mutateAsync({ os: osId, uri: f.uri!, tipo: 'foto', fase: f.momento, mime: f.mime ?? 'image/jpeg', legenda: f.legenda, finalidade: f.finalidade });
      onFechar();
    } catch (e: any) { setErro(e.message ?? 'Não foi possível salvar a foto.'); } finally { setSalvando(false); }
  }
  async function remover() { setErro(null); setSalvando(true); try { await excluirMidia.mutateAsync({ id: f.id!, path: f.path! }); onFechar(); } catch (e: any) { setErro(e.message ?? 'Não foi possível excluir a foto.'); setSalvando(false); } }
  const previa = f.uri ?? url;
  return (
    <Folha titulo={edicao ? 'Editar foto do atendimento' : 'Adicionar foto do atendimento'} onFechar={onFechar} testID="form-foto-atendimento">
      {previa ? <Image source={{ uri: previa }} resizeMode="cover" style={{ width: '100%', height: 150, borderRadius: 12 }} /> : null}
      {!edicao ? <View style={{ flexDirection: 'row', gap: 8 }}>
        <Botao titulo="Tirar foto" icone="camera-outline" variante="secundario" onPress={() => escolher(true)} style={{ flex: 1 }} testID="foto-form-camera" />
        <Botao titulo="Galeria" icone="images-outline" variante="secundario" onPress={() => escolher(false)} style={{ flex: 1 }} testID="foto-form-galeria" />
      </View> : null}
      <View style={{ gap: 6 }}><Texto style={{ fontWeight: '700' }}>Finalidade</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FINALIDADES.map((x) => <Chip key={x.id} rotulo={x.rotulo} ativo={f.finalidade === x.id} testID={`finalidade-${x.id}`} onPress={() => setF((v) => ({ ...v, finalidade: x.id }))} />)}
          {edicao ? <Chip rotulo="Sem finalidade" ativo={f.finalidade === null} onPress={() => setF((v) => ({ ...v, finalidade: null }))} /> : null}</View></View>
      <View style={{ gap: 6 }}><Texto style={{ fontWeight: '700' }}>Momento</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{MOMENTOS.map((x) => <Chip key={x.id} rotulo={x.rotulo} ativo={f.momento === x.id} testID={`momento-${x.id}`} onPress={() => setF((v) => ({ ...v, momento: x.id }))} />)}</View></View>
      <Campo rotulo="Descrição (opcional)" value={f.legenda} onChangeText={(v) => setF((x) => ({ ...x, legenda: v }))} multiline testID="foto-legenda" />
      {!edicao && cheio ? <Erro mensagem="Limite de fotos desta O.S. atingido. Remova uma foto para anexar outra." /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo={edicao ? 'Salvar alterações' : 'Salvar foto'} onPress={() => void salvar()} carregando={salvando} desabilitado={!edicao && cheio} testID="foto-salvar" />
      {edicao ? (excluir
        ? <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Confirmar exclusão" onPress={() => void remover()} style={{ flex: 1 }} testID="foto-confirmar-excluir" /><Botao titulo="Cancelar" variante="secundario" onPress={() => setExcluir(false)} style={{ flex: 1 }} /></View>
        : <Botao titulo="Excluir foto" variante="secundario" onPress={() => setExcluir(true)} testID="foto-excluir" />) : null}
    </Folha>);
}

// Aba de fotos da O.S.: (1) fotos do deslocamento (KM) e (2) fotos do atendimento, em seções independentes.
export function AbaFotosOs({ osId, midias, deslocamentos, editavel, finalidadePadrao = null }: { osId: string; midias: Midia[]; deslocamentos: any[]; editavel: boolean; finalidadePadrao?: Finalidade | null }) {
  const t = useTheme(); const router = useRouter(); const uso = useFotosUso(osId).data; const cheio = !!uso && uso.usadas >= uso.limite;
  const [zoom, setZoom] = useState<string | null>(null); const [form, setForm] = useState<Form | null>(null);
  const km = cartoesKm(deslocamentos); const atend = fotosDoAtendimento(midias);
  const grupos: { id: string; titulo: string; lista: Midia[] }[] = [
    { id: 'diagnostico', titulo: 'Fotos do diagnóstico', lista: grupoFinalidade(atend, 'diagnostico') },
    { id: 'servico', titulo: 'Fotos do serviço realizado', lista: grupoFinalidade(atend, 'servico') },
    { id: 'outras', titulo: 'Outras fotos do atendimento', lista: grupoFinalidade(atend, null) },
  ].filter((g) => g.lista.length);
  const novo = () => setForm({ finalidade: finalidadePadrao, momento: 'antes', legenda: '' });
  const editar = (m: Midia) => setForm({ id: m.id, path: m.path, finalidade: (m.finalidade as Finalidade | null) ?? null, momento: (m.fase as Momento) ?? 'antes', legenda: m.legenda ?? '' });
  return (
    <View style={{ gap: 14 }} testID="aba-fotos">
      <PendentesDaOs osId={osId} />
      {uso ? <Texto muted testID="fotos-uso">Fotos do atendimento: {uso.usadas} de {uso.limite}. As fotos do KM não entram nessa conta.</Texto> : null}
      {cheio ? <View testID="fotos-limite" style={{ gap: 6 }}><Erro mensagem={msgLimiteFotos(uso!.limite, uso!.plano)} />{uso!.plano === 'pro' ? <Botao titulo="Conhecer o plano MASTER" variante="secundario" onPress={() => router.push('/assinatura')} style={{ minHeight: 44 }} /> : null}</View> : null}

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

      <View testID="fotos-atendimento" style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><Ionicons name="construct-outline" size={20} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Fotos do atendimento</Text></View>
        {!grupos.length ? <Texto muted testID="atendimento-vazio">Nenhuma foto do atendimento ainda.</Texto> : null}
        {grupos.map((g) => (
          <View key={g.id} style={{ gap: 8 }} testID={`grupo-${g.id}`}>
            <Texto style={{ fontWeight: '700' }}>{g.titulo} ({g.lista.length})</Texto>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{g.lista.map((m) => <CartaoFoto key={m.id} m={m} editavel={editavel} onAmpliar={setZoom} onEditar={editar} />)}</View>
          </View>))}
        {editavel ? <Botao titulo="Adicionar foto do atendimento" icone="camera-outline" variante="secundario" onPress={novo} testID="adicionar-foto-atendimento" /> : null}
      </View>
      {form ? <FormFoto key={form.id ?? 'novo'} osId={osId} inicial={form} onFechar={() => setForm(null)} cheio={cheio} /> : null}
      <Ampliar uri={zoom} onFechar={() => setZoom(null)} />
    </View>);
}

// Atalho para as etapas de diagnóstico e de serviços: abre o mesmo formulário já com a finalidade preenchida.
export function BotaoFotoAtendimento({ osId, finalidade, editavel }: { osId: string; finalidade: Finalidade; editavel: boolean }) {
  const uso = useFotosUso(osId).data; const cheio = !!uso && uso.usadas >= uso.limite; const [aberto, setAberto] = useState(false);
  if (!editavel) return null;
  return (<>
    <Botao titulo="Adicionar foto do atendimento" icone="camera-outline" variante="secundario" onPress={() => setAberto(true)} testID={`atalho-foto-${finalidade}`} />
    {aberto ? <FormFoto osId={osId} inicial={{ finalidade, momento: finalidade === 'diagnostico' ? 'antes' : 'depois', legenda: '' }} onFechar={() => setAberto(false)} cheio={cheio} /> : null}
  </>);
}
