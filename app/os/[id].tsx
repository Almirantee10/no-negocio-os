import { apagarRascunho, lerRascunho, salvarRascunho } from '../../src/lib/rascunho';
import { RegistroAutoria } from '../../src/components/RegistroAutoria';
import { ContaDoDocumento } from '../../src/components/ContaDoDocumento';
import { LinhaDoTempoOs } from '../../src/components/LinhaDoTempoOs';
import { ResponsaveisOs } from '../../src/components/ResponsaveisOs';
import React, { useEffect, useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, View } from 'react-native';
import { useOs, useExcluirOs, useOsMutations } from '../../src/lib/queries/os';
import { useSessao } from '../../src/lib/queries/sessao';
import { supabase } from '../../src/lib/supabase';
import { useQueryClient } from '@tanstack/react-query';
import { camposFaltantes, proximosStatus, ROTULO_CAMPO, ROTULO_STATUS, type StatusOs } from '../../src/lib/os';
import { formatBRL, parseBRL, totalItens, ajusteFinal, type Item } from '../../src/lib/money';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { SeletorItens } from '../../src/components/SeletorItens';
import { AntesDepois } from '../../src/components/FotosFase';
import { Qualidade } from '../../src/components/Qualidade';
import { AcompanhamentoCliente } from '../../src/components/AcompanhamentoCliente';
import { Retirada } from '../../src/components/Retirada';
import { FluxoAtendimento, type Campos } from '../../src/components/FluxoAtendimento';
import { ROTULO_STATUS_FIN, statusFinDaConta } from '../../src/lib/kanban';
import { formatDuracao, formatDuracaoCurta, horasEfetivasSeg, kmTotal } from '../../src/lib/fluxo';
import { CartaoFinanceiroOs } from '../../src/components/CartaoFinanceiroOs';
import { nParcelas, precisaVenc, validarPagamento } from '../../src/lib/pagamento';
import { AcoesPdf } from '../../src/components/AcoesPdf';
import { Recolhivel } from '../../src/components/Recolhivel';
import { MenuAcoes } from '../../src/components/MenuAcoes';
import { BotaoExcluir } from '../../src/components/BotaoExcluir';
import { CabecalhoOs } from '../../src/components/CabecalhoOs';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

const hoje = () => new Date().toISOString().slice(0, 10);
const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : '—');

