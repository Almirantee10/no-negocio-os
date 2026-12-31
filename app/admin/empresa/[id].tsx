import React, { useState } from 'react';
import { Linking, Platform, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useTheme } from '../../../src/lib/useTheme';
import { PERIODOS_RAPIDOS, TOM_STATUS, dataParaFim, diasDesde, etapaDe, ETAPAS, linkWhatsapp, relativo, rotuloStatus, statusAcesso, statusCobranca, validadeEm, type Linha } from '../../../src/lib/admin';
import { funcaoAdmin, pode, useAdminAcao, useAdminLinhas, useAdminPerm, useAdminRpc } from '../../../src/lib/queries/admin';
import { formatBRL } from '../../../src/lib/money';
import { PainelIntegracao } from '../../../src/components/admin/PainelIntegracao';
import { BotaoMini, Caixa, Estado, Janela, Opcoes, Pagina, Painel, Par, Retorno, Selo, GradeAuto, fData, fDataHora } from '../../../src/components/admin/ui';

type Acao = 'liberar' | 'cortesia' | 'prorrogar' | 'dias_extras' | 'bloquear' | 'reativar' | 'cancelar' | 'encerrar_teste' | 'vip' | 'desconto' | 'editar' | 'contato' | 'observacao' | 'comercial';
const TITULO: Record<Acao, string> = { liberar: 'Liberar acesso', cortesia: 'Conceder cortesia', prorrogar: 'Estender teste', dias_extras: 'Conceder dias adicionais', bloquear: 'Suspender acesso', reativar: 'Reativar assinatura', cancelar: 'Cancelar assinatura', encerrar_teste: 'Encerrar teste grátis', vip: 'Configurar Plano VIP', desconto: 'Aplicar desconto', editar: 'Editar dados cadastrais', contato: 'Registrar contato comercial', observacao: 'Nova observação interna', comercial: 'Acompanhamento comercial' };

