import React, { useState } from 'react';
import { Image, Text, View } from 'react-native';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { useOsMutations, type Deslocamento, type Os } from '../lib/queries/os';
import { numeroBR, kmPercurso } from '../lib/fluxo';
import { calcularDeslocamento, deslocamentoDeTrabalho } from '../lib/kmEtapas';
import { formatBRL } from '../lib/money';
import { useUrl } from './FotosFase';
import { FotoPainel } from './Apontar';
import { Botao, Campo, Cartao, Erro, Texto } from './ui';

const fmtKm = (n: number) => `${n.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} km`;
const txt = (n: number | null | undefined) => (n == null ? '' : String(n).replace('.', ','));
const fmtDH = (iso: string) => new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
function FotoRegistrada({ path, em, legenda }: { path: string; em: string | null; legenda: string }) {
  const t = useTheme(); const u = useUrl(path);
  return <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
    {u ? <Image source={{ uri: u }} style={{ width: 96, height: 72, borderRadius: 8 }} /> : <View style={{ width: 96, height: 72, borderRadius: 8, backgroundColor: '#8884' }} />}
    <View style={{ flex: 1 }}><Text style={{ color: t.fg, fontWeight: '700' }}>{legenda}</Text><Text style={{ color: t.muted, fontSize: 12 }}>{em ? `Registrada em ${fmtDH(em)}` : 'Foto registrada'}</Text><Text style={{ color: t.muted, fontSize: 12 }}>Use as opções abaixo para substituir.</Text></View>
  </View>;
}

type P = { os: Os; deslocamentos: Deslocamento[]; empresaId: string; valorPadrao: number | null; travado?: boolean; onContinuar: () => void; equipe?: boolean };

