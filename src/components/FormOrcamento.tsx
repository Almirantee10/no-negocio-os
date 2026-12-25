import { CampoData } from './CampoData';
import { useSessao } from '../lib/queries/sessao';
import React, { useState } from 'react';
import { router } from 'expo-router';
import { CampoCliente } from './CampoCliente';
import { SeletorItens } from './SeletorItens';
import { totalItens, formatBRL, parseBRL, type Item } from '../lib/money';
import { useSalvarOrcamento } from '../lib/queries/orcamentos';
import { Botao, Campo, Cartao, Erro, Texto } from './ui';

const dataEm = (dias: number) => new Date(Date.now() + dias * 86400000).toISOString().slice(0, 10);

export function FormOrcamento({ inicial, clienteInicial }: { inicial?: any; clienteInicial?: { id: string; nome: string } | null }) {
  const { pode } = useSessao();
  const [cliente, setCliente] = useState<{ id: string; nome: string } | null>(clienteInicial ?? (inicial ? { id: inicial.orc.clientes.id, nome: inicial.orc.clientes.nome } : null));
  const o = inicial?.orc;
  const [descricao, setDescricao] = useState(o?.descricao ?? ''); const [validade, setValidade] = useState(o?.validade ?? dataEm(15));
  const [prazo, setPrazo] = useState(o?.prazo_execucao ?? ''); const [cond, setCond] = useState(o?.condicoes_pagamento ?? ''); const [garantia, setGarantia] = useState(o?.garantia ?? ''); const [obs, setObs] = useState(o?.obs ?? '');
  const [desconto, setDesconto] = useState(o?.desconto ? String(o.desconto).replace('.', ',') : '');
  const [itens, setItens] = useState<Item[]>(inicial?.itens?.map((i: any) => ({ tipo: i.tipo, descricao: i.descricao, qtd: Number(i.qtd), valor_unit: Number(i.valor_unit), custo_unit: Number(i.custo_unit), produto_id: i.produto_id })) ?? []);
  const [erro, setErro] = useState<string | null>(null);
  const salvar = useSalvarOrcamento();
  const t = totalItens(itens, parseBRL(desconto));

  async function enviar() {
    setErro(null);
    if (!cliente) return setErro('Escolha o cliente.');
    if (!itens.some((i) => i.descricao.trim() && i.qtd > 0)) return setErro('Adicione pelo menos um item com descrição.');
    if (validade && !/^\d{4}-\d{2}-\d{2}$/.test(validade)) return setErro('Validade deve estar no formato AAAA-MM-DD.');
    try { const id = await salvar.mutateAsync({ id: o?.id, cliente_id: cliente.id, descricao, validade, prazo_execucao: prazo, condicoes_pagamento: cond, garantia, obs, desconto: parseBRL(desconto), itens }); router.replace(`/orcamentos/${id}`); }
    catch (e: any) { setErro(e.message); }
  }
  return (
    <>
      <CampoCliente valor={cliente} onChange={setCliente} />
      <Campo rotulo="Descrição do serviço" value={descricao} onChangeText={setDescricao} multiline testID="orc-desc" />
      <SeletorItens itens={itens} onChange={setItens} desconto={parseBRL(desconto)} />
      {pode('desconto.conceder') ? <Campo rotulo="Desconto (R$)" value={desconto} onChangeText={setDesconto} keyboardType="decimal-pad" /> : null}
      <Cartao><Texto muted>Subtotal: {formatBRL(t.subtotal)}</Texto><Texto style={{ fontWeight: '800', fontSize: 20 }}>Total: {formatBRL(t.total)}</Texto></Cartao>
      <CampoData rotulo="Validade (AAAA-MM-DD)" value={validade} onChangeText={setValidade} />
      <Campo rotulo="Prazo de execução" value={prazo} onChangeText={setPrazo} />
      <Campo rotulo="Condições de pagamento" value={cond} onChangeText={setCond} />
      <Campo rotulo="Garantia" value={garantia} onChangeText={setGarantia} />
      <Campo rotulo="Observações" value={obs} onChangeText={setObs} multiline />
      {erro ? <Erro mensagem={erro} /> : null}
      <Botao titulo="Salvar orçamento" onPress={enviar} carregando={salvar.isPending} />
    </>
  );
}
