import React, { useEffect, useRef, useState } from 'react';
import { Animated, Image, Modal, Platform, Pressable, ScrollView, Text, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { useSessao } from '../lib/queries/sessao';
import { useUrl } from './FotosFase';
import { Ionicons } from '@expo/vector-icons';
import { Botao, Campo, Cartao, Chip, Erro, Texto } from './ui';
import { useTheme } from '../lib/useTheme';
import { useLayout } from '../lib/useLayout';
import { formatBRL } from '../lib/money';
import { arred2, formatDuracaoCurta, horasDecimais, numeroBR, segDeHoraMinuto, valorKmRegistro, valorMaoObra } from '../lib/fluxo';
import { kmPercurso } from '../lib/fluxo';
import type { Apontamento, Deslocamento, Os } from '../lib/queries/os';
import { useOsMutations } from '../lib/queries/os';

const fmtKm = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
const fmtData = (v: string) => { const d = new Date(v); return Number.isNaN(d.getTime()) ? '' : d.toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); };
const txt = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));

// Janela de seleção: parte inferior no celular, pequena e centralizada no computador.
export function Folha({ titulo, onFechar, children, testID }: { titulo: string; onFechar: () => void; children: React.ReactNode; testID?: string }) {
  const t = useTheme(); const L = useLayout(); const desk = L.desktop && Platform.OS === 'web';
  return (
    <Modal transparent animationType={desk ? 'fade' : 'slide'} visible onRequestClose={onFechar}>
      <Pressable style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: desk ? 'center' : 'flex-end', alignItems: desk ? 'center' : 'stretch' }} onPress={onFechar} accessibilityLabel="Fechar janela" testID={testID ? `${testID}-fundo` : undefined}>
        <Pressable onPress={() => {}} testID={testID} style={{ backgroundColor: t.card, borderColor: t.border, borderWidth: 1, borderTopLeftRadius: 20, borderTopRightRadius: 20, borderBottomLeftRadius: desk ? 20 : 0, borderBottomRightRadius: desk ? 20 : 0, padding: 18, gap: 12, width: desk ? 440 : '100%', maxHeight: '90%' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
            <Text style={{ color: t.fg, fontSize: 18, fontWeight: '800' }}>{titulo}</Text>
            <Pressable onPress={onFechar} accessibilityRole="button" accessibilityLabel="Fechar" testID="folha-fechar" hitSlop={10}><Ionicons name="close" size={24} color={t.muted} /></Pressable>
          </View>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 12 }}>{children}</ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Opcao({ icone, titulo, texto, onPress, testID, play }: { icone: string; titulo: string; texto: string; onPress: () => void; testID: string; play?: boolean }) {
  const t = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={titulo} testID={testID} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, minHeight: 150, borderRadius: 16, borderWidth: 1, borderColor: t.border, backgroundColor: pressed ? t.border : 'transparent', transform: [{ scale: pressed ? 0.97 : 1 }] })}>
      <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: play ? '#15803D' : 'transparent', alignItems: 'center', justifyContent: 'center' }}><Ionicons name={icone as any} size={play ? 30 : 32} color={play ? '#fff' : t.fg} /></View>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16, textAlign: 'center' }}>{titulo}</Text><Text style={{ color: t.muted, fontSize: 13, textAlign: 'center' }}>{texto}</Text>
    </Pressable>
  );
}