export function EtapaKmInicial(p: P) {
  const { deslocamentos, travado, onContinuar, equipe } = p; const t = useTheme();
  // Mais de um técnico: se já existe KM concluído e nenhum em aberto, mostra o que foi apontado e deixa começar um novo (sem sobrescrever o do colega).
  const concluidos = deslocamentos.filter((x) => x.km_ini != null && x.km_fim != null); const emAberto = deslocamentos.some((x) => x.km_ini != null && x.km_fim == null);
  const [modo, setModo] = useState<'resumo' | 'editar' | 'novo'>('resumo');
  if (equipe && !travado && modo === 'resumo' && concluidos.length && !emAberto) return (
    <Cartao testID="etapa-km-equipe">
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>KM já apontado nesta O.S.</Texto>
      {concluidos.map((x, i) => <View key={x.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text style={{ color: t.fg }}>{concluidos.length > 1 ? `Deslocamento ${i + 1}` : 'Deslocamento'}: {Number(x.km_ini).toLocaleString('pt-BR')} → {Number(x.km_fim).toLocaleString('pt-BR')} km</Text><Text style={{ color: t.fg, fontWeight: '800' }}>{fmtKm(Number(x.km_total))}</Text></View>)}
      <Texto muted style={{ fontSize: 13 }}>Se você também se deslocou, adicione o seu KM. Se não, é só seguir com a sua mão de obra.</Texto>
      <Botao titulo="Adicionar meu KM" onPress={() => setModo('novo')} testID="km-adicionar-novo" />
      <Botao titulo="Não preciso apontar KM" variante="secundario" onPress={onContinuar} testID="km-nao-apontar" />
      <Botao titulo="Editar o último KM" variante="secundario" onPress={() => setModo('editar')} testID="km-editar-ultimo" />
    </Cartao>);
  return modo === 'resumo' || !equipe ? <FormKmInicial {...p} novo={false} /> : <FormKmInicial {...p} novo={modo === 'novo'} onContinuar={() => { setModo('resumo'); onContinuar(); }} />;
}

function FormKmInicial({ os, deslocamentos, empresaId, valorPadrao, travado, onContinuar, novo }: P & { novo: boolean }) {
  const m = useOsMutations(); const { empresa } = useSessao() as any; const fotoObrig = !!empresa?.km_foto_obrigatoria;
  const d = novo ? null : deslocamentoDeTrabalho(deslocamentos);
  const [ki, setKi] = useState(d?.km_ini != null ? txt(d.km_ini) : ''); const [foto, setFoto] = useState<{ uri: string; mime: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  async function salvar() {
    setErro(null); const a = numeroBR(ki); if (a == null) return setErro('Informe o KM inicial.');
    if (fotoObrig && !foto && !d?.foto_ini_path) return setErro('A empresa exige a foto do painel com o KM inicial.');
    if (salvando) return; setSalvando(true);
    try {
      const path = foto ? await m.fotoPainel.mutateAsync({ os: os.id, uri: foto.uri, mime: foto.mime }) : null;
      const fotoCampos = path ? { foto_ini_path: path, foto_ini_em: new Date().toISOString() } : {};
      if (os.modo_km === 'sem') await m.configKm.mutateAsync({ id: os.id, modo_km: 'inicial_final' });
      const base = { empresa_id: empresaId, os_id: os.id, veiculo: null as string | null };
      if (d) {
        let tot = Number(d.km_total);
        if (d.km_fim != null) { const p = kmPercurso(a, Number(d.km_fim)); if (p === null) { setSalvando(false); return setErro('O KM inicial não pode ser maior que o KM final já registrado.'); } tot = p; }
        await m.salvarDesl.mutateAsync({ ...base, id: d.id, km_ini: a, km_fim: d.km_fim, km_total: tot, valor_km: d.valor_km, ...fotoCampos });
      } else await m.salvarDesl.mutateAsync({ ...base, km_ini: a, km_fim: null, km_total: 0, valor_km: null, ...fotoCampos });
      setFoto(null); onContinuar();
    } catch (e: any) { setErro(e.message ?? 'Não foi possível salvar o KM inicial.'); } finally { setSalvando(false); }
  }
  return (
    <Cartao testID="etapa-km-inicial">
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>KM inicial</Texto>
      <Campo rotulo="Quilometragem inicial" value={ki} onChangeText={setKi} keyboardType="decimal-pad" editable={!travado} testID="km-ini" />
      {d?.foto_ini_path ? <FotoRegistrada path={d.foto_ini_path} em={d.foto_ini_em} legenda="Odômetro inicial" /> : null}
      {!travado ? <FotoPainel rotulo={d?.foto_ini_path ? 'Substituir foto do odômetro' : 'Foto do odômetro'} uri={foto?.uri ?? null} onUri={(u, mime) => setFoto(u ? { uri: u, mime } : null)} obrigatoria={fotoObrig && !d?.foto_ini_path} testID="foto-km-ini" /> : null}
      <Texto muted style={{ fontSize: 13 }}>A foto vai automaticamente para “Antes” na aba Fotos. O KM final é pedido mais adiante, depois do atendimento.</Texto>
      {erro ? <Erro mensagem={erro} /> : null}
      {!travado ? <Botao titulo="Salvar e continuar" onPress={() => void salvar()} carregando={salvando} testID="salvar-km-inicial" /> : null}
    </Cartao>
  );
}

export function EtapaKmFinal({ os, deslocamentos, empresaId, valorPadrao, travado, onContinuar, onIrInicial }: P & { onIrInicial: () => void }) {
  const m = useOsMutations(); const { empresa } = useSessao() as any; const fotoObrig = !!empresa?.km_foto_obrigatoria;
  const d = deslocamentoDeTrabalho(deslocamentos);
  const [kf, setKf] = useState(d?.km_fim != null ? txt(d.km_fim) : ''); const [foto, setFoto] = useState<{ uri: string; mime: string } | null>(null);
  const [erro, setErro] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  if (!d) return (
    <Cartao testID="etapa-km-final"><Texto style={{ fontWeight: '800', fontSize: 18 }}>KM final</Texto>
      <Texto muted>Registre primeiro o KM inicial para informar o KM final.</Texto>
      <Botao titulo="Ir para KM inicial" variante="secundario" onPress={onIrInicial} testID="ir-km-inicial" />
    </Cartao>);
  const tarifa = d.valor_km != null ? Number(d.valor_km) : valorPadrao ?? 0; const kmI = Number(d.km_ini);
  const c = calcularDeslocamento(kmI, kf, tarifa);
  async function salvar() {
    setErro(null); if (c.erro) return setErro(c.erro); if (c.km == null) return setErro('Informe o KM final.');
    if (fotoObrig && !foto && !d!.foto_fim_path) return setErro('A empresa exige a foto do painel com o KM final.');
    if (salvando) return; setSalvando(true);
    try {
      const path = foto ? await m.fotoPainel.mutateAsync({ os: os.id, uri: foto.uri, mime: foto.mime }) : null;
      await m.salvarDesl.mutateAsync({ empresa_id: empresaId, os_id: os.id, veiculo: null, id: d!.id, km_ini: d!.km_ini, km_fim: numeroBR(kf), km_total: c.km, valor_km: d!.valor_km, ...(path ? { foto_fim_path: path, foto_fim_em: new Date().toISOString() } : {}) });
      setFoto(null); onContinuar();
    } catch (e: any) { setErro(e.message ?? 'Não foi possível salvar o KM final.'); } finally { setSalvando(false); }
  }
  const linha = (r: string, v: string, forte = false) => <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}><Texto muted={!forte} style={forte ? { fontWeight: '800' } : undefined}>{r}</Texto><Texto style={{ fontWeight: '800', fontSize: forte ? 20 : 16 }} testID={forte ? 'km-valor-total' : undefined}>{v}</Texto></View>;
  return (
    <Cartao testID="etapa-km-final">
      <Texto style={{ fontWeight: '800', fontSize: 18 }}>KM final</Texto>
      {linha('Quilometragem inicial', `${kmI.toLocaleString('pt-BR')} km`)}
      <Campo rotulo="Quilometragem final" value={kf} onChangeText={setKf} keyboardType="decimal-pad" editable={!travado} testID="km-fim" />
      {d.foto_fim_path ? <FotoRegistrada path={d.foto_fim_path} em={d.foto_fim_em} legenda="Odômetro final" /> : null}
      {!travado ? <FotoPainel rotulo={d.foto_fim_path ? 'Substituir foto do odômetro' : 'Foto do odômetro'} uri={foto?.uri ?? null} onUri={(u, mime) => setFoto(u ? { uri: u, mime } : null)} obrigatoria={fotoObrig && !d.foto_fim_path} testID="foto-km-fim" /> : null}
      {c.erro ? <Erro mensagem={c.erro} /> : null}
      {linha('Quilômetros percorridos', c.km != null ? fmtKm(c.km) : '—')}
      {linha('Valor por KM', formatBRL(tarifa))}
      {linha('Total do deslocamento', c.valor != null ? formatBRL(c.valor) : '—', true)}
      <Texto muted style={{ fontSize: 13 }}>A foto vai automaticamente para “Depois” na aba Fotos. Alterar o valor por KM recalcula o deslocamento.</Texto>
      {erro ? <Erro mensagem={erro} /> : null}
      {!travado ? <Botao titulo="Salvar e continuar" onPress={() => void salvar()} carregando={salvando} desabilitado={!!c.erro} testID="salvar-km-final" /> : null}
    </Cartao>
  );
}
