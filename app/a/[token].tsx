import React, { useCallback, useEffect, useState } from 'react';
import { Linking, View } from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { PORTAL_FN } from '../../src/lib/links';
import { ETAPAS_ACOMP, descreverEtapa } from '../../src/lib/acompanhamento';
import { whatsappLink } from '../../src/lib/schemas/cliente';
import { Botao, Cartao, Carregando, Erro, Tela, Texto, Titulo } from '../../src/components/ui';

const fmt = (v?: string | null) => (v ? new Date(v).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : null);
const DATA_DA_ETAPA: Record<string, string> = { recebido: 'recebido', diagnostico: 'diagnostico', aprovado: 'aprovado', testes: 'testes', pronto: 'pronto', entregue: 'retirado' };

// Página pública (sem login): o cliente acompanha o aparelho pelo link. Só mostra etapa e datas, nunca valores ou dados internos.
export default function Acompanhamento() {
  const { token } = useLocalSearchParams<{ token: string }>();
  const [d, setD] = useState<any>(null); const [estado, setEstado] = useState<'carregando' | 'ok' | 'nao' | 'erro'>('carregando');
  const carregar = useCallback(async () => {
    setEstado('carregando');
    try {
      const r = await fetch(PORTAL_FN, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, acao: 'acompanhar' }) });
      if (r.status === 404) return setEstado('nao'); if (!r.ok) throw new Error('falha');
      setD(await r.json()); setEstado('ok');
    } catch { setEstado('erro'); }
  }, [token]);
  useEffect(() => { void carregar(); }, [carregar]);
  if (estado === 'carregando') return <Tela><Carregando /></Tela>;
  if (estado === 'erro') return <Tela><Erro mensagem="Não foi possível abrir o acompanhamento agora." onTentar={carregar} /></Tela>;
  if (estado === 'nao') return <Tela><Titulo>Link indisponível</Titulo><Texto muted>Este link expirou, foi cancelado ou não existe. Peça um novo link à assistência.</Texto></Tela>;
  const e = descreverEtapa(d.etapa); const contato = d.empresa?.whatsapp || d.empresa?.telefone;
  return (
    <Tela>
      <Texto muted>{d.empresa?.nome}</Texto>
      <Titulo>Acompanhamento do aparelho</Titulo>
      <Texto>Olá, {d.cliente}! {d.protocolo ? `Protocolo ${d.protocolo} · ` : ''}O.S. #{d.numero}{d.aparelho ? ` · ${d.aparelho}` : ''}</Texto>
      <Cartao testID="acomp-etapa"><Texto style={{ fontWeight: '800', fontSize: 18 }}>{e.rotulo}</Texto><Texto>{e.texto}</Texto>
        {d.previsto_em && e.indice >= 0 && e.indice < 7 ? <Texto muted>Previsão: {fmt(d.previsto_em)}</Texto> : null}</Cartao>
      {e.indice >= 0 ? <View style={{ gap: 6 }} testID="acomp-linha">
        {ETAPAS_ACOMP.filter((x) => x.id !== 'pecas' || d.etapa === 'pecas').map((x, i) => {
          const idx = ETAPAS_ACOMP.findIndex((y) => y.id === x.id); const feito = idx < e.indice || (idx === e.indice && d.etapa === 'entregue'); const atual = idx === e.indice && d.etapa !== 'entregue';
          const quando = fmt(d.datas?.[DATA_DA_ETAPA[x.id]]);
          return <Texto key={x.id} testID={`etapa-${x.id}`} style={{ fontWeight: atual ? '800' : '400', opacity: feito || atual ? 1 : 0.45 }}>{feito ? '✔' : atual ? '●' : '○'} {x.rotulo}{(feito || atual) && quando ? ` · ${quando}` : ''}</Texto>;
        })}
      </View> : null}
      {contato ? <Botao titulo="Falar com a assistência" variante="secundario" onPress={() => Linking.openURL(whatsappLink(String(contato), `Olá! Sobre o meu aparelho (O.S. #${d.numero}).`))} /> : null}
    </Tela>
  );
}
