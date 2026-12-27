import React, { useEffect, useState } from 'react';
import { DICA_SENHA, erroSenhaSupabase, validarSenha } from '../src/lib/senha';
import { router } from 'expo-router';
import { supabase } from '../src/lib/supabase';
import { useSessao } from '../src/lib/queries/sessao';
import { Pressable } from 'react-native';
import { Botao, Campo, Erro, Tela, Texto, Titulo } from '../src/components/ui';

// Primeiro acesso (ou após redefinição pelo gestor): o usuário troca a senha provisória por uma só dele.
export default function DefinirSenha() {
  const { empresa, recarregar, session } = useSessao();
  const [ctr, setCtr] = useState<{ plano: string; email: string } | null>(null);
  useEffect(() => { void supabase.rpc('minha_contratacao').then(({ data }) => { if (data) setCtr(data as any); }); }, []);
  const [s1, setS1] = useState(''); const [s2, setS2] = useState(''); const [erro, setErro] = useState<string | null>(null); const [carregando, setCarregando] = useState(false); const [ver, setVer] = useState(false);
  async function salvar() {
    setErro(null);
    const inv = validarSenha(s1); if (inv) return setErro(inv);
    if (s1 !== s2) return setErro('As senhas não conferem.');
    setCarregando(true);
    const { error } = await supabase.auth.updateUser({ password: s1, data: { precisa_senha: false } });
    setCarregando(false);
    if (error) return setErro(erroSenhaSupabase(error));
    await supabase.rpc('marcar_conta_ativada');
    await recarregar(); router.replace('/(tabs)');
  }
  return (
    <Tela>
      <Titulo>{ctr ? 'Ative sua conta' : 'Crie sua senha'}</Titulo>
      {ctr ? <Texto muted>{`Plano ${ctr.plano} · pagamento confirmado. Seu e-mail de acesso: ${ctr.email}`}</Texto> : <Texto muted>{empresa ? `Bem-vindo a ${empresa.nome}. ` : ''}A senha que você recebeu é provisória: defina uma senha só sua para continuar.</Texto>}
      <Texto muted testID="dica-senha">{DICA_SENHA}</Texto>
      <Campo rotulo="Nova senha" value={s1} onChangeText={setS1} secureTextEntry={!ver} testID="nova-senha" />
      <Campo rotulo="Confirmar senha" value={s2} onChangeText={setS2} secureTextEntry={!ver} testID="confirmar-senha" />
      <Pressable onPress={() => setVer((v) => !v)} accessibilityRole="button" testID="ver-senha"><Texto muted>{ver ? 'Ocultar senha' : 'Mostrar senha'}</Texto></Pressable>
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo={ctr ? 'CRIAR SENHA E ACESSAR' : 'Salvar senha e entrar'} onPress={salvar} carregando={carregando} testID="salvar-senha" />
    </Tela>
  );
}
