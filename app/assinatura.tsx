import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../src/lib/supabase';
import { useSessao } from '../src/lib/queries/sessao';
import { useAssinaturaEstado } from '../src/lib/queries/assinatura';
import { chamarAssinatura } from '../src/lib/assinaturaApi';
import { FORMAS, ROTULO_FORMA, ROTULO_STATUS, avisoTeste } from '../src/lib/assinatura';
import { formatBRL } from '../src/lib/money';
import { PlanosCards, usePlanosPublicos } from '../src/components/PlanosCards';
import { cpfValido, cnpjValido, soDigitos } from '../src/lib/schemas/empresa';
import { useTheme } from '../src/lib/useTheme';
import { GarantiaReembolso } from '../src/components/GarantiaReembolso';
import { useGarantia, solicitarCancelamento } from '../src/lib/queries/garantia';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, Erro, Sucesso, Tela, Texto, Titulo } from '../src/components/ui';

const dBR = (iso?: string | null) => (iso ? new Date(iso).toLocaleDateString('pt-BR') : '—');
const STATUS_PAG: Record<string, string> = { pendente: 'Pendente', confirmado: 'Pago', vencido: 'Vencido', estornado: 'Estornado', cancelado: 'Cancelado' };

// Minha assinatura: situação, cobrança (Asaas), histórico, forma de pagamento e cancelamento.
export default function Assinatura() {
  const t = useTheme(); const { empresa, papel } = useSessao() as any; const qc = useQueryClient(); const est = useAssinaturaEstado();
  const dono = papel === 'proprietario'; const garantia = useGarantia(); const planosQ = usePlanosPublicos();
  const pag = useQuery({ queryKey: ['assin-pagamentos', empresa?.id], enabled: !!empresa, queryFn: async () => {
    const { data, error } = await supabase.from('assinatura_pagamentos').select('*').eq('empresa_id', empresa.id).order('criado_em', { ascending: false }).limit(50);
    if (error) throw new Error('falha'); return (data ?? []) as any[]; } });
  const [forma, setForma] = useState<string>('PIX'); const [planoSel, setPlanoSel] = useState<string | null>(null); const [cupom, setCupom] = useState(''); const [doc, setDoc] = useState((empresa as any)?.doc ?? ''); const [promoAplicada, setPromoAplicada] = useState<Record<string, number> | null>(null); const [cupomMsg, setCupomMsg] = useState<string | null>(null); const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [confirmaCancel, setConfirmaCancel] = useState(false);
  const atualizar = () => { void qc.invalidateQueries({ queryKey: ['assinatura-estado'] }); void qc.invalidateQueries({ queryKey: ['assin-pagamentos'] }); };

  async function executar(fn: () => Promise<string | void>) {
    setErro(null); setOk(null); setOcupado(true);
    try { const m = await fn(); if (m) setOk(m); atualizar(); } catch (e: any) { setErro(e.message ?? 'Não foi possível concluir.'); } finally { setOcupado(false); }
  }
  const assinar = () => executar(async () => { const dd = soDigitos(doc); if (!dd) throw new Error('Informe o CPF ou CNPJ para gerar a cobrança.'); if (!cpfValido(dd) && !cnpjValido(dd)) throw new Error('CPF ou CNPJ inválido. Confira os números.'); const r = await chamarAssinatura({ acao: 'criar', forma, doc: dd, cupom: cupom.trim() || undefined, plano: est.data?.plano?.codigo === 'vip' ? undefined : (planoSel ?? est.data?.plano?.codigo ?? 'pro') }); if (r.url) { void Linking.openURL(r.url); return 'Cobrança gerada. Abrimos a página de pagamento; o acesso é liberado assim que o pagamento for confirmado.'; } return 'Cobrança gerada.'; });
  const aplicarCupom = () => { setErro(null); setOk(null); setPromoAplicada(null); setCupomMsg(null);
    if (!cupom.trim()) return setErro('Digite o cupom.');
    return executar(async () => {
      const r = await chamarAssinatura({ acao: 'validar_cupom', cupom: cupom.trim() });
      const mapa = Object.fromEntries((r.planos ?? []).map((p) => [p.codigo, p.primeiro_mes]));
      setPromoAplicada(mapa); setCupomMsg(r.tipo === 'primeiro_mes' ? 'Cupom aplicado! Você paga o valor promocional na primeira mensalidade; a partir da segunda, vale o preço normal do plano.' : 'Cupom aplicado!');
    });
  };
  const trocar = (codigo: string) => executar(async () => { await chamarAssinatura({ acao: 'mudar_plano', plano: codigo }); setPlanoSel(null); return `Plano alterado para ${codigo === 'master' ? 'MASTER' : 'PRO'}. O novo valor vale a partir da próxima cobrança.`; });
  const alterar = () => executar(async () => { await chamarAssinatura({ acao: 'alterar_forma', forma }); return 'Forma de pagamento alterada.'; });
  const cancelar = () => executar(async () => { const r = await solicitarCancelamento('cancelar').catch(async (x: Error) => { if (!x.message.startsWith('Nenhuma contratação')) throw x; return chamarAssinatura({ acao: 'cancelar' }); }); setConfirmaCancel(false); void qc.invalidateQueries({ queryKey: ['garantia'] }); return r.acesso_ate ? `Assinatura cancelada. Você mantém o acesso completo até ${dBR(r.acesso_ate)}.` : 'Assinatura cancelada.'; });

  if (est.isLoading) return <Tela><Cabecalho titulo="Minha assinatura" /><Carregando /></Tela>;
  if (est.error || !est.data) return <Tela><Cabecalho titulo="Minha assinatura" /><Erro mensagem="Não foi possível carregar a assinatura." onTentar={() => est.refetch()} /></Tela>;
  const e = est.data; const preco = Number(e.preco_final ?? e.plano?.preco_mensal ?? 0); const precoSel = planoSel && planoSel !== e.plano?.codigo ? Number(planosQ.data?.find((p) => p.codigo === planoSel)?.preco_mensal ?? preco) : preco; const contratada = e.status === 'ativa' || (e.status === 'vencida' && !!e.contratada_em);
  const podeAssinar = dono && !['ativa'].includes(e.status) && !(e.status === 'cancelada' && e.acesso === 'total') && !['cortesia', 'liberada_manual', 'suspensa'].includes(e.status);
  const teste = avisoTeste(e);

  return (
    <Tela colunas>
      <Cabecalho titulo="Minha assinatura" />
      <Cartao testID="assinatura-atual">
        {e.status === 'ativa' ? <View testID="selo-plano-ativo" accessibilityRole="text" style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: t.primary, borderRadius: 999, paddingVertical: 8, paddingHorizontal: 14 }}><Texto style={{ color: t.onPrimary, fontWeight: '800', fontSize: 16 }}>✓ Plano ativo</Texto></View> : null}
        <Texto muted>Plano contratado</Texto>
        <Texto style={{ fontWeight: '800', fontSize: 20 }}>{e.plano?.nome ?? '—'}</Texto>
        <Texto>Valor mensal: {formatBRL(preco)}{(e.desconto_pct ?? 0) > 0 ? ` (desconto de ${e.desconto_pct}%)` : ''}</Texto>
        <Texto testID="assinatura-status">Status: {ROTULO_STATUS[e.status] ?? e.status}</Texto>
        {teste ? <Texto testID="assinatura-dias">{teste} Termina em {dBR(e.trial_fim)}.</Texto> : null}
        {e.status === 'teste_expirado' ? <Texto muted>O teste terminou em {dBR(e.trial_fim)}. Seus dados continuam disponíveis para consulta.</Texto> : null}
        {e.contratada_em ? <Texto muted>Contratada em {dBR(e.contratada_em)}</Texto> : null}
        {e.proximo_vencimento && ['ativa', 'vencida'].includes(e.status) ? <Texto muted>Próximo vencimento: {dBR(e.proximo_vencimento)}{e.status === 'vencida' && e.acesso === 'total' ? ` (tolerância de ${e.tolerancia_dias} dias)` : ''}</Texto> : null}
        {e.forma_pagamento ? <Texto muted>Forma de pagamento: {ROTULO_FORMA[e.forma_pagamento] ?? e.forma_pagamento}</Texto> : null}
        {e.status === 'cancelada' ? <Texto muted>{e.acesso === 'total' ? `Acesso completo até ${dBR(e.periodo_fim)}; depois a conta fica somente para consulta.` : 'Conta em modo somente leitura.'}</Texto> : null}
        {['cortesia', 'liberada_manual'].includes(e.status) ? <Texto muted>{e.acesso_ate ? `Acesso liberado até ${dBR(e.acesso_ate)}.` : 'Acesso liberado sem data de término.'}</Texto> : null}
        {e.status === 'suspensa' ? <><Texto muted>Conta suspensa. Fale com o suporte.</Texto><Botao titulo="Falar com o suporte no WhatsApp" variante="secundario" onPress={() => { void Linking.openURL(`https://wa.me/5563992966374?text=${encodeURIComponent('Olá! Minha conta está suspensa e preciso de ajuda no No Negócio O.S.')}`); }} testID="assinatura-suporte-zap" /></> : null}
      </Cartao>

      {podeAssinar ? (
        <Cartao testID="assinar-card">
          <Titulo>{e.plano?.codigo === 'vip' ? 'Plano VIP' : 'Escolha seu plano'}</Titulo>
          {e.plano?.codigo === 'vip' ? <Texto muted>Condições comerciais combinadas com a nossa equipe. Para alterar, fale pelo WhatsApp.</Texto> : <PlanosCards selecionado={planoSel ?? e.plano?.codigo ?? 'pro'} onSelecionar={setPlanoSel} atual={e.plano?.codigo} promo={promoAplicada ?? undefined} />}
          <Texto muted>Plano selecionado</Texto>
          <Texto style={{ fontSize: 32, fontWeight: '800' }} testID="assinar-preco">{formatBRL(promoAplicada?.[planoSel ?? e.plano?.codigo ?? 'pro'] ?? precoSel)} <Texto muted>{promoAplicada ? '(1º mês)' : '/ mês'}</Texto></Texto>
          {promoAplicada ? <Texto muted>Depois: {formatBRL(precoSel)} por mês.</Texto> : null}
          <Texto muted>Forma de pagamento</Texto>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FORMAS.map((f) => <Chip key={f.id} rotulo={f.rotulo} ativo={forma === f.id} onPress={() => setForma(f.id)} testID={`forma-${f.id}`} />)}</View>
          <Campo rotulo="CPF ou CNPJ (para a cobrança)" value={doc} onChangeText={setDoc} mascara="cpfcnpj" keyboardType="numeric" placeholder="Somente números" testID="assinar-doc" />
          <Campo rotulo="Cupom (opcional)" value={cupom} onChangeText={(v: string) => { setCupom(v); setPromoAplicada(null); setCupomMsg(null); }} autoCapitalize="characters" testID="assinar-cupom" />
          <Botao titulo="Aplicar cupom" variante="secundario" onPress={aplicarCupom} carregando={ocupado} testID="aplicar-cupom" />
          {cupomMsg ? <Sucesso mensagem={cupomMsg} /> : <Texto muted>Sem cupom, o valor é o preço normal do plano.</Texto>}
          {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
          <Botao titulo={teste ? 'Contratar agora' : 'Assinar agora'} onPress={assinar} carregando={ocupado} testID="assinar-agora" />
          <Texto muted>Cartão com cobrança recorrente, Pix mensal ou boleto mensal. Os dados do cartão são digitados na página segura do Asaas — não passam por este sistema. O acesso é liberado somente após a confirmação do pagamento.</Texto>
        </Cartao>
      ) : null}
      {!podeAssinar && (erro || ok) ? <>{erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}</> : null}
      {!dono ? <Texto muted>Somente o proprietário da empresa contrata ou altera a assinatura.</Texto> : null}

      {dono && contratada && e.plano?.codigo !== 'vip' ? (
        <Cartao testID="trocar-plano">
          <Titulo>{e.plano?.codigo === 'master' ? 'Plano MASTER' : 'Precisa de mais capacidade?'}</Titulo>
          <Texto muted>{e.plano?.codigo === 'master' ? 'Você pode voltar ao PRO se a equipe tiver até 4 usuários ativos.' : 'O MASTER tem até 11 usuários e 20 fotos por O.S., com as mesmas funcionalidades.'}</Texto>
          <PlanosCards atual={e.plano?.codigo} />
          <Botao titulo={e.plano?.codigo === 'master' ? 'Mudar para o PRO' : 'Contratar o MASTER'} variante="secundario" onPress={() => trocar(e.plano?.codigo === 'master' ? 'pro' : 'master')} carregando={ocupado} testID="trocar-plano-btn" />
        </Cartao>) : null}

      {dono && contratada ? (
        <Cartao>
          <Titulo>Forma de pagamento</Titulo>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>{FORMAS.map((f) => <Chip key={f.id} rotulo={f.rotulo} ativo={forma === f.id} onPress={() => setForma(f.id)} />)}</View>
          <Botao titulo="Alterar forma de pagamento" variante="secundario" onPress={alterar} carregando={ocupado} testID="alterar-forma" />
        </Cartao>) : null}

      <Titulo>Histórico de pagamentos</Titulo>
      {pag.isLoading ? <Carregando /> : pag.error ? <Erro mensagem="Não foi possível carregar os pagamentos." onTentar={() => pag.refetch()} /> :
        !(pag.data ?? []).length ? <Texto muted>Nenhum pagamento registrado ainda.</Texto> :
        (pag.data ?? []).map((p) => (
          <Cartao key={p.id} testID={`pag-${p.status}`}>
            <Texto style={{ fontWeight: '700' }}>{formatBRL(Number(p.valor))} · {STATUS_PAG[p.status] ?? p.status}</Texto>
            <Texto muted>{ROTULO_FORMA[p.forma] ?? p.forma ?? '—'} · vencimento {p.vencimento ? p.vencimento.split('-').reverse().join('/') : '—'}{p.pago_em ? ` · pago em ${dBR(p.pago_em)}` : ''}</Texto>
            {p.fatura_url ? <Botao titulo={p.status === 'pendente' || p.status === 'vencido' ? 'Regularizar pagamento' : 'Ver fatura'} variante="secundario" onPress={() => Linking.openURL(p.fatura_url)} style={{ minHeight: 44 }} /> : null}
            {p.comprovante_url ? <Botao titulo="Comprovante" variante="secundario" onPress={() => Linking.openURL(p.comprovante_url)} style={{ minHeight: 44 }} /> : null}
          </Cartao>))}

      {dono ? <GarantiaReembolso /> : null}

      {dono && !garantia.data?.elegivel && ['em_teste', 'ativa', 'vencida', 'aguardando_pagamento'].includes(e.status) ? (
        <Cartao>
          <Titulo>Cancelar assinatura</Titulo>
          <Texto muted>Você mantém o acesso completo até o fim do período já pago. Depois, a conta fica em modo somente leitura e seus dados continuam disponíveis.</Texto>
          {confirmaCancel ? <>
            <Botao titulo="Confirmar cancelamento" variante="perigo" onPress={cancelar} carregando={ocupado} testID="cancelar-confirmar" />
            <Botao titulo="Voltar" variante="secundario" onPress={() => setConfirmaCancel(false)} />
          </> : <Botao titulo="Cancelar assinatura" variante="secundario" onPress={() => setConfirmaCancel(true)} testID="cancelar-assinatura" />}
        </Cartao>) : null}
    </Tela>
  );
}
