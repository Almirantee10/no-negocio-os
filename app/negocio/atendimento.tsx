import React, { useState } from 'react';
import { View } from 'react-native';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { parseBRL } from '../../src/lib/money';
import { Botao, Cabecalho, Campo, Cartao, Chip, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';
import { Seletor } from '../../src/components/Seletor';
import { OPCOES_HORAS, OPCOES_KM } from '../../src/components/HorasKm';

export default function ConfigAtendimento() {
  const { empresa, pode, recarregar } = useSessao(); const e: any = empresa ?? {};
  const [modoH, setModoH] = useState<string>(e.modo_horas_padrao ?? 'automatico'); const [modoK, setModoK] = useState<string>(e.modo_km_padrao ?? 'sem');
  const [edit, setEdit] = useState<boolean>(e.permite_editar_horas ?? true); const [just, setJust] = useState<boolean>(e.exigir_justificativa ?? true);
  const [cobH, setCobH] = useState<boolean>(!!e.cobranca_hora_auto); const [cobK, setCobK] = useState<boolean>(!!e.cobranca_km_auto); const [fotos, setFotos] = useState<boolean>(!!e.fotos_obrigatorias); const [desp, setDesp] = useState<boolean>(!!e.usar_despesas); const [kmFoto, setKmFoto] = useState<boolean>(!!e.km_foto_obrigatoria);
  const [vh, setVh] = useState(e.valor_hora_padrao != null ? String(e.valor_hora_padrao).replace('.', ',') : ''); const [vk, setVk] = useState(e.valor_km_padrao != null ? String(e.valor_km_padrao).replace('.', ',') : '');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  if (!pode('config.editar')) return <Tela><Cabecalho titulo="Atendimento" /><Texto muted>Somente quem gerencia o negócio pode alterar estas preferências.</Texto></Tela>;
  async function salvar() {
    setErro(null); setOk(null);
    const h = vh.trim() ? parseBRL(vh) : null, k = vk.trim() ? parseBRL(vk) : null;
    if ((h !== null && !(h >= 0)) || (k !== null && !(k >= 0))) return setErro('Informe valores válidos.');
    if ((cobH && h === null) || (cobK && k === null)) return setErro('Para a cobrança automática, informe o valor da hora e/ou do km.');
    setSalvando(true);
    const { error } = await supabase.from('empresas').update({ modo_horas_padrao: modoH, modo_km_padrao: modoK, permite_editar_horas: edit, exigir_justificativa: just, cobranca_hora_auto: cobH, cobranca_km_auto: cobK, valor_hora_padrao: h, valor_km_padrao: k, fotos_obrigatorias: fotos, km_foto_obrigatoria: kmFoto, usar_despesas: desp }).eq('id', empresa!.id);
    setSalvando(false);
    if (error) return setErro('Não foi possível salvar as preferências.');
    await recarregar(); setOk('Preferências salvas.');
  }
  const tg = (rot: string, v: boolean, set: (b: boolean) => void) => <Chip rotulo={(v ? '✔ ' : '') + rot} ativo={v} onPress={() => set(!v)} />;
  return (
    <Tela>
      <Cabecalho titulo="Atendimento" />
      <Texto muted>Padrões aplicados às novas ordens de serviço. Cada O.S. pode escolher outra opção.</Texto>
      <Cartao>
        <Seletor rotulo="Controle de horas (padrão)" opcoes={OPCOES_HORAS} valor={modoH} onChange={(v) => v && setModoH(v)} testID="cfg-modo-horas" />
        <Seletor rotulo="Quilometragem (padrão)" opcoes={OPCOES_KM} valor={modoK} onChange={(v) => v && setModoK(v)} testID="cfg-modo-km" />
        <View style={{ flexDirection: 'row', gap: 8 }}>
          <View style={{ flex: 1 }}><Campo rotulo="Valor da hora técnica (R$)" value={vh} onChangeText={setVh} keyboardType="decimal-pad" testID="cfg-vh" /></View>
          <View style={{ flex: 1 }}><Campo rotulo="Valor por km (R$)" value={vk} onChangeText={setVk} keyboardType="decimal-pad" testID="cfg-vk" /></View>
        </View>
      </Cartao>
      <Cartao>
        <View style={{ gap: 8 }}>
          {tg('Cobrar mão de obra por hora trabalhada', cobH, setCobH)}
          {tg('Cobrar deslocamento por km percorrido', cobK, setCobK)}
          {tg('Exigir foto do painel (KM inicial e final)', kmFoto, setKmFoto)}
          {tg('Permitir editar horários', edit, setEdit)}
          {tg('Exigir justificativa nas alterações', just, setJust)}
          {tg('Exigir fotos antes e depois para finalizar', fotos, setFotos)}
          {tg('Usar contas a pagar e despesas (opcional)', desp, setDesp)}
        </View>
        <Texto muted>Contas a pagar é opcional: desligado, nada muda no atendimento nem nos relatórios (o lucro considera só o custo de peças).</Texto>
      </Cartao>
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar preferências" onPress={salvar} carregando={salvando} testID="cfg-salvar" />
    </Tela>
  );
}
