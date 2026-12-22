import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';
import { useOsMutations, type Deslocamento, type Os, type Pausa } from '../lib/queries/os';
import { useSessao } from '../lib/queries/sessao';
import { useTheme } from '../lib/useTheme';
import { formatDuracaoCurta, horasDecimais, kmPercurso, type ModoHoras, type ModoKm } from '../lib/fluxo';
import { formatBRL, parseBRL } from '../lib/money';
import { Botao, Campo, Cartao, Chip, Erro, Texto } from './ui';
import { Seletor } from './Seletor';


// Valor unitário (hora técnica / km): salva sozinho enquanto digita (e ao sair do campo ou da tela), então trocar de tópico não perde o valor.
export function CampoUnitario({ rotulo, salvo, onSalvar, testID }: { rotulo: string; salvo: number | null; onSalvar: (v: number | null) => void; testID: string }) {
  const fmt = (n: number | null) => (n != null ? String(n).replace('.', ',') : '');
  const [v, setV] = useState(fmt(salvo)); const sujo = useRef(false); const t = useRef<any>(null); const atual = useRef(v); const cb = useRef(onSalvar); cb.current = onSalvar;
  useEffect(() => { if (!sujo.current) { setV(fmt(salvo)); atual.current = fmt(salvo); } }, [salvo]);
  const enviar = () => { clearTimeout(t.current); if (!sujo.current) return; sujo.current = false; const x = atual.current.trim(); cb.current(x ? parseBRL(x) : null); };
  useEffect(() => () => enviar(), []); // ao sair da tela
  return <Campo rotulo={rotulo} value={v} keyboardType="decimal-pad" testID={testID}
    onChangeText={(x) => { setV(x); atual.current = x; sujo.current = true; clearTimeout(t.current); t.current = setTimeout(enviar, 600); }} onBlur={enviar} onEndEditing={enviar} />;
}

