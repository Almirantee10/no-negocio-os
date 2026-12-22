import React, { useState } from 'react';
import { supabase } from '../src/lib/supabase';
import { Botao, Cabecalho, Campo, Erro, Sucesso, Tela, Texto } from '../src/components/ui';

// Segurança: qualquer usuário troca a própria senha (a senha nunca é exibida nem armazenada em texto).
export default function Seguranca() {
  const [s1, setS1] = useState(''); const [s2, setS2] = useState(''); const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null); const [carregando, setCarregando] = useState(false);
  async function salvar() {
    setErro(null); setOk(null);
    if (s1.length < 8) return setErro('A senha precisa ter pelo menos 8 caracteres.');
    if (!/[A-Za-z]/.test(s1) || !/\d/.test(s1)) return setErro('Use letras e números na senha.');
    if (s1 !== s2) return setErro('As senhas não conferem.');
    setCarregando(true); const { error } = await supabase.auth.updateUser({ password: s1 }); setCarregando(false);
    if (error) return setErro('Não foi possível alterar a senha. Tente novamente.');
    setS1(''); setS2(''); setOk('Senha alterada com sucesso.');
  }
  return (
    <Tela>
      <Cabecalho titulo="Segurança" />
      <Texto muted>Altere a sua senha de acesso. Use pelo menos 8 caracteres, com letras e números.</Texto>
      <Campo rotulo="Nova senha" value={s1} onChangeText={setS1} secureTextEntry testID="seg-senha" />
      <Campo rotulo="Confirmar nova senha" value={s2} onChangeText={setS2} secureTextEntry testID="seg-confirma" />
      {erro ? <Erro mensagem={erro} /> : null}{ok ? <Sucesso mensagem={ok} /> : null}
      <Botao titulo="Alterar senha" onPress={salvar} carregando={carregando} testID="seg-salvar" />
    </Tela>
  );
}
