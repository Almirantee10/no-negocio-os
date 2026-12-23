import React, { useCallback, useEffect, useState } from 'react';
import { useLocalSearchParams } from 'expo-router';
import { PORTAL_FN } from '../../src/lib/links';
import { AssinaturaCanvas } from '../../src/components/AssinaturaCanvas';
import { Campo, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../../src/components/ui';

async function chamar(corpo: Record<string, unknown>) {
  const r = await fetch(PORTAL_FN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) });
  if (r.status === 404) return { naoEncontrado: true as const };
  if (!r.ok) throw new Error('falha');
  return { dados: await r.json() };
}

// Página pública (sem login): quem retira o aparelho assina pelo celular. A loja confirma a retirada depois.
export default function AssinarRetirada() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [d, setD] = useState<any>(null); const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao' | 'erro'>('carregando');
  const [nome, setNome] = useState(''); const [enviando, setEnviando] = useState(false); const [msg, setMsg] = useState<string | null>(null); const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try { const r = await chamar({ token, acao: 'ret_ver' }); if ('naoEncontrado' in r) setEstado('nao'); else { setD(r.dados); setEstado('ok'); } } catch { setEstado('erro'); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);
  async function assinar(svg: string) {
    setErro(null); setMsg(null);
    if (nome.trim().length < 2) return setErro('Informe seu nome antes de assinar.');
    setEnviando(true);
    try { const r = await chamar({ token, acao: 'ret_assinar', nome: nome.trim(), svg }); if ('naoEncontrado' in r) setErro('Este link não aceita mais assinatura (já assinada, retirada registrada ou link vencido).'); else { setD(r.dados); setMsg('Assinatura enviada. Obrigado!'); } }
    catch { setErro('Não foi possível enviar sua assinatura. Tente novamente.'); }
    setEnviando(false);
  }
  if (estado === 'carregando') return <Tela><Carregando /></Tela>;
  if (estado === 'erro') return <Tela><Erro mensagem="Não foi possível abrir o documento agora." onTentar={carregar} /></Tela>;
  if (estado === 'nao') return <Tela><Titulo>Link indisponível</Titulo><Texto muted>Este link expirou, foi substituído ou não existe. Peça um novo link a quem enviou.</Texto></Tela>;
  return (
    <Tela>
      <Texto muted>{d.empresa}</Texto>
      <Titulo>Retirada do aparelho — O.S. #{d.numero}</Titulo>
      <Texto>Olá, {d.cliente}! Ao assinar, você confirma que conferiu o aparelho e recebeu tudo na retirada.</Texto>
      {msg ? <Sucesso mensagem={msg} /> : null}{erro ? <Erro mensagem={erro} /> : null}
      {d.assinada_em ? <Texto testID="ret-assinada" style={{ fontWeight: '700' }}>✔ Assinado em {new Date(d.assinada_em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</Texto>
        : d.pode_assinar ? <>
          <Campo rotulo="Seu nome" value={nome} onChangeText={setNome} testID="ret-assin-nome" />
          <AssinaturaCanvas titulo="Assinar" carregando={enviando} onSalvar={assinar} />
        </> : <Texto muted>Esta retirada não está disponível para assinatura no momento.</Texto>}
    </Tela>
  );
}
