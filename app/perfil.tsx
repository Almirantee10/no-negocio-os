import React, { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../src/lib/supabase';
import { useSessao } from '../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Erro, Sucesso, Tela, Texto } from '../src/components/ui';

const PAPEL: Record<string, string> = { proprietario: 'Administrador', gestor: 'Gestor', tecnico: 'Técnico' };

// Meu perfil: dados pessoais do usuário logado (nome e contatos). A senha fica em Segurança.
export default function Perfil() {
  const { empresa, session, papel, recarregar } = useSessao() as any; const qc = useQueryClient();
  const q = useQuery({ queryKey: ['meu-perfil', empresa?.id, session?.user.id], enabled: !!empresa && !!session, queryFn: async () => { const { data, error } = await supabase.from('membros').select('nome,telefone,whatsapp').eq('empresa_id', empresa.id).eq('user_id', session.user.id).maybeSingle(); if (error) throw error; return data as { nome: string | null; telefone: string | null; whatsapp: string | null } | null; } });
  const [nome, setNome] = useState(''); const [tel, setTel] = useState(''); const [wpp, setWpp] = useState(''); const [pronto, setPronto] = useState(false);
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [salvando, setSalvando] = useState(false);
  useEffect(() => { if (q.isLoading || pronto) return; setNome(q.data?.nome ?? ''); setTel(q.data?.telefone ?? ''); setWpp(q.data?.whatsapp ?? ''); setPronto(true); }, [q.isLoading, q.data, pronto]);
  async function salvar() {
    setErro(null); setOk(null); if (nome.trim().length < 2) return setErro('Informe o seu nome.');
    setSalvando(true); const { error } = await supabase.rpc('meu_perfil_dados', { p_empresa: empresa.id, p_nome: nome.trim(), p_telefone: tel.trim(), p_whatsapp: wpp.trim() }); setSalvando(false);
    if (error) return setErro('Não foi possível salvar. Tente novamente.');
    await recarregar?.(); void qc.invalidateQueries({ queryKey: ['meu-perfil'] }); void qc.invalidateQueries({ queryKey: ['equipe'] }); setOk('Perfil atualizado.');
  }
  if (q.isLoading || !pronto) return <Tela><Cabecalho titulo="Meu perfil" /><Carregando /></Tela>;
  return (
    <Tela>
      <Cabecalho titulo="Meu perfil" />
      <Cartao><Texto muted>E-mail de acesso</Texto><Texto testID="perfil-email">{session?.user.email}</Texto><Texto muted>Função: {PAPEL[papel] ?? papel} · {empresa?.nome}</Texto></Cartao>
      <Campo rotulo="Nome *" value={nome} onChangeText={setNome} testID="perfil-nome" />
      <Campo rotulo="Telefone" value={tel} onChangeText={setTel} keyboardType="phone-pad" />
      <Campo rotulo="WhatsApp" value={wpp} onChangeText={setWpp} keyboardType="phone-pad" />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Salvar perfil" onPress={salvar} carregando={salvando} testID="perfil-salvar" />
      <Botao titulo="Alterar senha" variante="secundario" onPress={() => router.push('/seguranca')} />
    </Tela>
  );
}
