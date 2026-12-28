import type { DocLegal as Doc, EmpresaLegal } from '@/lib/legal';

// Renderizador mínimo: "## título", "- item" e parágrafos. Sem HTML do banco (nada é injetado como código).
function Corpo({ texto }: { texto: string }) {
  const blocos = texto.split(/\n{2,}/); 
  return (<>{blocos.map((b, i) => {
    const linhas = b.split('\n');
    if (linhas.every((l) => l.startsWith('- '))) return <ul key={i}>{linhas.map((l, j) => <li key={j}>{l.slice(2)}</li>)}</ul>;
    if (b.startsWith('## ')) return <h2 key={i}>{b.slice(3)}</h2>;
    return <p key={i}>{b}</p>;
  })}</>);
}
export function DocLegal({ doc, empresa, titulo }: { doc: Doc; empresa: EmpresaLegal; titulo: string }) {
  return (<main className="secao"><div className="wrap estreito" style={{ lineHeight: 1.6 }}>
    <p><a href="/">← Voltar</a></p>
    <h1>{doc?.titulo ?? titulo}</h1>
    {doc ? <>
      <p style={{ color: 'var(--mut)', fontSize: 14 }}>Versão {doc.versao} · Última atualização: {new Date(doc.publicado_em).toLocaleDateString('pt-BR')}</p>
      <Corpo texto={doc.conteudo} />
      {empresa && (empresa.razao_social || empresa.cnpj) ? <>
        <h2>Quem somos</h2>
        <p>{[empresa.razao_social, empresa.nome_fantasia && `Nome fantasia: ${empresa.nome_fantasia}`, empresa.cnpj && `CPF/CNPJ: ${empresa.cnpj}`, empresa.endereco, empresa.email_atendimento && `E-mail: ${empresa.email_atendimento}`, empresa.whatsapp && `WhatsApp: ${String(empresa.whatsapp).replace(/^55(\d{2})(\d{5})(\d{4})$/, '($1) $2-$3')}`, empresa.email_privacidade && `Privacidade: ${empresa.email_privacidade}`, empresa.encarregado && `Encarregado (DPO): ${empresa.encarregado}`].filter(Boolean).join(' · ')}</p>
      </> : null}
    </> : <p>Este documento está em preparação e será publicado em breve. Enquanto isso, fale com a gente pelo <a href="https://wa.me/5563992966374">WhatsApp</a>.</p>}
  </div></main>);
}