const FINALIZANDO = new Set<string>(); // evita finalizar duas vezes por toque duplo
export default function OsDetalhe() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data, isLoading, error, refetch } = useOs(id); const m = useOsMutations(); const excluirOs = useExcluirOs(); const { empresa, pode } = useSessao();
  const [campos, setCampos] = useState<Campos>({ diagnostico: '', servico: '', relatorio: '', recomendacoes: '', km: '', deslocamento_min: '', garantia_dias: '', condicoes_pagamento: '', defeito: '', pecas_trocadas: '', materiais_usados: '', obs_tecnicas: '', servicos_adicionais: '', obs_iniciais: '' });
  const [excluindo, setExcluindo] = useState(false); const [itens, setItensS] = useState<Item[]>([]); const [desconto, setDescontoS] = useState(''); const [negociado, setNegociadoS] = useState('');
  const [venc, setVencS] = useState(hoje()); const [parcelas, setParcelasS] = useState('1'); const [forma, setFormaS] = useState('pix'); const [condicao, setCondicaoS] = useState('a_vista'); const [obsPag, setObsPagS] = useState('');
  const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const [motivo, setMotivo] = useState(''); const [reabrindo, setReabrindo] = useState(false);
  const [sujo, setSujo] = useState(false); const [salvoEm, setSalvoEm] = useState<Date | null>(null); const [salvando, setSalvando] = useState(false);
  const editar = (p: Partial<Campos>) => { setCampos((c) => ({ ...c, ...p })); setSujo(true); };
  const setItens = (i: Item[]) => { setItensS(i); setSujo(true); };
  const setDesconto = (d: string) => { setDescontoS(d); setSujo(true); };
  const setVenc = (v: string) => { setVencS(v); setSujo(true); }; const setParcelas = (v: string) => { setParcelasS(v); setSujo(true); }; const setForma = (v: string) => { setFormaS(v); setSujo(true); }; const setCondicao = (v: string) => { setCondicaoS(v); setSujo(true); }; const setObsPag = (v: string) => { setObsPagS(v); setSujo(true); };
  const txt = (v: string) => (v.trim() ? v : null);
  const num = (v: string) => (v.trim() === '' ? null : parseBRL(v));
  const camposDb = () => ({ diagnostico: txt(campos.diagnostico), servico: txt(campos.servico), relatorio: txt(campos.relatorio), recomendacoes: txt(campos.recomendacoes), km: num(campos.km), deslocamento_min: campos.deslocamento_min.trim() ? Math.round(parseBRL(campos.deslocamento_min)) : null, garantia_dias: campos.garantia_dias.trim() ? Math.round(parseBRL(campos.garantia_dias)) : null, condicoes_pagamento: txt(campos.condicoes_pagamento), forma_pagamento: forma, condicao_pagamento: condicao, venc_pagamento: /^\d{4}-\d{2}-\d{2}$/.test(venc) ? venc : null, parcelas_pagamento: Math.min(24, Math.max(1, Math.round(Number(parcelas)) || 1)), obs_pagamento: txt(obsPag), defeito: txt(campos.defeito), pecas_trocadas: txt(campos.pecas_trocadas), materiais_usados: txt(campos.materiais_usados), obs_tecnicas: txt(campos.obs_tecnicas), servicos_adicionais: txt(campos.servicos_adicionais), obs_iniciais: txt(campos.obs_iniciais) });

  // Carrega os campos uma vez por O.S. (não sobrescreve o que o técnico está digitando).
  useEffect(() => {
    if (!data) return; const o = data.os;
    setCampos({ diagnostico: o.diagnostico ?? '', servico: o.servico ?? '', relatorio: o.relatorio ?? '', recomendacoes: o.recomendacoes ?? '', km: o.km != null ? String(o.km) : '', deslocamento_min: o.deslocamento_min != null ? String(o.deslocamento_min) : '', garantia_dias: o.garantia_dias != null ? String(o.garantia_dias) : '', condicoes_pagamento: o.condicoes_pagamento ?? '', defeito: o.defeito ?? '', pecas_trocadas: o.pecas_trocadas ?? '', materiais_usados: o.materiais_usados ?? '', obs_tecnicas: o.obs_tecnicas ?? '', servicos_adicionais: o.servicos_adicionais ?? '', obs_iniciais: o.obs_iniciais ?? '' });
    setDescontoS(Number(o.desconto) ? String(o.desconto).replace('.', ',') : ''); setNegociadoS((o as any).valor_negociado != null ? String((o as any).valor_negociado).replace('.', ',') : ''); setFormaS(o.forma_pagamento ?? 'pix'); setCondicaoS((o as any).condicao_pagamento ?? 'a_vista'); if ((o as any).venc_pagamento) setVencS((o as any).venc_pagamento); setParcelasS(String((o as any).parcelas_pagamento ?? 1)); setObsPagS((o as any).obs_pagamento ?? ''); setSujo(false);
    // Recupera rascunho local (falha de rede, app fechado antes de sincronizar).
    if (!['concluida', 'cancelada'].includes(o.status)) void lerRascunho(o.id).then((r) => { if (r?.campos) { setCampos((c) => ({ ...c, ...r.campos })); if (r.itens) setItensS(r.itens); if (r.desconto != null) setDescontoS(r.desconto); setSujo(true); } });
  }, [data?.os.id]);
  useEffect(() => {
    if (!data || sujo) return;
    setItensS(data.itens.map((i) => ({ tipo: i.tipo, descricao: i.descricao, qtd: Number(i.qtd), valor_unit: Number(i.valor_unit), custo_unit: Number(i.custo_unit), produto_id: i.produto_id })));
  }, [data?.os.id, data?.itens.length]);

  // Salvamento automático (1,2 s após a última alteração).
  const concluido = data ? ['concluida', 'cancelada'].includes(data.os.status) : true;
  useEffect(() => {
    if (!sujo || !data || concluido) return;
    void salvarRascunho(data.os.id, { campos, itens, desconto });
    const h = setTimeout(async () => {
      setSalvando(true);
      try {
        await m.atualizar.mutateAsync({ id: data.os.id, campos: camposDb() });
        { const a = ajusteFinal(itens, parseBRL(desconto), negociado.trim() ? parseBRL(negociado) : null); await m.itens.mutateAsync({ id: data.os.id, itens, desconto: a.desconto, acrescimo: a.acrescimo, valor_negociado: a.negociado }); }
        setSujo(false); setSalvoEm(new Date()); setErro(null); void apagarRascunho(data.os.id);
      } catch (e: any) { setErro(e.message); } finally { setSalvando(false); }
    }, 1200);
    return () => clearTimeout(h);
  }, [campos, itens, desconto, negociado, forma, condicao, venc, parcelas, obsPag, sujo]);

  if (isLoading) return <Tela><Cabecalho titulo="O.S." /><Carregando /></Tela>;
  if (error || !data) return <Tela><Cabecalho titulo="O.S." /><Erro mensagem="Não foi possível carregar a O.S." onTentar={() => refetch()} /></Tela>;
  const { os, midias, historico, conta, versoes, deslocamentos } = data; const final = os.status === 'concluida' || os.status === 'cancelada'; const t = (() => { const a = ajusteFinal(itens, parseBRL(desconto), negociado.trim() ? parseBRL(negociado) : null); const b = totalItens(itens, a.desconto); return { ...b, subtotal: a.subtotal, total: a.total, margem: a.total - b.custo }; })();
  const run = async (fn: () => Promise<unknown>, ok?: string) => { setErro(null); setMsg(null); try { await fn(); if (ok) setMsg(ok); } catch (e: any) { setErro(e.message); } };

  async function salvarAgora() {
    await m.atualizar.mutateAsync({ id: os.id, campos: camposDb() });
    { const a = ajusteFinal(itens, parseBRL(desconto), negociado.trim() ? parseBRL(negociado) : null); await m.itens.mutateAsync({ id: os.id, itens, desconto: a.desconto, acrescimo: a.acrescimo, valor_negociado: a.negociado }); }
    setSujo(false); void apagarRascunho(os.id);
  }

  const qc = useQueryClient();
  async function finalizar(ret?: { conferido: boolean }) {
    if (FINALIZANDO.has(os.id)) return; FINALIZANDO.add(os.id); try { await finalizarOs(ret); } finally { FINALIZANDO.delete(os.id); }
  }
  async function finalizarOs(ret?: { conferido: boolean }) {
    const obrig = empresa?.campos_obrigatorios_conclusao ?? [];
    const falta = camposFaltantes({ ...os, ...{ diagnostico: campos.diagnostico, servico: campos.servico, relatorio: campos.relatorio, recomendacoes: campos.recomendacoes, garantia_dias: campos.garantia_dias } }, obrig);
    if (falta.length) return setErro(`Preencha antes de finalizar: ${falta.map((k) => ROTULO_CAMPO[k] ?? k).join(', ')}.`);
    const ep = validarPagamento({ forma, condicao, venc, parcelas, obs: obsPag }); if (ep) return setErro(`${ep} (etapa Pagamento)`);
    const n = nParcelas({ forma, condicao, venc, parcelas, obs: obsPag }); const vencFin = precisaVenc(condicao) ? venc : hoje();
    await run(async () => {
      await m.atualizar.mutateAsync({ id: os.id, campos: camposDb() });
      { const a = ajusteFinal(itens, parseBRL(desconto), negociado.trim() ? parseBRL(negociado) : null); await m.itens.mutateAsync({ id: os.id, itens, desconto: a.desconto, acrescimo: a.acrescimo, valor_negociado: a.negociado }); }
      if (!proximosStatus(os.status).includes('concluida') && os.status !== 'concluida') await m.status.mutateAsync({ id: os.id, para: 'em_atendimento', iniciar: true });
      await m.finalizar.mutateAsync({ id: os.id, vencimento: vencFin, parcelas: n });
      // Assistência interna: finalizar já confirma a retirada, com o nome, CPF e assinatura da etapa Assinaturas (nada é pedido de novo).
      if (ret && (os as any).tipo_negocio === 'interna') {
        const o: any = os; const nomeResp = String(o.assinatura_cliente_nome ?? '').trim();
        // Idempotente: se a retirada já foi registrada (toque duplo, repetição de envio ou conexão instável), não é erro.
        const jaRegistrada = async () => { const { data: r } = await supabase.from('os_retirada').select('retirado_em').eq('os_id', os.id).maybeSingle(); return !!(r as any)?.retirado_em; };
        if (!(await jaRegistrada())) {
          const { error } = await supabase.from('os_retirada').update({ retirado_em: new Date().toISOString(), retirado_por_nome: nomeResp.length >= 2 ? nomeResp : 'Não informado', retirado_documento: o.assinatura_cliente_doc || null, estado_conferido: ret.conferido, assinatura_path: o.assinatura_cliente_path ?? null }).eq('os_id', os.id);
          if (error && !(await jaRegistrada())) {
            const motivo = /pronto/i.test(error.message) ? 'Marque o equipamento como pronto para retirada antes de finalizar.' : /confer/i.test(error.message) ? 'Confirme que o cliente conferiu o aparelho.' : /LOS80/.test(error.message) ? 'Sua assinatura não está ativa.' : error.message;
            throw new Error(`A O.S. foi finalizada, mas a retirada não foi registrada (${motivo}) Use "Confirmar retirada" abaixo.`);
          }
        }
        void qc.invalidateQueries({ queryKey: ['retirada', os.id] }); void qc.invalidateQueries({ queryKey: ['os'] });
      }
    }, ret ? 'Retirada confirmada e O.S. finalizada.' : 'O.S. finalizada e conta a receber gerada.');
  }

  return (
    <Tela>
      <Cabecalho compacto titulo={`O.S. #${os.numero}`} direita={<MenuAcoes itens={pode('os.ver_todas') && pode('os.editar') ? [{ rotulo: 'Excluir O.S.', perigo: true, onPress: () => setExcluindo(true) }] : []} />} />
      <CabecalhoOs os={os} conta={conta as any} tipo={(data as any).tipo} endereco={(data as any).endereco ? [(data as any).endereco.logradouro, (data as any).endereco.numero, (data as any).endereco.bairro, [(data as any).endereco.cidade, (data as any).endereco.uf].filter(Boolean).join('/')].filter(Boolean).join(', ') : null} />
      {final && (os.status === 'concluida' || conta) ? <CartaoFinanceiroOs os={os} conta={conta} total={t.total} podeEditar={pode('financeiro.editar')} /> : null}
      {(os as any).tipo_negocio === 'interna' && os.status !== 'cancelada' ? <AcompanhamentoCliente os={os as any} /> : null}
      {!final ? <>
        <ContaDoDocumento tabela="ordens_servico" id={os.id} atual={(os as any).dados_pagamento_id ?? null} />
        {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
        <FluxoAtendimento data={data} campos={campos} editar={editar} itens={itens} setItens={setItens} desconto={desconto} setDesconto={setDesconto} negociado={negociado} setNegociado={(v: string) => { setNegociadoS(v); setSujo(true); }}
          salvando={salvando} salvoEm={salvoEm} venc={venc} setVenc={setVenc} parcelas={parcelas} setParcelas={setParcelas} forma={forma} setForma={setForma} condicao={condicao} setCondicao={setCondicao} obsPag={obsPag} setObsPag={setObsPag}
          onFinalizar={finalizar} salvarAgora={salvarAgora} finalizando={m.finalizar.isPending} run={run} />
      </> : <>
        <Cartao testID="os-final-documento"><Titulo>{os.status === 'cancelada' ? 'O.S. cancelada' : 'O.S. finalizada'}</Titulo><Texto muted>Visualize, baixe, reimprima ou envie a O.S. quando precisar.</Texto>
          <AcoesPdf destaque rotuloVer="Visualizar O.S." tipo="os" id={os.id} rotulo={`Ordem de serviço #${os.numero} - ${empresa?.nome ?? ''}`} whatsapp={os.clientes.whatsapp} cliente={os.clientes.nome} numero={os.numero} empresa={empresa?.nome} /></Cartao>
        {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
        {os.usa_fluxo && os.modo_horas !== 'sem' ? <Cartao testID="resumo-horas-final"><Texto style={{ fontWeight: '700' }}>Atendimento</Texto>{os.modo_horas !== 'manual_total' ? <Texto muted>Início {fmt(os.iniciado_em)} · Término {fmt(os.encerrado_em)}</Texto> : null}{horasEfetivasSeg(os, Date.now()) != null ? <Texto>Tempo trabalhado: {formatDuracao(horasEfetivasSeg(os, Date.now())!)}{os.modo_horas !== 'manual_total' && os.pausa_total_seg ? ` · pausas ${formatDuracaoCurta(os.pausa_total_seg)}` : ''}</Texto> : null}{kmTotal(deslocamentos) > 0 && os.modo_km !== 'sem' ? <Texto muted>Quilometragem: {kmTotal(deslocamentos).toLocaleString('pt-BR')} km</Texto> : null}</Cartao> : null}
        <Titulo>Diagnóstico e execução</Titulo>
        {[['Defeito encontrado', campos.defeito], ['Diagnóstico técnico', campos.diagnostico], ['Serviço executado', campos.servico], ['Peças substituídas', campos.pecas_trocadas], ['Materiais utilizados', campos.materiais_usados], ['Observações técnicas', campos.obs_tecnicas], ['Recomendações', campos.recomendacoes], ['Serviços adicionais', campos.servicos_adicionais], ['Relatório técnico', campos.relatorio]].filter(([, v]) => v).map(([k, v]) => <Cartao key={k}><Texto muted>{k}</Texto><Texto>{v}</Texto></Cartao>)}
        <Titulo>Valores</Titulo>
        {itens.map((i, k) => <Cartao key={k}><Texto>{i.descricao}</Texto><Texto muted>{i.qtd} × {formatBRL(i.valor_unit)}</Texto></Cartao>)}
        <Cartao><Texto muted>Subtotal {formatBRL(t.subtotal)}</Texto><Texto style={{ fontWeight: '800', fontSize: 20 }}>Total {formatBRL(t.total)}</Texto>
          {pode('financeiro.ver') ? <Texto muted>Custo interno {formatBRL(t.custo)} · Margem estimada {formatBRL(t.margem)}</Texto> : null}</Cartao>
        <Titulo>Fotos antes e depois</Titulo>
        <AntesDepois midias={midias} />
        {os.status === 'concluida' && pode('os.concluir') && pode('os.editar') ? (reabrindo ? <Cartao testID="form-reabrir"><Texto style={{ fontWeight: '700' }}>Reabrir para correção</Texto><Texto muted>A versão atual fica guardada no histórico. As assinaturas serão limpas e será preciso assinar e finalizar de novo.</Texto>
          <Campo rotulo="Motivo da reabertura (obrigatório)" value={motivo} onChangeText={setMotivo} multiline testID="motivo-reabrir" />
          <View style={{ flexDirection: 'row', gap: 8 }}><Botao titulo="Cancelar" variante="secundario" onPress={() => setReabrindo(false)} style={{ flex: 1 }} /><Botao titulo="Confirmar reabertura" onPress={() => run(async () => { await m.reabrir.mutateAsync({ id: os.id, motivo }); setReabrindo(false); setMotivo(''); }, 'O.S. reaberta como nova versão. Corrija, assine novamente e finalize.')} carregando={m.reabrir.isPending} style={{ flex: 1 }} /></View></Cartao>
          : <Botao titulo="Reabrir para correção (nova versão)" variante="secundario" onPress={() => setReabrindo(true)} />) : null}
        {versoes.length ? <Cartao testID="versoes-anteriores"><Texto style={{ fontWeight: '700' }}>Versões anteriores</Texto>{versoes.map((v) => <Texto key={v.id} muted>Versão {v.versao} · guardada em {fmt(v.em)} — {v.motivo}</Texto>)}</Cartao> : null}
        <Texto muted>{os.assinatura_cliente_path ? '✔ Assinatura do cliente registrada' : 'Sem assinatura do cliente'} · {os.assinatura_tecnico_path ? '✔ Assinatura do técnico registrada' : 'Sem assinatura do técnico'}</Texto>
      </>}

      {os.status === 'concluida' && (os as any).tipo_negocio === 'interna' ? <Qualidade osId={os.id} /> : null}
      {os.status === 'concluida' && (os as any).tipo_negocio === 'interna' ? <Retirada os={os as any} saldo={conta ? (conta as any).parcelas.filter((x: any) => x.status !== 'cancelada').reduce((a: number, x: any) => a + Math.max(Number(x.valor) - Number(x.pago), 0), 0) : 0} /> : null}
      {final ? <Botao titulo="Voltar para ordens de serviço" variante="secundario" onPress={() => router.push('/os')} testID="voltar-os" /> : null}

      {pode('os.ver_todas') && pode('os.editar') && excluindo ? <BotaoExcluir inicial semBotao onCancelar={() => setExcluindo(false)} rotulo="Excluir O.S." aviso={`Excluir a O.S. #${os.numero}? Itens, fotos, assinaturas, agenda e conta a receber (sem recebimentos) serão apagados. Isso não pode ser desfeito.`} onExcluir={async () => { await excluirOs.mutateAsync(os.id); router.replace('/os'); }} /> : null}

      <Recolhivel titulo="Responsáveis" testID="responsaveis-recolhivel">
        <ResponsaveisOs os={os} participantes={(data as any).participantes ?? []} alteracoes={(data as any).alteracoes ?? []} />
      </Recolhivel>
      <Recolhivel titulo={`Histórico (${historico.length})`} testID="historico-os">
        <LinhaDoTempoOs historico={historico as any[]} alteracoes={(data as any).alteracoes ?? []} />
      </Recolhivel>
    </Tela>
  );
}
