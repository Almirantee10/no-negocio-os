import React, { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { useOs, useExcluirOs, useOsMutations } from '../../src/lib/queries/os';
import { useSessao } from '../../src/lib/queries/sessao';
import { camposFaltantes, proximosStatus, ROTULO_CAMPO, ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { formatBRL, parseBRL, totalItens, type Item } from '../../src/lib/money';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { SeletorItens } from '../../src/components/SeletorItens';
import { AssinaturaCanvas } from '../../src/components/AssinaturaCanvas';
import { Midias } from '../../src/components/Midias';
import { Recebimento, FORMAS } from '../../src/components/Recebimento';
import { AcoesPdf } from '../../src/components/AcoesPdf';
import { BotaoExcluir } from '../../src/components/BotaoExcluir';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const hoje = () => new Date().toISOString().slice(0, 10);
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

export default function OsDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useOs(id); const m = useOsMutations(); const excluirOs = useExcluirOs(); const { empresa, pode } = useSessao();
  const [campos, setCampos] = useState({ diagnostico: '', servico: '', relatorio: '', recomendacoes: '', km: '', deslocamento_min: '', garantia_dias: '', condicoes_pagamento: '' });
  const [itens, setItens] = useState<Item[]>([]); const [desconto, setDesconto] = useState('');
  const [venc, setVenc] = useState(hoje()); const [parcelas, setParcelas] = useState('1'); const [forma, setForma] = useState('pix');
  const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!data) return; const o = data.os;
    setCampos({ diagnostico: o.diagnostico ?? '', servico: o.servico ?? '', relatorio: o.relatorio ?? '', recomendacoes: o.recomendacoes ?? '', km: o.km != null ? String(o.km) : '', deslocamento_min: o.deslocamento_min != null ? String(o.deslocamento_min) : '', garantia_dias: o.garantia_dias != null ? String(o.garantia_dias) : '', condicoes_pagamento: o.condicoes_pagamento ?? '' });
    setItens(data.itens.map((i) => ({ tipo: i.tipo, descricao: i.descricao, qtd: Number(i.qtd), valor_unit: Number(i.valor_unit), custo_unit: Number(i.custo_unit), produto_id: i.produto_id })));
    setDesconto(Number(o.desconto) ? String(o.desconto).replace('.', ',') : ''); setForma(o.forma_pagamento ?? 'pix');
  }, [data?.os.id, data?.itens.length]);

  if (isLoading) return <Tela><Cabecalho titulo="O.S." /><Carregando /></Tela>;
  if (error || !data) return <Tela><Cabecalho titulo="O.S." /><Erro mensagem="Não foi possível carregar a O.S." onTentar={() => refetch()} /></Tela>;
  const { os, midias, historico, conta } = data; const final = os.status === 'concluida' || os.status === 'cancelada'; const t = totalItens(itens, parseBRL(desconto));
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setErro(null); setMsg(null); try { await fn(); if (ok) setMsg(ok); } catch (e: any) { setErro(e.message); } };
  const num = (s: string) => (s.trim() === '' ? null : parseBRL(s));

  const salvarCampos = () => run(() => m.atualizar.mutateAsync({ id: os.id, campos: { diagnostico: campos.diagnostico || null, servico: campos.servico || null, relatorio: campos.relatorio || null, recomendacoes: campos.recomendacoes || null, km: num(campos.km), deslocamento_min: campos.deslocamento_min.trim() ? Math.round(parseBRL(campos.deslocamento_min)) : null, garantia_dias: campos.garantia_dias.trim() ? Math.round(parseBRL(campos.garantia_dias)) : null, condicoes_pagamento: campos.condicoes_pagamento || null, forma_pagamento: forma } }), 'Dados salvos.');
  const mover = (para: StatusOs) => run(() => m.status.mutateAsync({ id: os.id, para, iniciar: ['em_atendimento', 'em_execucao'].includes(para) }), `Status: ${ROTULO_STATUS[para]}`);
  async function finalizar() {
    const obrig = empresa?.campos_obrigatorios_conclusao ?? [];
    const falta = camposFaltantes({ ...os, ...{ diagnostico: campos.diagnostico, servico: campos.servico, relatorio: campos.relatorio, recomendacoes: campos.recomendacoes, garantia_dias: campos.garantia_dias } }, obrig);
    if (falta.length) return setErro(`Preencha antes de finalizar: ${falta.map((k) => ROTULO_CAMPO[k] ?? k).join(', ')}.`);
    const n = Math.round(parseBRL(parcelas)); if (!(n >= 1 && n <= 24)) return setErro('Parcelas: informe de 1 a 24.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(venc)) return setErro('Vencimento deve estar no formato AAAA-MM-DD.');
    await run(async () => {
      await m.atualizar.mutateAsync({ id: os.id, campos: { diagnostico: campos.diagnostico || null, servico: campos.servico || null, relatorio: campos.relatorio || null, recomendacoes: campos.recomendacoes || null, garantia_dias: campos.garantia_dias.trim() ? Math.round(parseBRL(campos.garantia_dias)) : null, forma_pagamento: forma } });
      await m.itens.mutateAsync({ id: os.id, itens, desconto: parseBRL(desconto) });
      if (!proximosStatus(os.status).includes('concluida') && os.status !== 'concluida') await m.status.mutateAsync({ id: os.id, para: 'em_atendimento', iniciar: true });
      await m.finalizar.mutateAsync({ id: os.id, vencimento: venc, parcelas: n });
    }, 'O.S. finalizada e conta a receber gerada.');
  }

  return (
    <Tela>
      <Cabecalho titulo={`O.S. #${os.numero}`} />
      <Cartao>
        <Texto style={{ fontWeight: '700' }}>{os.clientes.nome}</Texto>
        <Texto muted>{ROTULO_STATUS[os.status]} · prioridade {os.prioridade}</Texto>
        {os.equipamentos ? <Texto muted>{os.equipamentos.nome} {os.equipamentos.marca ?? ''} {os.equipamentos.modelo ?? ''}</Texto> : null}
        {os.descricao ? <Texto>{os.descricao}</Texto> : null}
        {os.defeito ? <Texto muted>Defeito informado: {os.defeito}</Texto> : null}
        <Texto muted>Início: {fmt(os.iniciado_em)} · Fim: {fmt(os.finalizado_em)}</Texto>
        {os.clientes.whatsapp ? <Botao titulo="WhatsApp do cliente" variante="secundario" onPress={() => Linking.openURL(whatsappLink(os.clientes.whatsapp!))} style={{ minHeight: 44, marginTop: 6 }} /> : null}
      </Cartao>
      <AcoesPdf tipo="os" id={os.id} rotulo={`Ordem de serviço #${os.numero} - ${empresa?.nome ?? ''}`} whatsapp={os.clientes.whatsapp} />
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}

      {!final ? <><Titulo>Andamento</Titulo><View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {proximosStatus(os.status).filter((s) => s !== 'concluida').map((s) => <Chip key={s} rotulo={ROTULO_STATUS[s]} onPress={() => mover(s)} />)}</View></> : null}

      <Titulo>Diagnóstico e execução</Titulo>
      <Campo rotulo="Diagnóstico técnico" value={campos.diagnostico} onChangeText={(v) => setCampos({ ...campos, diagnostico: v })} multiline editable={!final} />
      <Campo rotulo="Serviço executado" value={campos.servico} onChangeText={(v) => setCampos({ ...campos, servico: v })} multiline editable={!final} />
      <Campo rotulo="Relatório técnico" value={campos.relatorio} onChangeText={(v) => setCampos({ ...campos, relatorio: v })} multiline editable={!final} testID="os-relatorio" />
      <Campo rotulo="Recomendações ao cliente" value={campos.recomendacoes} onChangeText={(v) => setCampos({ ...campos, recomendacoes: v })} multiline editable={!final} />
      <View style={{ flexDirection: 'row', gap: 8 }}>
        <View style={{ flex: 1 }}><Campo rotulo="Km rodados" value={campos.km} onChangeText={(v) => setCampos({ ...campos, km: v })} keyboardType="decimal-pad" editable={!final} /></View>
        <View style={{ flex: 1 }}><Campo rotulo="Deslocamento (min)" value={campos.deslocamento_min} onChangeText={(v) => setCampos({ ...campos, deslocamento_min: v })} keyboardType="number-pad" editable={!final} /></View>
      </View>
      <Campo rotulo="Garantia (dias)" value={campos.garantia_dias} onChangeText={(v) => setCampos({ ...campos, garantia_dias: v })} keyboardType="number-pad" editable={!final} />
      {!final ? <Botao titulo="Salvar dados" variante="secundario" onPress={salvarCampos} carregando={m.atualizar.isPending} /> : null}

      <Titulo>Valores</Titulo>
      {final ? itens.map((i, k) => <Cartao key={k}><Texto>{i.descricao}</Texto><Texto muted>{i.qtd} × {formatBRL(i.valor_unit)}</Texto></Cartao>) : <SeletorItens itens={itens} onChange={setItens} />}
      <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" editable={!final} />
      <Cartao><Texto muted>Subtotal {formatBRL(t.subtotal)}</Texto><Texto style={{ fontWeight: '800', fontSize: 20 }}>Total {formatBRL(t.total)}</Texto>
        {pode('financeiro.ver') ? <Texto muted>Custo interno {formatBRL(t.custo)} · Margem estimada {formatBRL(t.margem)}</Texto> : null}</Cartao>
      {!final ? <Botao titulo="Salvar itens e valores" variante="secundario" onPress={() => run(() => m.itens.mutateAsync({ id: os.id, itens, desconto: parseBRL(desconto) }), 'Itens salvos.')} carregando={m.itens.isPending} /> : null}

      <Titulo>Fotos</Titulo>
      <Midias osId={os.id} midias={midias} editavel={!final} />

      {!final ? <>
        <Titulo>Assinaturas</Titulo>
        <Texto muted>{os.assinatura_cliente_path ? '✔ Assinatura do cliente registrada' : 'Assinatura do cliente pendente'} · {os.assinatura_tecnico_path ? '✔ Assinatura do técnico registrada' : 'Assinatura do técnico pendente'}</Texto>
        <AssinaturaCanvas titulo="Assinatura do cliente" assinada={!!os.assinatura_cliente_path} carregando={m.assinatura.isPending} onSalvar={(svg) => run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'cliente', svg }), 'Assinatura do cliente salva.')} />
        <AssinaturaCanvas titulo="Assinatura do técnico" assinada={!!os.assinatura_tecnico_path} carregando={m.assinatura.isPending} onSalvar={(svg) => run(() => m.assinatura.mutateAsync({ os: os.id, quem: 'tecnico', svg }), 'Assinatura do técnico salva.')} />

        <Titulo>Finalizar atendimento</Titulo>
        <Texto muted>Revise os dados acima. Ao finalizar, a O.S. é concluída e a conta a receber é gerada.</Texto>
        <Campo rotulo="Primeiro vencimento (AAAA-MM-DD)" value={venc} onChangeText={setVenc} />
        <Campo rotulo="Número de parcelas" value={parcelas} onChangeText={setParcelas} keyboardType="number-pad" />
        <Texto style={{ fontWeight: '700' }}>Forma de pagamento prevista</Texto>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>{FORMAS.map(([i, n]) => <Chip key={i} rotulo={n} ativo={forma === i} onPress={() => setForma(i)} />)}</View>
        <Botao titulo="Finalizar O.S." onPress={finalizar} carregando={m.finalizar.isPending} />
      </> : null}

      {final && conta ? <><Titulo>Recebimento</Titulo><Recebimento conta={conta} pode={pode('financeiro.editar')} /></> : null}
      {final && !conta && os.status === 'concluida' ? <Texto muted>Sem conta a receber (valor total zero).</Texto> : null}

      {pode('os.ver_todas') && pode('os.editar') ? <BotaoExcluir rotulo="Excluir O.S." aviso={`Excluir a O.S. #${os.numero}? Itens, fotos, assinaturas, agenda e conta a receber (sem recebimentos) serão apagados. Isso não pode ser desfeito.`} onExcluir={async () => { await excluirOs.mutateAsync(os.id); router.replace('/os'); }} /> : null}

      <Titulo>Histórico</Titulo>
      {historico.map((h) => <Texto key={h.id} muted>{fmt(h.em)} · {ROTULO_STATUS[h.para_status as StatusOs]}{h.nota ? ` — ${h.nota}` : ''}</Texto>)}
    </Tela>
  );
}
