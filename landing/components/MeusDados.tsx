'use client';
import { useState } from 'react';
import { crm, limparCadastro, tokenSalvo } from '@/lib/crm';

export function MeusDados() {
  const [msg, setMsg] = useState(''); const [erro, setErro] = useState('');
  async function agir(acao: 'descadastrar' | 'excluir_meus_dados') {
    setMsg(''); setErro('');
    if (!tokenSalvo()) { setErro('Não encontramos um cadastro neste aparelho. Chame nossa equipe pelo WhatsApp, informando o número cadastrado, e atenderemos seu pedido.'); return; }
    if (acao === 'excluir_meus_dados' && !confirm('Excluir definitivamente seus dados do nosso cadastro?')) return;
    try { await crm(acao, { token: tokenSalvo() }); if (acao === 'excluir_meus_dados') limparCadastro(); setMsg(acao === 'excluir_meus_dados' ? 'Pronto. Seus dados foram excluídos.' : 'Pronto. Você não receberá mais mensagens comerciais.'); }
    catch (e) { setErro((e as Error).message); }
  }
  return (<div className="acoes">
    <button className="btn btn-secundario" onClick={() => agir('descadastrar')}>Não quero mais receber mensagens</button>
    <button className="btn btn-secundario" onClick={() => agir('excluir_meus_dados')}>Excluir meus dados</button>
    {msg && <p role="status" style={{ color: '#86efac', width: '100%' }}>{msg}</p>}{erro && <p role="alert" style={{ color: '#fca5a5', width: '100%' }}>{erro}</p>}
  </div>);
}