// Foto do painel (câmera ou galeria) com pré-visualização; opcional, salvo se a empresa exigir.
export function FotoPainel({ rotulo, uri, onUri, obrigatoria, testID }: { rotulo: string; uri: string | null; onUri: (u: string | null, mime: string) => void; obrigatoria?: boolean; testID: string }) {
  const t = useTheme(); const [erro, setErro] = useState<string | null>(null);
  async function pegar(camera: boolean) {
    setErro(null);
    try {
      if (camera) { const p = await ImagePicker.requestCameraPermissionsAsync(); if (!p.granted) return setErro('Permita o uso da câmera para fotografar o painel.'); }
      const r = camera ? await ImagePicker.launchCameraAsync({ quality: 0.7 }) : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.7 });
      if (r.canceled || !r.assets?.length) return; onUri(r.assets[0].uri, r.assets[0].mimeType ?? 'image/jpeg');
    } catch (e: any) { setErro(e.message ?? 'Não foi possível adicionar a foto.'); }
  }
  return (
    <View style={{ gap: 8 }} testID={testID}>
      {uri ? <View style={{ gap: 6 }}><Image source={{ uri }} style={{ width: '100%', height: 140, borderRadius: 12 }} resizeMode="cover" /><Botao titulo="Remover foto" variante="secundario" onPress={() => onUri(null, '')} style={{ minHeight: 40 }} /></View> :
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <Pressable onPress={() => pegar(true)} accessibilityRole="button" accessibilityLabel={`Fotografar painel (${rotulo})`} testID={`${testID}-camera`} style={({ pressed }) => ({ flex: 2, alignItems: 'center', gap: 4, padding: 14, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name="camera-outline" size={26} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '800' }}>Fotografar painel do veículo</Text><Text style={{ color: t.muted, fontSize: 12 }}>Comprovante do {rotulo}{obrigatoria ? ' (obrigatório)' : ' (opcional)'}</Text>
          </Pressable>
          <Pressable onPress={() => pegar(false)} accessibilityRole="button" accessibilityLabel="Anexar da galeria" testID={`${testID}-galeria`} style={({ pressed }) => ({ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4, padding: 10, borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', borderColor: t.border, opacity: pressed ? 0.7 : 1 })}>
            <Ionicons name="images-outline" size={24} color={t.fg} /><Text style={{ color: t.fg, fontWeight: '700', fontSize: 12 }}>Galeria</Text>
          </Pressable>
        </View>}
      {erro ? <Erro mensagem={erro} /> : null}
    </View>
  );
}
function FotoSalva({ path, legenda }: { path: string; legenda: string }) { const u = useUrl(path); return u ? <View style={{ gap: 2 }}><Image source={{ uri: u }} style={{ width: 96, height: 72, borderRadius: 8 }} /><Text style={{ color: '#888', fontSize: 11 }}>{legenda}</Text></View> : null; }
function useAgoraKm(ativo: boolean) { const [n, setN] = useState(Date.now()); useEffect(() => { if (!ativo) return; const i = setInterval(() => setN(Date.now()), 1000); return () => clearInterval(i); }, [ativo]); return n; }

// Ponto laranja com pulsação suave (sem piscar).
export function PontoPendente({ tamanho = 10, testID }: { tamanho?: number; testID?: string }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => { const a = Animated.loop(Animated.sequence([Animated.timing(v, { toValue: 1, duration: 1100, useNativeDriver: Platform.OS !== 'web' }), Animated.timing(v, { toValue: 0, duration: 1100, useNativeDriver: Platform.OS !== 'web' })])); a.start(); return () => a.stop(); }, [v]);
  return <Animated.View testID={testID} accessibilityLabel="Pendente" style={{ width: tamanho, height: tamanho, borderRadius: tamanho / 2, backgroundColor: '#F59E0B', opacity: v.interpolate({ inputRange: [0, 1], outputRange: [1, 0.35] }), transform: [{ scale: v.interpolate({ inputRange: [0, 1], outputRange: [1, 1.25] }) }] }} />;
}

function LinhaResumo({ icone, titulo, sub, valor, testID }: { icone: string; titulo: string; sub: string; valor: string; testID?: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }} testID={testID}>
      <Ionicons name={icone as any} size={22} color={t.fg} />
      <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '800', fontSize: 17 }}>{titulo}</Text><Text style={{ color: t.muted, fontSize: 13 }} testID={testID ? `${testID}-sub` : undefined}>{sub}</Text></View>
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 18 }} testID={testID ? `${testID}-valor` : undefined}>{valor}</Text>
    </View>
  );
}

// ---------------------------------------------------------------- KM
type PassoKm = null | 'escolha' | 'auto' | 'total' | { final: string } | { editar: string };