export default function Ficha() {
  const t = useTheme(); const { id } = useLocalSearchParams<{ id: string }>(); const q = useAdminLinhas(); const perm = useAdminPerm(); const p = perm.data;
  const ficha = useAdminRpc<any>(`ficha-${id}`, 'admin_ficha', { p_empresa: id });
  const l = (q.data ?? []).find((x) => x.id === id);
  const [acao, setAcao] = useState<Acao | null>(null); const [msg, setMsg] = useState<{ ok?: string; erro?: string } | null>(null);
  const fin = pode(p, 'financeiro.ver'); const cont = pode(p, 'empresas.contato'); const ver = (c: string) => pode(p, c);
  const rodar = async (fn: () => Promise<any>, ok: string) => { setMsg(null); try { await fn(); setMsg({ ok }); setAcao(null); ficha.refetch(); } catch (e: any) { setMsg({ erro: e.message }); } };
  const redefinir = () => rodar(async () => { const r = await funcaoAdmin({ acao: 'reset_senha', empresa_id: id }); if (Platform.OS === 'web') (globalThis as any).prompt?.('Link de redefinição de senha (válido por tempo limitado). Copie e envie ao cliente:', r.link); else setMsg({ ok: r.link }); }, 'Link de redefinição gerado e registrado no histórico.');
  const cobranca = () => rodar(async () => { const r = await funcaoAdmin({ acao: 'cobranca', empresa_id: id }); if (r.url && Platform.OS === 'web') (globalThis as any).prompt?.('Link da cobrança. Copie e envie ao cliente:', r.url); }, 'Cobrança gerada e registrada no histórico.');
  if (q.isLoading) return <Pagina titulo="Empresa"><Estado carregando>{null}</Estado></Pagina>;
  if (!l) return <Pagina titulo="Empresa não encontrada"><BotaoMini titulo="Voltar para a lista" onPress={() => router.replace('/admin/empresas')} /></Pagina>;
  const rel = relativo(l); const wa = linkWhatsapp(l.whatsapp ?? l.telefone, `Olá ${l.proprietario ?? ''}, aqui é do NO NEGÓCIO O.S.`);
  const tempoUso = diasDesde(l.primeiro_acesso); const semAcesso = diasDesde(l.ultimo_acesso);
  return (
    <Pagina titulo={l.nome} sub={`ID ${l.codigo} · ${l.proprietario ?? 'sem proprietário'} · cadastrada em ${fData(l.criado_em)}`}
      acoes={<><BotaoMini titulo="Voltar" icone="arrow-back" onPress={() => (router.canGoBack() ? router.back() : router.replace('/admin/empresas'))} />
        {wa && cont ? <BotaoMini titulo="WhatsApp" icone="logo-whatsapp" onPress={() => Linking.openURL(wa)} testID="btn-whatsapp" /> : null}</>}>
      <Retorno msg={msg} />
      <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
        <Text style={{ color: t.muted }}>Acesso:</Text><Selo texto={statusAcesso(l)} tom={l.acesso === 'total' ? 'ok' : 'erro'} />
        <Text style={{ color: t.muted }}>Assinatura:</Text><Selo texto={rotuloStatus(l.status)} tom={TOM_STATUS[l.status] ?? 'neutro'} />
        <Text style={{ color: t.muted }}>Cobrança:</Text><Selo texto={statusCobranca(l)} tom="neutro" /></View>

      <Painel titulo="Ações">
        <View style={{ flexDirection: 'row', gap: 8, flexWrap: 'wrap' }}>
          {ver('acesso.gerenciar') ? <>
            <BotaoMini titulo="Liberar acesso" icone="lock-open-outline" onPress={() => setAcao('liberar')} testID="a-liberar" />
            <BotaoMini titulo="Cortesia" icone="gift-outline" onPress={() => setAcao('cortesia')} testID="a-cortesia" />
            {!l.contratada_em && ['em_teste', 'teste_expirado', 'aguardando_pagamento'].includes(l.status) ? <BotaoMini titulo="Estender teste" icone="timer-outline" onPress={() => setAcao('prorrogar')} testID="a-prorrogar" /> : null}
            <BotaoMini titulo="Dias adicionais" icone="add-circle-outline" onPress={() => setAcao('dias_extras')} testID="a-dias" />
            <BotaoMini titulo="Reativar" icone="refresh-outline" onPress={() => setAcao('reativar')} testID="a-reativar" />
            <BotaoMini titulo="Suspender" icone="pause-circle-outline" perigo onPress={() => setAcao('bloquear')} testID="a-bloquear" />
            <BotaoMini titulo="Cancelar assinatura" icone="close-circle-outline" perigo onPress={() => setAcao('cancelar')} testID="a-cancelar" />
            {['em_teste', 'aguardando_pagamento'].includes(l.status) && !l.contratada_em ? <BotaoMini titulo="Encerrar teste" icone="stop-circle-outline" perigo onPress={() => setAcao('encerrar_teste')} testID="a-encerrar-teste" /> : null}</> : null}
          {ver('planos.gerenciar') ? <BotaoMini titulo="Configurar Plano VIP" icone="diamond-outline" onPress={() => setAcao('vip')} testID="a-vip" /> : null}
          {ver('acesso.gerenciar') || ver('planos.gerenciar') ? <BotaoMini titulo="Desconto" icone="pricetag-outline" onPress={() => setAcao('desconto')} testID="a-desconto" /> : null}
          {ver('cobranca') ? <BotaoMini titulo="Gerar / reenviar cobrança" icone="receipt-outline" onPress={cobranca} testID="a-cobranca" /> : null}
          {ver('empresas.editar') ? <BotaoMini titulo="Editar cadastro" icone="create-outline" onPress={() => setAcao('editar')} testID="a-editar" /> : null}
          {ver('empresas.contato') || ver('suporte') ? <BotaoMini titulo="Enviar redefinição de senha" icone="key-outline" onPress={redefinir} testID="a-senha" /> : null}
          {ver('crm.gerenciar') ? <><BotaoMini titulo="Registrar contato" icone="call-outline" onPress={() => setAcao('contato')} testID="a-contato" /><BotaoMini titulo="Observação interna" icone="document-text-outline" onPress={() => setAcao('observacao')} testID="a-obs" /><BotaoMini titulo="Acompanhamento comercial" icone="trending-up-outline" onPress={() => setAcao('comercial')} testID="a-comercial" /></> : null}
        </View>
        <Text style={{ color: t.muted, fontSize: 12 }}>Toda ação exige motivo quando altera acesso e fica registrada com data e administrador. A senha do cliente nunca é exibida: só é possível gerar um link para ele criar uma nova.</Text>
      </Painel>

      <GradeAuto min={380}>
        <Painel titulo="Dados cadastrais">
          <Par r="Proprietário" v={l.proprietario} /><Par r="Nome fantasia" v={l.nome_fantasia} /><Par r="Razão social" v={l.razao_social} /><Par r="CPF/CNPJ" v={l.doc} /><Par r="E-mail" v={l.email} />
          <Par r="Telefone" v={cont ? l.telefone : 'Oculto para o seu perfil'} /><Par r="WhatsApp" v={cont ? l.whatsapp : 'Oculto para o seu perfil'} /><Par r="Cidade / UF" v={[l.cidade, l.uf].filter(Boolean).join(' / ')} />
          <Par r="Segmento" v={(l.segmento ?? []).join(', ')} /><Par r="Origem do cadastro" v={l.origem} /></Painel>
        <Painel titulo="Assinatura">
          <Par r="Plano" v={l.plano} />{fin ? <><Par r="Valor do plano" v={l.valor_mensal != null ? formatBRL(l.valor_mensal) : null} /><Par r="Desconto" v={l.desconto_pct ? `${l.desconto_pct}%${l.cupom ? ` (cupom ${l.cupom})` : ''}` : 'Sem desconto'} /><Par r="Valor efetivo" v={l.valor_efetivo != null ? formatBRL(l.valor_efetivo) : null} /></> : null}
          <Par r="Início do teste" v={fData(l.trial_inicio)} /><Par r="Fim do teste" v={fData(l.trial_fim)} /><Par r="Dias restantes" v={l.dias_restantes != null ? String(l.dias_restantes) : '—'} />
          <Par r="Contratada em" v={fData(l.contratada_em)} /><Par r="Próximo vencimento" v={fData(l.proximo_vencimento)} /><Par r="Situação do prazo" v={<Text style={{ color: t.fg }}>{rel.texto}</Text>} />
          {l.acesso_ate ? <Par r="Liberada até" v={fData(l.acesso_ate)} /> : l.status === 'cortesia' || l.status === 'liberada_manual' ? <Par r="Liberada até" v="Prazo indeterminado" /> : null}
          <Par r="Forma de pagamento" v={l.forma_pagamento} />{fin ? <><Par r="Último pagamento" v={fData(l.ultimo_pagamento)} /><Par r="Total pago" v={formatBRL(l.total_pago ?? 0)} /><Par r="Pendente" v={formatBRL(l.pendente ?? 0)} /><Par r="Dias em atraso" v={l.dias_atraso ?? 0} /></> : null}</Painel>
        <Painel titulo="Resumo de uso (sem acesso aos dados da empresa)">
          <Par r="Último acesso" v={l.ultimo_acesso ? fDataHora(l.ultimo_acesso) : 'Nunca acessou'} /><Par r="Dias sem acessar" v={semAcesso != null ? String(semAcesso) : '—'} /><Par r="Primeiro uso" v={fData(l.primeiro_acesso)} /><Par r="Tempo de uso" v={tempoUso != null ? `${tempoUso} dia(s)` : '—'} />
          <Par r="Usuários ativos" v={l.usuarios} /><Par r="Ações nos últimos 30 dias" v={l.acoes_30d} /><Par r="Ativada" v={l.ativada ? 'Sim, já cadastrou dados' : 'Não, ainda não usou'} /></Painel>
        <Painel titulo="Relacionamento comercial">
          <Par r="Etapa" v={ETAPAS.find((e) => e.id === etapaDe(l))?.rotulo} /><Par r="Responsável" v={l.responsavel_comercial} /><Par r="Último contato" v={fDataHora(l.ultimo_contato)} /><Par r="Próximo contato" v={fData(l.proximo_contato)} />
          <Par r="Interesse" v={l.interesse} /><Par r="Dificuldades" v={l.dificuldades} /><Par r="Motivo de não contratar" v={l.motivo_nao_contratacao} /><Par r="Motivo de cancelamento" v={l.motivo_cancelamento} /></Painel>
      </GradeAuto>

      {fin && (ficha.data?.pagamentos ?? []).length ? <Painel titulo="Pagamentos">
        {(ficha.data.pagamentos as any[]).map((pg) => <View key={pg.id} style={{ flexDirection: 'row', gap: 10, paddingVertical: 6, borderTopWidth: 1, borderTopColor: t.border, flexWrap: 'wrap' }}><Text style={{ color: t.fg, width: 100 }}>{fData(pg.vencimento)}</Text><Text style={{ color: t.fg, width: 100, fontWeight: '700' }}>{formatBRL(Number(pg.valor))}</Text><Text style={{ color: t.muted }}>{pg.forma ?? ''} · {pg.status}</Text></View>)}</Painel> : null}

      {fin ? <PainelIntegracao empresaId={String(id)} podeAgir={ver('cobranca')} /> : null}
      <Painel titulo="Histórico administrativo">
        <Estado carregando={ficha.isLoading} erro={ficha.error}>
          {(ficha.data?.historico ?? []).length === 0 ? <Text style={{ color: t.muted }}>Nenhum registro administrativo ainda.</Text> : (ficha.data.historico as any[]).map((h) => (
            <View key={h.id} testID="historico-item" style={{ borderTopWidth: 1, borderTopColor: t.border, paddingVertical: 8, gap: 2 }}><Text style={{ color: t.fg, fontSize: 14 }}>{h.descricao}</Text><Text style={{ color: t.muted, fontSize: 12 }}>{fDataHora(h.criado_em)} · {h.admin ?? 'sistema'} · {h.tipo}</Text></View>))}
        </Estado></Painel>

      {acao ? <FormAcao acao={acao} l={l} onFechar={() => setAcao(null)} onOk={(m) => { setMsg({ ok: m }); setAcao(null); ficha.refetch(); }} /> : null}
    </Pagina>
  );
}