export const OPCOES_HORAS: { id: ModoHoras; rotulo: string; sub: string }[] = [
  { id: 'automatico', rotulo: 'Controle automático', sub: 'Iniciar, pausar, retomar e finalizar com cronômetro' },
  { id: 'manual_horarios', rotulo: 'Manual por horário', sub: 'Informar início, término e pausa' },
  { id: 'manual_total', rotulo: 'Manual por quantidade de horas', sub: 'Informar horas e minutos trabalhados' },
  { id: 'sem', rotulo: 'Sem controle de horas', sub: 'Não registrar horas nesta O.S.' },
];
export const OPCOES_KM: { id: ModoKm; rotulo: string; sub: string }[] = [
  { id: 'inicial_final', rotulo: 'KM inicial e final', sub: 'O sistema calcula a distância' },
  { id: 'total', rotulo: 'Total de km percorridos', sub: 'Informar direto a distância' },
  { id: 'sem', rotulo: 'Não registrar quilometragem', sub: '' },
];
const pad = (n: number) => String(n).padStart(2, '0');
export const paraTexto = (iso: string | null | undefined) => { if (!iso) return ''; const d = new Date(iso); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`; };
export const deTexto = (v: string) => { const d = new Date(v.trim().replace(' ', 'T')); return Number.isNaN(d.getTime()) ? null : d; };
export const fmtHoras = (seg: number) => `${formatDuracaoCurta(seg)} (${horasDecimais(seg).toLocaleString('pt-BR')} h)`;

// Entrada/edição das horas: por horário, por total ou sem controle. Edições de registros existentes exigem justificativa (conforme a empresa).
export function EditorHoras({ os, pausas, modoInicial, onFeito, onCancelar }: { os: Os; pausas: Pausa[]; modoInicial: ModoHoras; onFeito: () => void; onCancelar?: () => void }) {
  const m = useOsMutations(); const { empresa } = useSessao();
  const [modo, setModo] = useState<ModoHoras>(modoInicial);
  const [ini, setIni] = useState(paraTexto(os.iniciado_em)); const [fim, setFim] = useState(paraTexto(os.encerrado_em));
  const [pausaMin, setPausaMin] = useState(String(Math.round(os.pausa_total_seg / 60)));
  const baseSeg = os.horas_manual_seg ?? 0; const [h, setH] = useState(String(Math.floor(baseSeg / 3600))); const [mi, setMi] = useState(String(Math.floor((baseSeg % 3600) / 60)));
  const [just, setJust] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const teveRegistro = !!os.iniciado_em || os.horas_manual_seg != null;
  const exigeJust = teveRegistro && ((empresa as any)?.exigir_justificativa ?? true);
  const di = deTexto(ini), df = deTexto(fim); const pausaSeg = Math.max(0, Math.round((Number(pausaMin.replace(',', '.')) || 0) * 60));
  const totalHorarios = di && df && df > di ? Math.max(0, Math.floor((df.getTime() - di.getTime()) / 1000) - pausaSeg) : null;
  const totalManual = (Number(h) || 0) * 3600 + (Number(mi) || 0) * 60;

  async function salvar() {
    setErro(null);
    if (modo === 'manual_horarios' || (modo === 'automatico' && teveRegistro)) {
      if (!di) return setErro('Informe o início no formato AAAA-MM-DD HH:MM.');
      if (modo === 'manual_horarios' && !df) return setErro('Informe o término no formato AAAA-MM-DD HH:MM.');
      if (fim.trim() && !df) return setErro('Informe o término no formato AAAA-MM-DD HH:MM.');
      if (df && df <= di) return setErro('O término deve ser depois do início.');
      if (df && pausaSeg > (df.getTime() - di.getTime()) / 1000) return setErro('A pausa não pode ser maior que o período trabalhado.');
    }
    if (modo === 'manual_total') { if (!Number.isInteger(Number(h || 0)) || !Number.isInteger(Number(mi || 0)) || Number(mi) > 59 || totalManual <= 0) return setErro('Informe horas e minutos válidos (minutos de 0 a 59).'); }
    if (exigeJust && just.trim().length < 5) return setErro('Informe a justificativa da alteração (mínimo 5 caracteres).');
    try {
      await m.definirHoras.mutateAsync({ id: os.id, modo, justificativa: just,
        inicio: di && (modo === 'manual_horarios' || modo === 'automatico') ? di.toISOString() : null, fim: df && (modo === 'manual_horarios' || modo === 'automatico') ? df.toISOString() : null,
        pausaSeg: modo === 'manual_horarios' || (modo === 'automatico' && teveRegistro) ? pausaSeg : null, totalSeg: modo === 'manual_total' ? totalManual : null });
      onFeito();
    } catch (e: any) { setErro(e.message); }
  }
  return (
    <Cartao testID="editor-horas">
      <Seletor rotulo="Controle de horas" opcoes={OPCOES_HORAS} valor={modo} onChange={(v) => v && setModo(v as ModoHoras)} testID="sel-modo-horas" />
      {modo === 'manual_horarios' || (modo === 'automatico' && teveRegistro) ? <>
        <Campo rotulo="Início (AAAA-MM-DD HH:MM)" value={ini} onChangeText={setIni} testID="h-ini" />
        <Campo rotulo="Término (AAAA-MM-DD HH:MM)" value={fim} onChangeText={setFim} testID="h-fim" />
        <Campo rotulo="Tempo de pausa (minutos)" value={pausaMin} onChangeText={setPausaMin} keyboardType="number-pad" testID="h-pausa" />
        {totalHorarios !== null ? <Texto style={{ fontWeight: '800' }} testID="h-total">Total trabalhado: {fmtHoras(totalHorarios)}</Texto> : <Texto muted>O total aparece quando início e término forem válidos.</Texto>}
      </> : null}
      {modo === 'manual_total' ? <>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Horas" value={h} onChangeText={setH} keyboardType="number-pad" testID="h-horas" /></View>
          <View style={{ flex: 1 }}><Campo rotulo="Minutos" value={mi} onChangeText={setMi} keyboardType="number-pad" testID="h-minutos" /></View>
        </View>
        <Texto style={{ fontWeight: '800' }} testID="h-total">Total trabalhado: {fmtHoras(totalManual)}</Texto>
        {teveRegistro && os.iniciado_em ? <Texto muted>O valor manual passa a valer; o registro automático original fica guardado no histórico.</Texto> : null}
      </> : null}
      {modo === 'sem' ? <Texto muted>Nenhuma hora será registrada ou cobrada por hora nesta O.S. Os registros já feitos ficam preservados.</Texto> : null}
      {modo === 'automatico' && !teveRegistro ? <Texto muted>Use os botões Iniciar, Pausar, Retomar e Encerrar atendimento.</Texto> : null}
      {exigeJust && modo !== 'sem' ? <Campo rotulo="Justificativa (obrigatória)" value={just} onChangeText={setJust} multiline testID="h-just" /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {!(modo === 'automatico' && !teveRegistro) ? <View style={{ flexDirection: 'row', gap: 8 }}>
        {onCancelar ? <Botao titulo="Cancelar" variante="secundario" onPress={onCancelar} style={{ flex: 1 }} /> : null}
        <Botao titulo={modo === 'sem' ? 'Continuar sem controle de horas' : 'Salvar horas'} onPress={salvar} carregando={m.definirHoras.isPending} style={{ flex: 2 }} testID="h-salvar" />
      </View> : null}
    </Cartao>
  );
}

// Edição de uma pausa registrada (horários), com justificativa.
export function EditorPausa({ pausa, exigeJust, onFeito }: { pausa: Pausa; exigeJust: boolean; onFeito: () => void }) {
  const m = useOsMutations(); const [ini, setIni] = useState(paraTexto(pausa.inicio)); const [fim, setFim] = useState(paraTexto(pausa.fim)); const [just, setJust] = useState(''); const [erro, setErro] = useState<string | null>(null);
  async function salvar() {
    const a = deTexto(ini), b = deTexto(fim); if (!a || !b) return setErro('Informe os horários no formato AAAA-MM-DD HH:MM.'); if (b <= a) return setErro('O fim da pausa deve ser depois do início.');
    if (exigeJust && just.trim().length < 5) return setErro('Informe a justificativa da alteração (mínimo 5 caracteres).');
    try { await m.editarPausa.mutateAsync({ id: pausa.id, inicio: a.toISOString(), fim: b.toISOString(), justificativa: just }); onFeito(); } catch (e: any) { setErro(e.message); }
  }
  return (
    <View style={{ gap: 6 }}>
      <Campo rotulo="Início da pausa" value={ini} onChangeText={setIni} /><Campo rotulo="Fim da pausa" value={fim} onChangeText={setFim} />
      {exigeJust ? <Campo rotulo="Justificativa (obrigatória)" value={just} onChangeText={setJust} /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Salvar pausa" onPress={salvar} carregando={m.editarPausa.isPending} style={{ minHeight: 44 }} />
    </View>
  );
}

// Deslocamento e quilometragem (opcional) + cobrança automática por hora/km.
export function DeslocamentoKm({ os, deslocamentos, empresaId, travado }: { os: Os; deslocamentos: Deslocamento[]; empresaId: string; travado?: boolean }) {
  const t = useTheme(); const m = useOsMutations(); const { empresa } = useSessao() as any;
  const [edit, setEdit] = useState<string | 'novo' | null>(null);
  const [veic, setVeic] = useState(''); const [ki, setKi] = useState(''); const [kf, setKf] = useState(''); const [kt, setKt] = useState(''); const [erro, setErro] = useState<string | null>(null);
  const num = (v: string) => { const x = v.trim(); return Number(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(x) ? x.replace(/\./g, '').replace(',', '.') : x.replace(',', '.')); }; // 45.250 -> 45250 ; 45,5 e 180.5 -> decimais
  const modo = os.modo_km;
  const percorrido = modo === 'inicial_final' ? kmPercurso(num(ki), num(kf)) : modo === 'total' ? (Number.isFinite(num(kt)) && num(kt) >= 0 && kt.trim() ? num(kt) : null) : null;
  const total = Math.round(deslocamentos.reduce((a, d) => a + d.km_total, 0) * 10) / 10;
  const vkm = os.valor_km ?? empresa?.valor_km_padrao ?? null; const vh = os.valor_hora ?? empresa?.valor_hora_padrao ?? null;
  function abrir(d?: Deslocamento) { setErro(null); setEdit(d ? d.id : 'novo'); setVeic(d?.veiculo ?? ''); setKi(d?.km_ini != null ? String(d.km_ini).replace('.', ',') : ''); setKf(d?.km_fim != null ? String(d.km_fim).replace('.', ',') : ''); setKt(d && d.km_ini == null ? String(d.km_total).replace('.', ',') : ''); }
  async function salvar() {
    setErro(null);
    if (modo === 'inicial_final') {
      if (!ki.trim()) return setErro('Informe o KM inicial.');
      if (!Number.isFinite(num(ki)) || num(ki) < 0) return setErro('KM inicial inválido.');
      if (kf.trim() && num(kf) < num(ki)) return setErro('O KM final não pode ser menor que o KM inicial.');
      if (!kf.trim()) {
        try { await m.salvarDesl.mutateAsync({ id: edit && edit !== 'novo' ? edit : undefined, empresa_id: empresaId, os_id: os.id, veiculo: veic.trim() || null, km_ini: num(ki), km_fim: null, km_total: 0 }); setEdit(null); } catch (e: any) { setErro(e.message); }
        return;
      }
    }
    if (percorrido === null) return setErro(modo === 'total' ? 'Informe os quilômetros percorridos.' : 'Confira os valores de KM.');
    try {
      await m.salvarDesl.mutateAsync({ id: edit && edit !== 'novo' ? edit : undefined, empresa_id: empresaId, os_id: os.id, veiculo: veic.trim() || null,
        km_ini: modo === 'inicial_final' ? num(ki) : null, km_fim: modo === 'inicial_final' ? num(kf) : null, km_total: percorrido });
      setEdit(null);
    } catch (e: any) { setErro(e.message); }
  }
  const cobrarHoraEf = os.cobrar_hora ?? (os.orcamento_id ? false : (empresa?.cobranca_hora_auto ?? true));
  const cobrarKmEf = os.cobrar_km ?? (os.orcamento_id ? false : (empresa?.cobranca_km_auto ?? true));
  return (
    <Cartao testID="deslocamento-km">
      <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Deslocamento e quilometragem</Text>
      <Seletor rotulo="Quilometragem" opcoes={OPCOES_KM} valor={modo} onChange={(v) => v && m.configKm.mutate({ id: os.id, modo_km: v })} testID="sel-modo-km" />
      {modo !== 'sem' ? <>
        {deslocamentos.map((d) => (
          <View key={d.id} style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 8, gap: 2 }}>
            <Texto style={{ fontWeight: '700' }}>{d.veiculo ? `${d.veiculo} · ` : ''}{d.km_ini != null && d.km_fim == null ? `KM inicial ${d.km_ini.toLocaleString('pt-BR')} · aguardando KM final` : `${d.km_total.toLocaleString('pt-BR')} km`}{d.km_ini != null && d.km_fim != null ? ` (de ${d.km_ini.toLocaleString('pt-BR')} a ${d.km_fim!.toLocaleString('pt-BR')})` : ''}</Texto>
            {vkm ? <Texto muted>{formatBRL(d.km_total * Number(vkm))}</Texto> : null}
            {!travado ? <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Editar" variante="secundario" onPress={() => abrir(d)} style={{ minHeight: 40, flex: 1 }} /><Botao titulo="Remover" variante="secundario" onPress={() => m.excluirDesl.mutate(d.id)} style={{ minHeight: 40, flex: 1 }} /></View> : null}
          </View>))}
        {edit ? <View style={{ gap: 6, borderTopWidth: 1, borderTopColor: t.border, paddingTop: 8 }}>
          <Campo rotulo="Veículo utilizado (opcional)" value={veic} onChangeText={setVeic} testID="km-veiculo" />
          {modo === 'inicial_final' ? <View style={{ flexDirection: 'row', gap: 8 }}>
            <View style={{ flex: 1 }}><Campo rotulo="KM inicial" value={ki} onChangeText={setKi} keyboardType="decimal-pad" testID="km-ini" /></View>
            <View style={{ flex: 1 }}><Campo rotulo="KM final" value={kf} onChangeText={setKf} keyboardType="decimal-pad" testID="km-fim" /></View>
          </View> : <Campo rotulo="Quilômetros percorridos" value={kt} onChangeText={setKt} keyboardType="decimal-pad" testID="km-total" />}
          {percorrido !== null ? <Texto style={{ fontWeight: '800' }} testID="km-calculado">Percorrido: {percorrido.toLocaleString('pt-BR')} km{vkm ? ` · ${formatBRL(percorrido * Number(vkm))}` : ''}</Texto> : null}
          {erro ? <Erro mensagem={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setEdit(null)} style={{ flex: 1 }} /><Botao titulo="Salvar deslocamento" onPress={salvar} carregando={m.salvarDesl.isPending} style={{ flex: 2 }} testID="km-salvar" /></View>
        </View> : !travado ? <Botao titulo="+ Adicionar deslocamento" variante="secundario" onPress={() => abrir()} testID="km-add" /> : null}
        {deslocamentos.length ? <Texto style={{ fontWeight: '800' }} testID="km-soma">Total percorrido: {total.toLocaleString('pt-BR')} km{vkm ? ` · deslocamento ${formatBRL(total * Number(vkm))}` : ''}</Texto> : null}
      </> : null}
      <View style={{ borderTopWidth: 1, borderTopColor: t.border, paddingTop: 8, gap: 6 }}>
        <Text style={{ color: t.fg, fontWeight: '800', fontSize: 16 }}>Cobrança automática</Text>
        {os.orcamento_id ? <Texto muted>Esta O.S. veio de um orçamento: os valores aprovados só mudam se você ligar a cobrança abaixo.</Texto> : null}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><CampoUnitario rotulo="Valor da hora técnica (R$)" salvo={vh != null ? Number(vh) : null} testID="valor-hora" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_hora: x })} /></View>
          <View style={{ flex: 1 }}><CampoUnitario rotulo="Valor por km (R$)" salvo={vkm != null ? Number(vkm) : null} testID="valor-km" onSalvar={(x) => m.configKm.mutate({ id: os.id, valor_km: x })} /></View>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <Chip rotulo={cobrarHoraEf ? '✔ Cobrar por hora trabalhada' : 'Não cobrar por hora'} ativo={cobrarHoraEf} onPress={travado ? undefined : () => m.configKm.mutate({ id: os.id, cobrar_hora: !cobrarHoraEf })} />
          <Chip rotulo={cobrarKmEf ? '✔ Cobrar deslocamento por km' : 'Não cobrar deslocamento'} ativo={cobrarKmEf} onPress={travado ? undefined : () => m.configKm.mutate({ id: os.id, cobrar_km: !cobrarKmEf })} />
        </View>
      </View>
    </Cartao>
  );
}
