import React, { useState } from 'react';
import { Linking } from 'react-native';
import { router } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../src/lib/supabase';
import { useSessao } from '../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto, Titulo } from '../src/components/ui';

const ST: Record<string, string> = { aberto: 'Aberto', em_andamento: 'Em andamento', resolvido: 'Resolvido' };

// Suporte: o usuário registra o pedido de ajuda e acompanha os próprios chamados.
export default function Suporte() {
  const { empresa, session } = useSessao() as any; const qc = useQueryClient();
  const [assunto, setAssunto] = useState(''); const [msg, setMsg] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['suporte', session?.user.id], enabled: !!session, queryFn: async () => { const { data, error } = await supabase.from('suporte_chamados').select('id,assunto,mensagem,status,criado_em').eq('user_id', session.user.id).order('criado_em', { ascending: false }).limit(20); if (error) throw error; return data as any[]; } });
  const enviar = useMutation({
    mutationFn: async () => {
      if (assunto.trim().length < 3) throw new Error('Informe o assunto (mínimo 3 letras).'); if (msg.trim().length < 5) throw new Error('Descreva o problema ou a dúvida.');
      const { error } = await supabase.from('suporte_chamados').insert({ empresa_id: empresa.id, assunto: assunto.trim(), mensagem: msg.trim() }); if (error) throw new Error('Não foi possível enviar. Tente novamente.');
    },
    onSuccess: () => { setAssunto(''); setMsg(''); setOk('Pedido enviado. Vamos responder pelo WhatsApp. Se preferir, toque em “Falar direto no WhatsApp”.'); void qc.invalidateQueries({ queryKey: ['suporte'] }); },
    onError: (e: any) => { setOk(null); setErro(e.message); },
  });
  // Abre o WhatsApp já com o assunto (e a mensagem, se houver) que o cliente escreveu.
  const abrirZap = () => {
    if (assunto.trim().length < 3) { setOk(null); setErro('Informe o assunto (mínimo 3 letras) para falar no WhatsApp.'); return; }
    setErro(null);
    const texto = `Olá! Preciso de ajuda no No Negócio O.S.${empresa?.nome ? `\nEmpresa: ${empresa.nome}` : ''}\nAssunto: ${assunto.trim()}${msg.trim() ? `\n${msg.trim()}` : ''}`;
    void Linking.openURL(`https://wa.me/5563992966374?text=${encodeURIComponent(texto)}`);
  };
  if (!session) {   // visitante / conta ainda não ativada: atendimento direto pelo WhatsApp
    const zap = `https://wa.me/5563992966374?text=${encodeURIComponent('Olá! Preciso de ajuda com a ativação da minha conta no No Negócio O.S.')}`;
    return (
      <Tela>
        <Titulo>Suporte</Titulo>
        <Texto muted>Teve dificuldade para ativar sua conta, criar a senha ou acessar o aplicativo? Nossa equipe ajuda você.</Texto>
        <Cartao testID="sup-publico">
          <Texto style={{ fontWeight: '700' }}>Atendimento pelo WhatsApp</Texto>
          <Texto muted>Informe o e-mail usado na contratação para agilizarmos o atendimento.</Texto>
          <Botao titulo="FALAR COM O SUPORTE" onPress={() => { void Linking.openURL(zap); }} testID="sup-whatsapp" />
        </Cartao>
        <Texto muted>Já tem conta? Entre para abrir um pedido de suporte acompanhado pelo aplicativo.</Texto>
        <Botao titulo="Entrar na minha conta" onPress={() => router.push('/(auth)/entrar')} testID="sup-entrar" />
      </Tela>
    );
  }
  return (
    <Tela>
      <Cabecalho titulo="Suporte" />
      <Texto muted>Conte o que aconteceu ou o que você precisa. Seu pedido fica registrado e você acompanha por aqui.</Texto>
      <Campo rotulo="Assunto *" value={assunto} onChangeText={(v) => { setAssunto(v); setErro(null); }} testID="sup-assunto" />
      <Campo rotulo="Mensagem *" value={msg} onChangeText={(v) => { setMsg(v); setErro(null); }} multiline testID="sup-msg" />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Enviar pedido" onPress={() => { setErro(null); setOk(null); enviar.mutate(); }} carregando={enviar.isPending} testID="sup-enviar" />
      <Botao titulo="Falar direto no WhatsApp" variante="secundario" onPress={abrirZap} testID="sup-whatsapp-app" />
      <Titulo>Meus pedidos</Titulo>
      {q.isLoading ? <Carregando /> : !(q.data ?? []).length ? <Texto muted>Você ainda não enviou nenhum pedido.</Texto> : (q.data ?? []).map((c) => (
        <Cartao key={c.id} testID="sup-item"><Texto style={{ fontWeight: '700' }}>{c.assunto}</Texto><Texto muted>{ST[c.status] ?? c.status} · {new Date(c.criado_em).toLocaleDateString('pt-BR')}</Texto><Texto>{c.mensagem}</Texto></Cartao>))}
    </Tela>
  );
}