function FormAcao({ acao, l, onFechar, onOk }: { acao: Acao; l: Linha; onFechar: () => void; onOk: (m: string) => void }) {
  const t = useTheme(); const acessoRpc = useAdminAcao('admin_acao_acesso'); const desc = useAdminAcao('admin_desconto'); const edit = useAdminAcao('admin_editar_empresa'); const crm = useAdminAcao('admin_crm_salvar'); const reg = useAdminAcao('admin_registrar');
  const [motivo, setMotivo] = useState(''); const [dias, setDias] = useState<number | null>(30); const [data, setData] = useState(''); const [texto, setTexto] = useState(''); const [pct, setPct] = useState(String(l.desconto_pct ?? 0)); const [erro, setErro] = useState('');
  const [prox, setProx] = useState(l.proximo_contato ?? ''); const [etapa, setEtapa] = useState<string>(l.etapa ?? ''); const [resp, setResp] = useState(l.responsavel_comercial ?? ''); const [interesse, setInteresse] = useState(l.interesse ?? ''); const [dific, setDific] = useState(l.dificuldades ?? '');
  const [mnc, setMnc] = useState(l.motivo_nao_contratacao ?? ''); const [mc, setMc] = useState(l.motivo_cancelamento ?? '');
  const [c, setC] = useState({ nome: l.nome, proprietario: l.proprietario ?? '', nome_fantasia: l.nome_fantasia ?? '', razao_social: l.razao_social ?? '', doc: l.doc ?? '', telefone: l.telefone ?? '', whatsapp: l.whatsapp ?? '', cidade: l.cidade ?? '', uf: l.uf ?? '', origem: l.origem ?? '' });
  const [conf, setConf] = useState(''); const sensivel = acao === 'bloquear' || acao === 'cancelar' || acao === 'encerrar_teste';
  const vipRpc = useAdminAcao('admin_vip_configurar'); const [vip, setVip] = useState({ valor: '', usuarios: '', fotos: '', vencimento: '', condicoes: '' }); const [vipSt, setVipSt] = useState<string>('');
  const periodoOk = acao === 'liberar' || acao === 'cortesia'; const usaDias = acao === 'prorrogar' || acao === 'dias_extras'; const [diasTxt, setDiasTxt] = useState('7');
  const enviar = async () => {
    setErro('');
    if (sensivel && conf.trim().toUpperCase() !== 'CONFIRMAR') return setErro('Ação sensível: digite CONFIRMAR para prosseguir.');
    try {
      if (acao === 'vip') {
        await vipRpc.mutateAsync({ p_empresa: l.id, p: { valor: vip.valor.replace(',', '.'), usuarios: vip.usuarios, fotos: vip.fotos, vencimento: vip.vencimento ? `${vip.vencimento}T23:59:59-03:00` : null, status: vipSt || null, condicoes: vip.condicoes } });
        onOk('Plano VIP configurado.');
      } else if (['liberar', 'cortesia', 'prorrogar', 'dias_extras', 'bloquear', 'reativar', 'cancelar', 'encerrar_teste'].includes(acao)) {
        if (acao === 'prorrogar' && !(Number.isInteger(Number(diasTxt)) && Number(diasTxt) >= 1 && Number(diasTxt) <= 365)) throw new Error('Informe de 1 a 365 dias.');
        const ate = periodoOk ? (data ? dataParaFim(data) : validadeEm(dias)) : null; if (periodoOk && data && !ate) throw new Error('Data inválida. Use AAAA-MM-DD.');
        await acessoRpc.mutateAsync({ p_empresa: l.id, p_tipo: acao, p_motivo: motivo, p_valido_ate: ate, p_dias: acao === 'prorrogar' ? Number(diasTxt) : usaDias ? dias : null });
        if (acao === 'cancelar') { try { await funcaoAdmin({ acao: 'cancelar_asaas', empresa_id: l.id }); } catch { /* sem cobrança recorrente a cancelar */ } }
        onOk(`${TITULO[acao]}: concluído.`);
      } else if (acao === 'desconto') { await desc.mutateAsync({ p_empresa: l.id, p_pct: Number(pct.replace(',', '.')), p_motivo: motivo }); onOk('Desconto aplicado.'); }
      else if (acao === 'editar') { await edit.mutateAsync({ p_empresa: l.id, p: c }); onOk('Dados cadastrais atualizados.'); }
      else if (acao === 'contato') { await reg.mutateAsync({ p_empresa: l.id, p_tipo: 'contato', p_texto: texto, p_proximo: prox || null }); onOk('Contato registrado.'); }
      else if (acao === 'observacao') { await reg.mutateAsync({ p_empresa: l.id, p_tipo: 'observacao', p_texto: texto, p_proximo: null }); onOk('Observação registrada.'); }
      else if (acao === 'comercial') { await crm.mutateAsync({ p_empresa: l.id, p: { etapa, responsavel: resp, interesse, dificuldades: dific, motivo_nao_contratacao: mnc, motivo_cancelamento: mc, proximo_contato: prox } }); onOk('Acompanhamento salvo.'); }
    } catch (e: any) { setErro(e.message); }
  };
  const ocupado = vipRpc.isPending || acessoRpc.isPending || desc.isPending || edit.isPending || crm.isPending || reg.isPending;
  const campo = (k: keyof typeof c, r: string) => <Caixa key={k} rotulo={r} valor={c[k]} onChange={(v) => setC((x) => ({ ...x, [k]: v }))} testID={`ed-${k}`} />;
  return (
    <Janela titulo={`${TITULO[acao]} — ${l.nome}`} aberto onFechar={onFechar}>
      {periodoOk ? <><Text style={{ color: t.muted, fontSize: 13 }}>Validade</Text>
        <Opcoes opcoes={PERIODOS_RAPIDOS.map((p) => ({ id: String(p.dias), rotulo: p.rotulo }))} valor={data ? null : String(dias)} onChange={(v) => { setData(''); setDias(v === 'null' ? null : Number(v)); }} />
        <Caixa rotulo="Ou escolha a data final (AAAA-MM-DD)" valor={data} onChange={setData} placeholder="2027-01-31" testID="f-data" /></> : null}
      {acao === 'prorrogar' ? <><Text style={{ color: t.muted, fontSize: 13 }}>Teste atual termina em: {l.trial_fim ? new Date(l.trial_fim).toLocaleDateString('pt-BR') : 'não definido'}. Os dias são somados a partir da data mais distante entre o fim atual e hoje.</Text>
        <Caixa rotulo="Estender por quantos dias? (1 a 365)" valor={diasTxt} onChange={(v) => setDiasTxt(v.replace(/\D/g, ''))} teclado="numeric" testID="f-dias-teste" />
        {Number(diasTxt) >= 1 ? <Text style={{ color: t.fg, fontWeight: '700' }}>Novo fim do teste: {new Date(Math.max(l.trial_fim ? new Date(l.trial_fim).getTime() : 0, Date.now()) + Number(diasTxt) * 86400000).toLocaleDateString('pt-BR')}</Text> : null}</> : null}
      {usaDias && acao !== 'prorrogar' ? <><Text style={{ color: t.muted, fontSize: 13 }}>Quantidade de dias</Text><Opcoes opcoes={PERIODOS_RAPIDOS.filter((p) => p.dias != null).map((p) => ({ id: String(p.dias), rotulo: p.rotulo }))} valor={String(dias)} onChange={(v) => setDias(Number(v))} /></> : null}
      {acao === 'desconto' ? <Caixa rotulo="Desconto (%)" valor={pct} onChange={setPct} teclado="decimal-pad" testID="f-pct" /> : null}
      {acao === 'encerrar_teste' ? <Text style={{ color: t.muted }}>O teste termina agora: a conta fica somente para consulta, os cronômetros abertos são encerrados com o tempo já registrado e nada é excluído.</Text> : null}
      {acao === 'vip' ? <><Text style={{ color: t.muted }}>Condições internas deste cliente. Não aparecem na página pública. Nada é ilimitado: informe os limites.</Text>
        <Caixa rotulo="Valor da mensalidade (R$)" valor={vip.valor} onChange={(v) => setVip((x) => ({ ...x, valor: v }))} teclado="decimal-pad" testID="vip-valor" />
        <Caixa rotulo="Limite de usuários ativos" valor={vip.usuarios} onChange={(v) => setVip((x) => ({ ...x, usuarios: v }))} teclado="numeric" testID="vip-usuarios" />
        <Caixa rotulo="Limite de fotos por O.S." valor={vip.fotos} onChange={(v) => setVip((x) => ({ ...x, fotos: v }))} teclado="numeric" testID="vip-fotos" />
        <Caixa rotulo="Próximo vencimento (AAAA-MM-DD, opcional)" valor={vip.vencimento} onChange={(v) => setVip((x) => ({ ...x, vencimento: v }))} placeholder="2027-02-10" testID="vip-venc" />
        <Text style={{ color: t.muted, fontSize: 13 }}>Status da assinatura (opcional)</Text>
        <Opcoes opcoes={[{ id: '', rotulo: 'Manter' }, { id: 'aguardando_pagamento', rotulo: 'Aguardando pagamento' }, { id: 'ativa', rotulo: 'Ativa' }, { id: 'suspensa', rotulo: 'Suspensa' }]} valor={vipSt} onChange={setVipSt} />
        <Caixa rotulo="Condições comerciais (internas)" valor={vip.condicoes} onChange={(v) => setVip((x) => ({ ...x, condicoes: v }))} multiline testID="vip-cond" /></> : null}
      {acao === 'cancelar' ? <Text style={{ color: t.muted }}>O cliente mantém o acesso até o fim do período já pago. A cobrança recorrente é cancelada.</Text> : null}
      {sensivel ? <Caixa rotulo="Confirmação extra: digite CONFIRMAR" valor={conf} onChange={setConf} testID="f-conf-extra" /> : null}
      {['liberar', 'cortesia', 'prorrogar', 'dias_extras', 'bloquear', 'reativar', 'cancelar', 'encerrar_teste', 'desconto'].includes(acao) ? <Caixa rotulo="Motivo (obrigatório)" valor={motivo} onChange={setMotivo} multiline testID="f-motivo" /> : null}
      {acao === 'editar' ? <>{campo('nome', 'Empresa')}{campo('proprietario', 'Proprietário')}{campo('nome_fantasia', 'Nome fantasia')}{campo('razao_social', 'Razão social')}{campo('doc', 'CPF/CNPJ')}{campo('telefone', 'Telefone')}{campo('whatsapp', 'WhatsApp')}{campo('cidade', 'Cidade')}{campo('uf', 'UF')}{campo('origem', 'Origem do cadastro')}</> : null}
      {acao === 'contato' || acao === 'observacao' ? <Caixa rotulo={acao === 'contato' ? 'O que foi conversado' : 'Observação'} valor={texto} onChange={setTexto} multiline testID="f-texto" /> : null}
      {acao === 'contato' || acao === 'comercial' ? <Caixa rotulo="Próximo contato (AAAA-MM-DD)" valor={prox} onChange={setProx} placeholder="2027-01-05" testID="f-prox" /> : null}
      {acao === 'comercial' ? <><Text style={{ color: t.muted, fontSize: 13 }}>Etapa (só organiza o acompanhamento; não altera cobrança nem acesso)</Text>
        <Opcoes opcoes={ETAPAS.map((e) => ({ id: e.id, rotulo: e.rotulo }))} valor={etapa || etapaDe(l)} onChange={setEtapa} />
        <Caixa rotulo="Responsável comercial" valor={resp} onChange={setResp} /><Caixa rotulo="Interesse" valor={interesse} onChange={setInteresse} multiline /><Caixa rotulo="Dificuldades" valor={dific} onChange={setDific} multiline /><Caixa rotulo="Motivo de não contratação" valor={mnc} onChange={setMnc} /><Caixa rotulo="Motivo de cancelamento" valor={mc} onChange={setMc} /></> : null}
      <Retorno msg={erro ? { erro } : null} />
      <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'flex-end' }}><BotaoMini titulo="Cancelar" onPress={onFechar} /><BotaoMini titulo={ocupado ? 'Salvando…' : 'Confirmar'} ativo onPress={enviar} testID="f-confirmar" /></View>
    </Janela>
  );
}