export function PainelKm({ os, deslocamentos, empresaId, valorPadrao, travado }: { os: Os; deslocamentos: Deslocamento[]; empresaId: string; valorPadrao: number | null; travado?: boolean }) {
  const t = useTheme(); const m = useOsMutations(); const { empresa } = useSessao() as any; const fotoObrig = !!empresa?.km_foto_obrigatoria;
  const [foto, setFoto] = useState<{ uri: string; mime: string } | null>(null); const [enviando, setEnviando] = useState(false);
  const [passo, setPasso] = useState<PassoKm>(null); const [erro, setErro] = useState<string | null>(null);
  const [ki, setKi] = useState(''); const [kf, setKf] = useState(''); const [kt, setKt] = useState(''); const [vk, setVk] = useState(''); const [obs, setObs] = useState('');
  const [confExcluir, setConfExcluir] = useState<string | null>(null);
  const valorDe = (d: Deslocamento) => (d.valor_km != null ? Number(d.valor_km) : valorPadrao ?? 0);
  const concluidos = deslocamentos.filter((d) => d.km_total > 0);
  const totalKm = Math.round(concluidos.reduce((a, d) => a + Number(d.km_total), 0) * 10) / 10;
  const totalValor = arred2(concluidos.reduce((a, d) => a + valorKmRegistro(Number(d.km_total), valorDe(d)), 0));
  const pend = deslocamentos.find((d) => d.km_ini != null && d.km_fim == null); const agora = useAgoraKm(!!pend);
  const decorrido = (d: Deslocamento) => { const s = Math.max(0, Math.floor((agora - new Date(d.criado_em).getTime()) / 1000)); return `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; };
  const abrir = (p: PassoKm, d?: Deslocamento) => { setFoto(null); setErro(null); setKi(''); setKf(''); setKt(''); setObs(d?.obs ?? ''); setVk(txt(d ? d.valor_km ?? valorPadrao : valorPadrao)); if (d && typeof p === 'object' && p && 'editar' in p) { setKi(txt(d.km_ini)); setKf(txt(d.km_fim)); setKt(d.km_ini == null ? txt(d.km_total) : ''); } setPasso(p); };
  const fechar = () => setPasso(null);
  const valorNum = vk.trim() ? numeroBR(vk) : null;
  const garantirModo = async () => { if (os.modo_km === 'sem') await m.configKm.mutateAsync({ id: os.id, modo_km: 'inicial_final' }); };
  const base = { empresa_id: empresaId, os_id: os.id, veiculo: null as string | null };
  async function iniciarDesl() {
    setErro(null); const a = numeroBR(ki); if (a == null) return setErro('Informe o KM inicial.');
    if (vk.trim() && valorNum == null) return setErro('Valor por KM inválido.');
    if (fotoObrig && !foto) return setErro('A empresa exige a foto do painel com o KM inicial.');
    if (enviando || m.salvarDesl.isPending) return;
    setEnviando(true);
    try { const path = foto ? await m.fotoPainel.mutateAsync({ os: os.id, uri: foto.uri, mime: foto.mime }) : null; await garantirModo(); await m.salvarDesl.mutateAsync({ ...base, km_ini: a, km_fim: null, km_total: 0, valor_km: valorNum, obs: obs.trim() || null, foto_ini_path: path, foto_ini_em: path ? new Date().toISOString() : null }); fechar(); } catch (e: any) { setErro(e.message); } finally { setEnviando(false); }
  }
  async function finalizarDesl(d: Deslocamento) {
    setErro(null); const f = numeroBR(kf); if (f == null) return setErro('Informe o KM final.');
    const p = kmPercurso(Number(d.km_ini), f); if (p === null) return setErro('O KM final não pode ser menor que o KM inicial.');
    if (fotoObrig && !foto) return setErro('A empresa exige a foto do painel com o KM final.');
    if (enviando) return; setEnviando(true);
    try { const path = foto ? await m.fotoPainel.mutateAsync({ os: os.id, uri: foto.uri, mime: foto.mime }) : null; await m.salvarDesl.mutateAsync({ ...base, id: d.id, km_ini: d.km_ini, km_fim: f, km_total: p, valor_km: d.valor_km, ...(path ? { foto_fim_path: path, foto_fim_em: new Date().toISOString() } : {}) }); fechar(); } catch (e: any) { setErro(e.message); } finally { setEnviando(false); }
  }
  async function salvarTotal() {
    setErro(null); const k = numeroBR(kt); if (k == null || k <= 0) return setErro('Informe a quantidade de quilômetros percorridos.');
    if (vk.trim() && valorNum == null) return setErro('Valor por KM inválido.');
    try { await garantirModo(); await m.salvarDesl.mutateAsync({ ...base, km_ini: null, km_fim: null, km_total: k, valor_km: valorNum, obs: obs.trim() || null }); fechar(); } catch (e: any) { setErro(e.message); }
  }
  async function salvarEdicao(d: Deslocamento) {
    setErro(null); if (vk.trim() && valorNum == null) return setErro('Valor por KM inválido.');
    let ini: number | null = d.km_ini, fim: number | null = d.km_fim, tot = Number(d.km_total);
    if (d.km_ini != null) {
      ini = numeroBR(ki); if (ini == null) return setErro('Informe o KM inicial.');
      if (kf.trim()) { fim = numeroBR(kf); if (fim == null) return setErro('KM final inválido.'); const p = kmPercurso(ini, fim); if (p === null) return setErro('O KM final não pode ser menor que o KM inicial.'); tot = p; } else { fim = null; tot = 0; }
    } else { const k = numeroBR(kt); if (k == null || k <= 0) return setErro('Informe a quantidade de quilômetros.'); tot = k; }
    try { await m.salvarDesl.mutateAsync({ ...base, id: d.id, km_ini: ini, km_fim: fim, km_total: tot, valor_km: valorNum, obs: obs.trim() || null }); fechar(); } catch (e: any) { setErro(e.message); }
  }
  const alvo = typeof passo === 'object' && passo ? deslocamentos.find((d) => d.id === ('final' in passo ? passo.final : passo.editar)) : undefined;
  const preview = (km: number | null) => (km != null && km > 0 ? `${fmtKm(km)} × ${formatBRL(valorNum ?? valorPadrao ?? 0)} = ${formatBRL(valorKmRegistro(km, valorNum ?? valorPadrao ?? 0))}` : null);
  const campoValor = <Campo rotulo="Valor por KM (R$)" value={vk} onChangeText={setVk} keyboardType="decimal-pad" placeholder={valorPadrao == null ? 'Informe o valor' : undefined} testID="ap-valor-km" />;
  const campoObs = <Campo rotulo="Observação (opcional)" value={obs} onChangeText={setObs} testID="ap-obs" />;

  return (
    <Cartao testID="painel-km">
      <LinhaResumo icone="navigate-outline" titulo="KM e deslocamento" sub={`${fmtKm(totalKm)} registrados${deslocamentos.length ? ` · ${deslocamentos.length} deslocamento${deslocamentos.length > 1 ? 's' : ''}` : ''}`} valor={formatBRL(totalValor)} testID="km-resumo" />
      {pend ? <Pressable onPress={() => abrir({ final: pend.id })} testID="km-banner-pendente" accessibilityRole="button" style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#F59E0B', backgroundColor: '#F59E0B1A' }}>
        <PontoPendente /><View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '700' }}>Deslocamento em andamento</Text><Text style={{ color: t.muted, fontSize: 12 }} testID="km-decorrido">KM inicial {Number(pend.km_ini).toLocaleString('pt-BR')} · há {decorrido(pend)}</Text></View><Text style={{ color: '#B45309', fontWeight: '800' }}>Finalizar</Text>
      </Pressable> : null}
      {deslocamentos.map((d, i) => { const ab = d.km_ini != null && d.km_fim == null; const v = valorDe(d);
        return (
          <View key={d.id} testID={`desl-${i}`} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
              <Text style={{ color: t.fg, fontWeight: '700', flex: 1 }}>{d.km_ini != null ? `Deslocamento ${i + 1} · KM inicial ${Number(d.km_ini).toLocaleString('pt-BR')}` : `KM total · ${fmtKm(Number(d.km_total))}`}</Text>
              <Text style={{ color: ab ? '#B45309' : t.fg, fontWeight: '800' }}>{ab ? 'Aguardando KM final' : formatBRL(valorKmRegistro(Number(d.km_total), v))}</Text>
            </View>
            <Text style={{ color: t.muted, fontSize: 13 }}>{ab ? `Iniciado em ${fmtData(d.criado_em)} · ${formatBRL(v)}/km` : `${fmtKm(Number(d.km_total))} × ${formatBRL(v)}${d.km_ini != null ? ` · ${Number(d.km_ini).toLocaleString('pt-BR')} → ${Number(d.km_fim).toLocaleString('pt-BR')}` : ''}${d.obs ? ` · ${d.obs}` : ''}`}</Text>
            {d.foto_ini_path || d.foto_fim_path ? <View style={{ flexDirection: 'row', gap: 8 }}>{d.foto_ini_path ? <FotoSalva path={d.foto_ini_path} legenda={`KM inicial · ${d.foto_ini_em ? fmtData(d.foto_ini_em) : ''}`} /> : null}{d.foto_fim_path ? <FotoSalva path={d.foto_fim_path} legenda={`KM final · ${d.foto_fim_em ? fmtData(d.foto_fim_em) : ''}`} /> : null}</View> : null}
            {!travado ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
              {ab ? <Botao titulo="Finalizar deslocamento" icone="stop-circle-outline" onPress={() => abrir({ final: d.id })} style={{ flex: 2, minHeight: 44 }} testID="finalizar-desl" /> : null}
              <Botao titulo="Editar" icone="create-outline" variante="secundario" onPress={() => abrir({ editar: d.id }, d)} style={{ flex: 1, minHeight: 44 }} testID={`desl-editar-${i}`} />
              <Botao titulo={confExcluir === d.id ? 'Confirmar' : 'Remover'} variante="secundario" onPress={() => { if (confExcluir === d.id) { setConfExcluir(null); m.excluirDesl.mutate(d.id); } else setConfExcluir(d.id); }} style={{ flex: 1, minHeight: 44 }} testID={`desl-remover-${i}`} />
            </View> : null}
          </View>); })}
      {!travado ? <Botao titulo="+ Apontar KM" variante="secundario" onPress={() => abrir('escolha')} testID="apontar-km" /> : null}

      {passo === 'escolha' ? <Folha titulo="Apontar KM" onFechar={fechar} testID="folha-km">
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Opcao play icone="play" titulo="KM automático" texto="Inicial e final" onPress={() => abrir('auto')} testID="opt-km-auto" />
          <Opcao icone="keypad-outline" titulo="KM total" texto="Informar distância" onPress={() => abrir('total')} testID="opt-km-total" />
        </View>
      </Folha> : null}
      {passo === 'auto' ? <Folha titulo="KM automático" onFechar={fechar} testID="folha-km-auto">
        <Campo rotulo="KM inicial" value={ki} onChangeText={setKi} keyboardType="decimal-pad" testID="km-ini" />
        {campoValor}
        <FotoPainel rotulo="KM inicial" uri={foto?.uri ?? null} onUri={(u, mime) => setFoto(u ? { uri: u, mime } : null)} obrigatoria={fotoObrig} testID="foto-km-ini" />
        {campoObs}
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Iniciar deslocamento" icone="play-circle-outline" onPress={iniciarDesl} carregando={m.salvarDesl.isPending || enviando} testID="iniciar-desl" />
      </Folha> : null}
      {passo === 'total' ? <Folha titulo="KM total" onFechar={fechar} testID="folha-km-total">
        <Campo rotulo="Quilômetros percorridos" value={kt} onChangeText={setKt} keyboardType="decimal-pad" testID="km-total" />
        {campoValor}
        {numeroBR(kt) ? <Text style={{ color: t.fg, fontWeight: '800' }} testID="km-calculado">{preview(numeroBR(kt))}</Text> : null}
        {campoObs}
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Salvar apontamento" onPress={salvarTotal} carregando={m.salvarDesl.isPending} testID="salvar-km-total" />
      </Folha> : null}
      {typeof passo === 'object' && passo && 'final' in passo && alvo ? <Folha titulo="Finalizar deslocamento" onFechar={fechar} testID="folha-km-final">
        <Text style={{ color: t.muted }}>KM inicial {Number(alvo.km_ini).toLocaleString('pt-BR')} · iniciado em {fmtData(alvo.criado_em)} · {formatBRL(valorDe(alvo))}/km</Text>
        <Campo rotulo="KM final" value={kf} onChangeText={setKf} keyboardType="decimal-pad" testID="km-fim" />
        {(() => { const f = numeroBR(kf); const p = f != null ? kmPercurso(Number(alvo.km_ini), f) : null; return p != null ? <Text style={{ color: t.fg, fontWeight: '800' }} testID="km-calculado">Percorrido: {fmtKm(p)} · {formatBRL(valorKmRegistro(p, valorDe(alvo)))}</Text> : null; })()}
        <FotoPainel rotulo="KM final" uri={foto?.uri ?? null} onUri={(u, mime) => setFoto(u ? { uri: u, mime } : null)} obrigatoria={fotoObrig} testID="foto-km-fim" />
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Finalizar" icone="stop-circle-outline" onPress={() => finalizarDesl(alvo)} carregando={m.salvarDesl.isPending || enviando} testID="concluir-desl" />
      </Folha> : null}
      {typeof passo === 'object' && passo && 'editar' in passo && alvo ? <Folha titulo="Editar deslocamento" onFechar={fechar} testID="folha-km-editar">
        {alvo.km_ini != null ? <>
          <Campo rotulo="KM inicial" value={ki} onChangeText={setKi} keyboardType="decimal-pad" testID="km-ini" />
          <Campo rotulo="KM final" value={kf} onChangeText={setKf} keyboardType="decimal-pad" testID="km-fim" />
        </> : <Campo rotulo="Quilômetros percorridos" value={kt} onChangeText={setKt} keyboardType="decimal-pad" testID="km-total" />}
        {campoValor}{campoObs}
        <Text style={{ color: t.muted, fontSize: 12 }}>Alterar o valor vale só para este deslocamento e fica registrado no histórico.</Text>
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Salvar alterações" onPress={() => salvarEdicao(alvo)} carregando={m.salvarDesl.isPending} testID="salvar-desl-edicao" />
      </Folha> : null}
    </Cartao>
  );
}

// ---------------------------------------------------------------- Mão de obra
type PassoHoras = null | 'escolha' | 'auto' | 'total' | { editar: string };

export function PainelHoras({ os, apontamentos, totalSeg, valorHora, tecnico, rodando, travado, onIniciarAuto, cobrar, onAbrirRelogio }: {
  os: Os; apontamentos: Apontamento[]; totalSeg: number; valorHora: number | null; tecnico: string; rodando: boolean; travado?: boolean; cobrar: boolean;
  onIniciarAuto: () => Promise<void>; onAbrirRelogio: () => void;
}) {
  const t = useTheme(); const m = useOsMutations();
  const [passo, setPasso] = useState<PassoHoras>(null); const [erro, setErro] = useState<string | null>(null);
  const [h, setH] = useState(''); const [mi, setMi] = useState(''); const [vh, setVh] = useState(''); const [obs, setObs] = useState(''); const [conf, setConf] = useState<string | null>(null);
  const abrir = (p: PassoHoras, a?: Apontamento) => { setErro(null); setH(a ? String(Math.floor(a.trabalhado_seg / 3600)) : ''); setMi(a ? String(Math.floor((a.trabalhado_seg % 3600) / 60)) : ''); setObs(a?.obs ?? ''); setVh(txt(a ? a.valor_hora ?? valorHora : valorHora)); setPasso(p); };
  const fechar = () => setPasso(null);
  const valorNum = vh.trim() ? numeroBR(vh) : null;
  const valorDe = (a: Apontamento) => (a.valor_hora != null ? Number(a.valor_hora) : valorHora ?? 0);
  const somaApont = apontamentos.reduce((a, x) => a + x.trabalhado_seg, 0);
  const atualSeg = Math.max(0, totalSeg - somaApont);
  const totalValor = arred2(apontamentos.reduce((a, x) => a + valorMaoObra(x.trabalhado_seg, valorDe(x)), 0) + valorMaoObra(atualSeg, valorHora ?? 0));
  const seg = segDeHoraMinuto(h, mi);
  const prev = (s: number | null, v: number | null) => (s ? `${horasDecimais(s).toLocaleString('pt-BR')} h × ${formatBRL(v ?? 0)} = ${formatBRL(valorMaoObra(s, v ?? 0))}` : null);

  async function salvarTotal() {
    setErro(null); if (seg == null) return setErro('Informe horas e minutos válidos (minutos de 0 a 59).'); if (vh.trim() && valorNum == null) return setErro('Valor da hora inválido.');
    try { await m.apontarHoras.mutateAsync({ id: os.id, horas: Number(h || 0), minutos: Number(mi || 0), valor: valorNum, obs: obs.trim() }); fechar(); } catch (e: any) { setErro(e.message); }
  }
  const [iniciando, setIniciando] = useState(false);
  async function playAuto() { if (iniciando) return; setIniciando(true); fechar(); try { await onIniciarAuto(); } catch (e: any) { setErro(e.message); } finally { setIniciando(false); } }
  async function iniciarAuto() {
    setErro(null); if (vh.trim() && valorNum == null) return setErro('Valor da hora inválido.');
    try { if (valorNum != null && valorNum !== valorHora) await m.configKm.mutateAsync({ id: os.id, valor_hora: valorNum }); fechar(); await onIniciarAuto(); } catch (e: any) { setErro(e.message); }
  }
  async function salvarEdicao(a: Apontamento) {
    setErro(null); if (vh.trim() && valorNum == null) return setErro('Valor da hora inválido.');
    try { await m.editarApont.mutateAsync({ id: a.id, valor: valorNum, obs, ...(a.tipo === 'manual' ? { horas: Number(h || 0), minutos: Number(mi || 0) } : {}) }); fechar(); } catch (e: any) { setErro(e.message); }
  }
  const alvo = typeof passo === 'object' && passo ? apontamentos.find((a) => a.id === passo.editar) : undefined;
  const campoValor = <Campo rotulo="Valor da hora técnica (R$)" value={vh} onChangeText={setVh} keyboardType="decimal-pad" placeholder={valorHora == null ? 'Informe o valor' : undefined} testID="ap-valor-hora" />;
  const campoObs = <Campo rotulo="Observação (opcional)" value={obs} onChangeText={setObs} testID="ap-obs" />;

  return (
    <Cartao testID="painel-horas">
      <LinhaResumo icone="construct-outline" titulo="Mão de obra" sub={`${formatDuracaoCurta(totalSeg)} (${horasDecimais(totalSeg).toLocaleString('pt-BR')} h)${rodando ? ' · em andamento' : ''}`} valor={cobrar ? formatBRL(totalValor) : '—'} testID="horas-resumo" />
      {rodando ? <Pressable onPress={onAbrirRelogio} accessibilityRole="button" testID="horas-ativo" style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}><PontoPendente tamanho={8} /><Text style={{ flex: 1, color: t.muted, fontSize: 13 }}>Apontamento ativo: valor provisório até encerrar.</Text><Text style={{ color: t.primary, fontWeight: '800' }}>Abrir relógio</Text></Pressable> : null}
      {apontamentos.map((a, i) => (
        <View key={a.id} testID={`apont-${i}`} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 10, gap: 4 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
            <Text style={{ color: t.fg, fontWeight: '700', flex: 1 }}>{a.tipo === 'manual' ? 'Horas totais' : 'Apontamento automático'} · {formatDuracaoCurta(a.trabalhado_seg)}</Text>
            <Text style={{ color: t.fg, fontWeight: '800' }}>{formatBRL(valorMaoObra(a.trabalhado_seg, valorDe(a)))}</Text>
          </View>
          <Text style={{ color: t.muted, fontSize: 13 }}>{horasDecimais(a.trabalhado_seg).toLocaleString('pt-BR')} h × {formatBRL(valorDe(a))}{a.tipo === 'automatico' ? ` · ${fmtData(a.inicio)} → ${fmtData(a.fim)}` : ''}{a.obs ? ` · ${a.obs}` : ''}</Text>
          {!travado ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 4 }}>
            <Botao titulo="Editar" icone="create-outline" variante="secundario" onPress={() => abrir({ editar: a.id }, a)} style={{ flex: 1, minHeight: 44 }} testID={`apont-editar-${i}`} />
            <Botao titulo={conf === a.id ? 'Confirmar' : 'Remover'} variante="secundario" onPress={() => { if (conf === a.id) { setConf(null); m.excluirApont.mutate(a.id); } else setConf(a.id); }} style={{ flex: 1, minHeight: 44 }} testID={`apont-remover-${i}`} />
          </View> : null}
        </View>))}
      {!travado ? <Botao titulo="+ Apontar mão de obra" variante="secundario" onPress={() => abrir('escolha')} testID="apontar-horas" /> : null}

      {passo === 'escolha' ? <Folha titulo="Apontar mão de obra" onFechar={fechar} testID="folha-horas">
        {rodando ? <Text style={{ color: t.muted }} testID="horas-ja-ativo">Já existe um apontamento em andamento nesta O.S. Encerre-o para iniciar outro automático.</Text> : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          {rodando ? null : <Opcao play icone="play" titulo="Automático" texto="Iniciar cronômetro" onPress={playAuto} testID="opt-horas-auto" />}
          <Opcao icone="time-outline" titulo="Horas totais" texto="Informar duração" onPress={() => abrir('total')} testID="opt-horas-total" />
        </View>
      </Folha> : null}
      {passo === 'auto' ? <Folha titulo="Apontamento automático" onFechar={fechar} testID="folha-horas-auto">
        <Text style={{ color: t.fg }}>Técnico responsável: <Text style={{ fontWeight: '800' }}>{tecnico}</Text></Text>
        {campoValor}
        <Text style={{ color: t.muted, fontSize: 13 }}>O relógio continua contando mesmo com o app fechado e aparece flutuando nas outras telas.</Text>
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Iniciar apontamento" onPress={iniciarAuto} carregando={m.configKm.isPending} testID="iniciar-apontamento" />
      </Folha> : null}
      {passo === 'total' ? <Folha titulo="Horas totais" onFechar={fechar} testID="folha-horas-total">
        <Text style={{ color: t.fg }}>Técnico responsável: <Text style={{ fontWeight: '800' }}>{tecnico}</Text></Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Horas" value={h} onChangeText={setH} keyboardType="number-pad" testID="ap-horas" /></View>
          <View style={{ flex: 1 }}><Campo rotulo="Minutos" value={mi} onChangeText={setMi} keyboardType="number-pad" testID="ap-minutos" /></View>
        </View>
        {campoValor}
        {seg ? <Text style={{ color: t.fg, fontWeight: '800' }} testID="ap-calculado">{prev(seg, valorNum ?? valorHora)}</Text> : null}
        {campoObs}
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Salvar apontamento" onPress={salvarTotal} carregando={m.apontarHoras.isPending} testID="salvar-horas-total" />
      </Folha> : null}
      {alvo ? <Folha titulo="Editar apontamento" onFechar={fechar} testID="folha-horas-editar">
        {alvo.tipo === 'manual' ? <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Horas" value={h} onChangeText={setH} keyboardType="number-pad" testID="ap-horas" /></View>
          <View style={{ flex: 1 }}><Campo rotulo="Minutos" value={mi} onChangeText={setMi} keyboardType="number-pad" testID="ap-minutos" /></View>
        </View> : <Text style={{ color: t.muted }}>Os horários deste apontamento automático são corrigidos em “Corrigir início/término”. Aqui você altera o valor da hora e a observação.</Text>}
        {campoValor}{campoObs}
        <Text style={{ color: t.muted, fontSize: 12 }}>Alterar o valor vale só para este apontamento e fica registrado no histórico.</Text>
        {erro ? <Erro mensagem={erro} /> : null}
        <Botao titulo="Salvar alterações" onPress={() => salvarEdicao(alvo)} carregando={m.editarApont.isPending} testID="salvar-apont-edicao" />
      </Folha> : null}
    </Cartao>
  );
}
