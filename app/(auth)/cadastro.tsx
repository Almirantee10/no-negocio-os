import React, { useState } from 'react';
import { Link } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import { Botao, Campo, Erro, Sucesso, Texto, Tela, Titulo } from '../../src/components/ui';

export default function Cadastro() {
  const [email, setEmail] = useState(''); const [senha, setSenha] = useState(''); const [conf, setConf] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState(false); const [carregando, setCarregando] = useState(false);
  async function criar() {
    setErro(null);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return setErro('Informe um e-mail válido.');
    if (senha.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    if (senha !== conf) return setErro('As senhas não conferem.');
    setCarregando(true);
    const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha });
    setCarregando(false);
    if (error) return setErro(error.message);
    if (!data.session) setOk(true); // confirmacao de e-mail ativa
  }
  return (
    <Tela>
      <Titulo>Criar conta</Titulo>
      <Texto muted>7 dias grátis para testar tudo. Sem cartão.</Texto>
      <Campo rotulo="E-mail" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" testID="email" />
      <Campo rotulo="Senha (mín. 8 caracteres)" value={senha} onChangeText={setSenha} secureTextEntry testID="senha" />
      <Campo rotulo="Confirmar senha" value={conf} onChangeText={setConf} secureTextEntry testID="conf" />
      {erro ? <Erro mensagem={erro} /> : null}
      {ok ? <Sucesso mensagem="Enviamos um link de confirmação para o seu e-mail. Confirme e depois entre." /> : null}
      <Botao titulo="Criar conta" onPress={criar} carregando={carregando} />
      <Link href="/(auth)/entrar"><Texto>Já tenho conta. <Texto style={{ fontWeight: '700' }}>Entrar</Texto></Texto></Link>
    </Tela>
  );
}
