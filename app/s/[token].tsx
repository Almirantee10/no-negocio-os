import React, { useCallback, useEffect, useState } from 'react';
import { View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { PORTAL_FN } from '../../src/lib/links';
import { formatBRL } from '../../src/lib/money';
import { AssinaturaCanvas } from '../../src/components/AssinaturaCanvas';
import { Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

async function chamar(corpo: Record<string, unknown>) {
  const r = await fetch(PORTAL_FN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  if (r.status === 404) return { naoEncontrado: true as const };
  if (!r.ok) throw new Error('falha');
  return { dados: await r.json() };
}
const ROT_TIPO: Record<string, string> = { servico: 'Serviço', peca: 'Peça', material: 'Material', despesa: 'Despesa' };

// Página pública (sem login): o cliente confere o relatório final da O.S. e assina pelo celular.
export default function AssinarOs() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [d, setD] = useState<any>(null); const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao' | 'erro'>('carregando'); const [nome, setNome] = useState(''); const [enviando, setEnviando] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try { const r = await chamar({ token, acao: 'os_ver' }); if ('naoEncontrado' in r) setEstado('nao'); else { setD(r.dados); setEstado('ok'); } } catch { setEstado('erro'); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);
  async function assinar(svg: string) {
    setErro(null); setMsg(null);
    if (nome.trim().length < 2) return setErro('Informe seu nome antes de assinar.');
    setEnviando(true);
    try { const r = await chamar({ token, acao: 'os_assinar', nome: nome.trim(), svg }); if ('naoEncontrado' in r) setErro('Este link não aceita mais assinatura (já assinada, O.S. encerrada ou link vencido).'); else { setD(r.dados); setMsg('Assinatura enviada. Obrigado!'); } }
    catch { setErro('Não foi possível enviar sua assinatura. Tente novamente.'); }
    setEnviando(false);
  }
  if (estado === 'carregando') return <Tela><Carregando /></Tela>;
  if (estado === 'erro') return <Tela><Erro mensagem="Não foi possível abrir o documento agora." onTentar={carregar} /></Tela>;
  if (estado === 'nao') return <Tela><Titulo>Link indisponível</Titulo><Texto muted>Este link expirou, foi substituído ou não existe. Peça um novo link a quem enviou.</Texto></Tela>;
  const itens: any[] = d.itens ?? [];
  const bloco = (rot: string, v?: string | null) => (v && v.trim() ? <Cartao><Texto muted>{rot}</Texto><Texto>{v}</Texto></Cartao> : null);
  return (
    <Tela>
      <Texto muted>{d.empresa?.nome}</Texto>
      <Titulo>Ordem de serviço #{d.numero}</Titulo>
      <Texto>Olá, {d.cliente}!{d.equipamento ? ` Equipamento: ${d.equipamento}.` : ''}</Texto>
      {bloco('Solicitação', d.descricao)}{bloco('Diagnóstico', d.diagnostico)}{bloco('Serviços realizados', d.servico)}{bloco('Peças substituídas', d.pecas_trocadas)}{bloco('Relatório final', d.relatorio)}{bloco('Recomendações', d.recomendacoes)}
      {itens.length ? <View style={{ gap: 6 }}><Titulo>Serviços e peças</Titulo>
        {itens.map((i, k) => <Cartao key={k}><Texto>{i.descricao}</Texto><Texto muted>{ROT_TIPO[i.tipo] ?? i.tipo} · {Number(i.qtd)} × {formatBRL(Number(i.valor_unit))}</Texto></Cartao>)}</View> : null}
      {Number(d.mao_obra) > 0 ? <Texto muted>Mão de obra / horas: {formatBRL(Number(d.mao_obra))}</Texto> : null}
      {Number(d.deslocamento) > 0 ? <Texto muted>Deslocamento: {formatBRL(Number(d.deslocamento))}</Texto> : null}
      {Number(d.desconto) > 0 ? <Texto muted>Desconto: {formatBRL(Number(d.desconto))}</Texto> : null}
      <Titulo>Total {formatBRL(Number(d.total))}</Titulo>
      {d.garantia_dias ? <Texto muted>Garantia: {d.garantia_dias} dias</Texto> : null}
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {d.assinada_em ? <Texto testID="os-assinada" style={{ fontWeight: '700' }}>✔ Assinado em {new Date(d.assinada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto>
        : d.pode_assinar ? <>
          <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} testID="assin-nome" />
          <AssinaturaCanvas titulo="Assinar" carregando={enviando} onSalvar={assinar} />
        </> : <Texto muted>Esta O.S. não está disponível para assinatura no momento.</Texto>}
    </Tela>
  );
}
