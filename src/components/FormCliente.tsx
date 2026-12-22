import React, { useState } from 'react';
import { router } from 'expo-router';
import { clienteSchema } from '../lib/schemas/cliente';
import { useSalvarCliente, type Cliente } from '../lib/queries/clientes';
import { Botao, Campo, Erro, Texto } from './ui';
import { ContatosExtras } from './ContatosExtras';
import type { ContatoExtra } from '../lib/schemas/contatos';

export function FormCliente({ inicial, aoSalvar }: { inicial?: Partial<Cliente>; aoSalvar?: (id: string) => void }) {
  const [f, setF] = useState({ nome: inicial?.nome ?? '', doc: inicial?.doc ?? '', whatsapp: inicial?.whatsapp ?? '', email: inicial?.email ?? '', contato: inicial?.contato ?? '', obs: inicial?.obs ?? '' });
  const [contatos, setContatos] = useState<ContatoExtra[]>(inicial?.contatos ?? []);
  const [erros, setErros] = useState<Record<string, string>>({}); const [erro, setErro] = useState<string | null>(null); const [dup, setDup] = useState<Cliente | null>(null);
  const salvar = useSalvarCliente();
  const set = (k: keyof typeof f) => (v: string) => setF((o) => ({ ...o, [k]: v }));
  async function enviar() {
    setErro(null); setDup(null);
    const r = clienteSchema.safeParse({ ...f, contatos });
    if (!r.success) { const e: Record<string, string> = {}; for (const i of r.error.issues) e[i.path.join('.')] = i.message; return setErros(e); }
    setErros({});
    const res = await salvar.mutateAsync({ dados: r.data, id: inicial?.id });
    if (res.ok) return aoSalvar ? aoSalvar(res.id) : router.replace(`/clientes/${res.id}`);
    setErro(res.mensagem); if (res.duplicado) setDup(res.duplicado);
  }
  return (
    <>
      <Campo rotulo="Nome ou razão social *" value={f.nome} onChangeText={set('nome')} erro={erros.nome} testID="cliente-nome" />
      <Campo mascara="telefone" rotulo="WhatsApp" value={f.whatsapp} onChangeText={set('whatsapp')} erro={erros.whatsapp} keyboardType="phone-pad" testID="cliente-whatsapp" />
      <ContatosExtras valor={contatos} onChange={setContatos} erros={erros} />
      <Campo mascara="cpfcnpj" rotulo="CPF ou CNPJ" value={f.doc} onChangeText={set('doc')} erro={erros.doc} keyboardType="numbers-and-punctuation" />
      <Campo rotulo="E-mail" value={f.email} onChangeText={set('email')} erro={erros.email} autoCapitalize="none" />
      <Campo rotulo="Pessoa de contato" value={f.contato} onChangeText={set('contato')} />
      <Campo rotulo="Observações" value={f.obs} onChangeText={set('obs')} multiline />
      {erro ? <Erro mensagem={erro} /> : null}
      {dup ? <Botao titulo={`Abrir cliente existente: ${dup.nome}`} variante="secundario" onPress={() => router.replace(`/clientes/${dup.id}`)} /> : null}
      <Botao titulo="Salvar cliente" onPress={enviar} carregando={salvar.isPending} />
    </>
  );
}
