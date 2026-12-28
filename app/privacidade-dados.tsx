import React, { useState } from 'react';
import { Linking, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../src/lib/supabase';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../src/components/ui';

const SITE = 'https://nonegocioos.com.br';
const DOCS: [string, string][] = [['Política de Privacidade', '/politica-de-privacidade'], ['Termos de Uso', '/termos-de-uso'], ['Política de Cancelamento e Reembolso', '/cancelamento-e-reembolso'], ['Política de Cookies', '/politica-de-cookies']];
const PEDIDOS: { tipo: string; titulo: string; ajuda: string; perigo?: boolean }[] = [
  { tipo: 'acesso', titulo: 'Solicitar acesso aos meus dados pessoais', ajuda: 'Receba uma cópia dos dados pessoais que temos sobre você.' },
  { tipo: 'correcao', titulo: 'Solicitar correção de dados', ajuda: 'Diga o que está incorreto ou desatualizado.' },
  { tipo: 'exportacao', titulo: 'Exportar informações', ajuda: 'Peça a exportação dos dados da sua empresa (clientes, O.S., orçamentos).' },
  { tipo: 'consentimentos', titulo: 'Gerenciar consentimentos opcionais', ajuda: 'Pedir para parar de receber publicidade ou retirar um consentimento.' },
  { tipo: 'exclusao_dados', titulo: 'Solicitar exclusão de dados pessoais', ajuda: 'Exclui dados pessoais quando a lei permitir. Não cancela a assinatura nem apaga a conta.', perigo: true },
  { tipo: 'exclusao_conta', titulo: 'Solicitar exclusão da conta', ajuda: 'Encerra a conta e seus dados depois da análise. Não cancela a cobrança: cancele a assinatura em Minha assinatura.', perigo: true },
  { tipo: 'contato', titulo: 'Falar com o responsável pela privacidade', ajuda: 'Dúvidas ou reclamações sobre o tratamento de dados.' },
];
const ROT: Record<string, string> = { recebida: 'Recebida', em_analise: 'Em análise', concluida: 'Concluída', recusada: 'Recusada' };

// Central de privacidade (LGPD). Cancelar assinatura, excluir conta e excluir dados são ações diferentes e nunca rodam juntas.
export default function PrivacidadeDados() {
  const qc = useQueryClient(); const [aberto, setAberto] = useState<string | null>(null); const [texto, setTexto] = useState('');
  const [ocupado, setOcupado] = useState(false); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const lista = useQuery({ queryKey: ['lgpd-minhas'], queryFn: async () => { const { data, error } = await supabase.from('solicitacoes_lgpd').select('id, protocolo, tipo, status, resposta, criado_em').order('criado_em', { ascending: false }).limit(20); if (error) throw new Error('falha'); return data ?? []; } });
  async function enviar() {
    if (!aberto) return; setErro(null); setOk(null); setOcupado(true);
    try { const { data, error } = await supabase.rpc('lgpd_solicitar', { p_tipo: aberto, p_detalhe: texto.trim() }); if (error) throw new Error(error.message.includes('Muitas') ? 'Muitas solicitações em pouco tempo. Tente mais tarde.' : 'Não foi possível registrar agora.');
      setOk(`Solicitação registrada. Protocolo ${data}. Você acompanha o andamento abaixo e responderemos pelo e-mail da conta.`); setAberto(null); setTexto(''); void qc.invalidateQueries({ queryKey: ['lgpd-minhas'] });
    } catch (e: any) { setErro(e.message); } finally { setOcupado(false); }
  }
  return (
    <Tela colunas>
      <Cabecalho titulo="Privacidade e meus dados" />
      <Cartao><Titulo>Documentos</Titulo>{DOCS.map(([n, r]) => <Botao key={r} titulo={n} variante="secundario" onPress={() => void Linking.openURL(SITE + r)} style={{ minHeight: 44 }} />)}</Cartao>
      <Cartao><Titulo>Entenda a diferença</Titulo>
        <Texto muted><Texto style={{ fontWeight: '700' }}>Cancelar assinatura:</Texto> para de cobrar; seus dados continuam guardados.</Texto>
        <Texto muted><Texto style={{ fontWeight: '700' }}>Excluir dados pessoais:</Texto> pede a remoção de informações pessoais, quando a lei permitir.</Texto>
        <Texto muted><Texto style={{ fontWeight: '700' }}>Excluir conta:</Texto> encerra a conta depois da análise.</Texto>
        <Texto muted>Cada ação é independente e nenhuma é executada automaticamente junto com outra.</Texto></Cartao>
      {ok ? <Sucesso mensagem={ok} /> : null}
      <Cartao><Titulo>Meus pedidos</Titulo>
        {PEDIDOS.map((p) => (<View key={p.tipo} style={{ gap: 8 }}>
          <Botao titulo={p.titulo} variante={p.perigo ? 'perigo' : 'secundario'} onPress={() => { setAberto(aberto === p.tipo ? null : p.tipo); setErro(null); setOk(null); }} style={{ minHeight: 44 }} testID={`lgpd-${p.tipo}`} />
          {aberto === p.tipo ? <><Texto muted>{p.ajuda}</Texto><Campo rotulo="Detalhes (opcional)" value={texto} onChangeText={setTexto} multiline />{erro ? <Erro mensagem={erro} /> : null}<Botao titulo="Enviar solicitação" onPress={enviar} carregando={ocupado} /></> : null}
        </View>))}</Cartao>
      <Titulo>Acompanhar solicitações</Titulo>
      {lista.isLoading ? <Carregando /> : lista.error ? <Erro mensagem="Não foi possível carregar." onTentar={() => lista.refetch()} /> : !(lista.data ?? []).length ? <Texto muted>Nenhuma solicitação ainda.</Texto> :
        (lista.data ?? []).map((s: any) => <Cartao key={s.id}><Texto style={{ fontWeight: '700' }}>{PEDIDOS.find((p) => p.tipo === s.tipo)?.titulo ?? s.tipo}</Texto><Texto muted>Protocolo {s.protocolo} · {ROT[s.status] ?? s.status} · {new Date(s.criado_em).toLocaleDateString('pt-BR')}</Texto>{s.resposta ? <Texto>{s.resposta}</Texto> : null}</Cartao>)}
    </Tela>
  );
}
