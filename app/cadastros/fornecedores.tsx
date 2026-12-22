import { Tabela } from '../../src/components/Tabela';
import { useLayout } from '../../src/lib/useLayout';
import React, { useState } from 'react';
import { View } from 'react-native';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { supabase } from '../../src/lib/supabase';
import { useSessao } from '../../src/lib/queries/sessao';
import { Botao, Cabecalho, Campo, Cartao, Carregando, Chip, EstadoVazio, Erro, Sucesso, Tela, Texto } from '../../src/components/ui';

type Forn = { id: string; nome: string; documento: string | null; whatsapp: string | null; email: string | null; obs: string | null; ativo: boolean };
const VAZIO = { nome: '', documento: '', whatsapp: '', email: '', obs: '' };

// Fornecedores: cadastro simples (quem vende peças e materiais para a empresa).
export default function Fornecedores() {
  const L = useLayout();
  const { empresa, pode } = useSessao(); const qc = useQueryClient(); const podeEditar = pode('catalogo.gerenciar');
  const [f, setF] = useState(VAZIO); const [editId, setEditId] = useState<string | null>(null); const [aberto, setAberto] = useState(false); const [busca, setBusca] = useState('');
  const [erro, setErro] = useState<string | null>(null); const [ok, setOk] = useState<string | null>(null);
  const q = useQuery({ queryKey: ['fornecedores', empresa?.id], enabled: !!empresa, queryFn: async () => { const { data, error } = await supabase.from('fornecedores').select('id,nome,documento,whatsapp,email,obs,ativo').order('nome'); if (error) throw error; return data as Forn[]; } });
  const salvar = useMutation({
    mutationFn: async () => {
      const nome = f.nome.trim(); if (nome.length < 2) throw new Error('Informe o nome (mínimo 2 caracteres).');
      if (f.email.trim() && !/^\S+@\S+\.\S+$/.test(f.email.trim())) throw new Error('E-mail inválido.');
      const dados = { nome, documento: f.documento.trim() || null, whatsapp: f.whatsapp.trim() || null, email: f.email.trim() || null, obs: f.obs.trim() || null };
      const r = editId ? await supabase.from('fornecedores').update(dados).eq('id', editId) : await supabase.from('fornecedores').insert({ ...dados, empresa_id: empresa!.id });
      if (r.error) throw new Error(r.error.code === '23505' ? 'Já existe um fornecedor com esse nome.' : 'Não foi possível salvar. Tente novamente.');
    },
    onSuccess: () => { setOk(editId ? 'Fornecedor atualizado.' : 'Fornecedor cadastrado.'); setF(VAZIO); setEditId(null); setAberto(false); void qc.invalidateQueries({ queryKey: ['fornecedores'] }); },
    onError: (e: any) => { setOk(null); setErro(e.message); },
  });
  async function alternar(x: Forn) { const { error } = await supabase.from('fornecedores').update({ ativo: !x.ativo }).eq('id', x.id); if (error) setErro('Não foi possível alterar.'); else void qc.invalidateQueries({ queryKey: ['fornecedores'] }); }
  const abrirEdicao = (x: Forn) => { setF({ nome: x.nome, documento: x.documento ?? '', whatsapp: x.whatsapp ?? '', email: x.email ?? '', obs: x.obs ?? '' }); setEditId(x.id); setErro(null); setOk(null); setAberto(true); };
  const lista = (q.data ?? []).filter((x) => !busca.trim() || x.nome.toLowerCase().includes(busca.trim().toLowerCase()));
  return (
    <Tela>
      <Cabecalho titulo="Fornecedores" />
      {ok ? <Sucesso mensagem={ok} /> : null}
      {podeEditar && !aberto ? <Botao titulo="+ Novo fornecedor" onPress={() => { setF(VAZIO); setEditId(null); setErro(null); setOk(null); setAberto(true); }} testID="forn-novo" /> : null}
      {aberto ? (
        <Cartao testID="forn-form">
          <Campo rotulo="Nome *" value={f.nome} onChangeText={(v) => setF({ ...f, nome: v })} testID="forn-nome" />
          <Campo rotulo="CPF ou CNPJ (opcional)" value={f.documento} onChangeText={(v) => setF({ ...f, documento: v })} />
          <Campo rotulo="WhatsApp (opcional)" value={f.whatsapp} onChangeText={(v) => setF({ ...f, whatsapp: v })} keyboardType="phone-pad" />
          <Campo rotulo="E-mail (opcional)" value={f.email} onChangeText={(v) => setF({ ...f, email: v })} keyboardType="email-address" autoCapitalize="none" />
          <Campo rotulo="Observações" value={f.obs} onChangeText={(v) => setF({ ...f, obs: v })} multiline />
          {erro ? <Erro mensagem={erro} /> : null}
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Botao titulo="Cancelar" variante="secundario" onPress={() => { setAberto(false); setErro(null); }} style={{ flex: 1 }} />
            <Botao titulo="Salvar" onPress={() => { setErro(null); salvar.mutate(); }} carregando={salvar.isPending} testID="forn-salvar" style={{ flex: 1 }} />
          </View>
        </Cartao>) : null}
      {(q.data ?? []).length > 5 ? <Campo rotulo="Buscar fornecedor" value={busca} onChangeText={setBusca} /> : null}
      {q.isLoading ? <Carregando /> : q.error ? <Erro mensagem="Não foi possível carregar os fornecedores." onTentar={() => q.refetch()} /> :
        !(q.data ?? []).length ? <EstadoVazio titulo="Nenhum fornecedor" texto="Cadastre quem vende peças e materiais para a sua empresa." /> :
        L.desktop ? <Tabela testID="tabela-fornecedores" linhas={lista} onAbrir={(x: any) => { if (podeEditar) abrirEdicao(x); }} rotuloAbrir="Editar fornecedor" ordemInicial={{ coluna: 'nome' }}
          painel={(x: any) => (<>
            <Texto style={{ fontWeight: '800', fontSize: 18 }}>{x.nome}{x.ativo ? '' : ' (inativo)'}</Texto>
            <Texto muted>{[x.whatsapp, x.email, x.documento].filter(Boolean).join(' · ') || 'Sem contato informado'}</Texto>
            {x.obs ? <Texto muted>{x.obs}</Texto> : null}
            {podeEditar ? <><Botao titulo="Editar" variante="secundario" onPress={() => abrirEdicao(x)} /><Botao titulo={x.ativo ? 'Desativar' : 'Reativar'} variante="secundario" onPress={() => alternar(x)} /></> : null}
          </>)} colunas={[
          { id: 'nome', titulo: 'Nome', flex: 2, render: (x: any) => `${x.nome}${x.ativo ? '' : ' (inativo)'}`, valor: (x: any) => x.nome },
          { id: 'whatsapp', titulo: 'WhatsApp', flex: 1, render: (x: any) => x.whatsapp ?? '—', valor: (x: any) => x.whatsapp },
          { id: 'email', titulo: 'E-mail', flex: 2, render: (x: any) => x.email ?? '—', valor: (x: any) => x.email },
          { id: 'documento', titulo: 'CPF / CNPJ', flex: 1, render: (x: any) => x.documento ?? '—', valor: (x: any) => x.documento },
        ]} /> :
        lista.map((x) => (
          <Cartao key={x.id} testID={`forn-${x.nome}`}>
            <Texto style={{ fontWeight: '700' }}>{x.nome}{x.ativo ? '' : ' (inativo)'}</Texto>
            <Texto muted>{[x.whatsapp, x.email, x.documento].filter(Boolean).join(' · ') || 'Sem contato informado'}</Texto>
            {x.obs ? <Texto muted>{x.obs}</Texto> : null}
            {podeEditar ? <View style={{ flexDirection: 'row', gap: 8, marginTop: 6 }}>
              <Chip rotulo="Editar" onPress={() => { setF({ nome: x.nome, documento: x.documento ?? '', whatsapp: x.whatsapp ?? '', email: x.email ?? '', obs: x.obs ?? '' }); setEditId(x.id); setErro(null); setOk(null); setAberto(true); }} />
              <Chip rotulo={x.ativo ? 'Desativar' : 'Reativar'} onPress={() => alternar(x)} />
            </View> : null}
          </Cartao>))}
    </Tela>
  );
}
