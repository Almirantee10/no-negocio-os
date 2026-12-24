export const PERGUNTAS: [string, string][] = [
  ['Quanto custa?', 'O plano PRO custa R$ 99,99 por mês e o plano MASTER custa R$ 189,99 por mês.'],
  ['Como consigo uma das 50 vagas?', 'Nesta primeira etapa, a contratação será liberada exclusivamente para quem participa do nosso grupo de lançamento no WhatsApp. Participar do grupo é gratuito, mas não garante automaticamente uma vaga.'],
  ['Quando meu acesso será liberado?', 'Após a confirmação do pagamento da primeira mensalidade.'],
  ['Existe diferença de funcionalidades entre os planos?', 'Não. Os planos possuem as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por ordem de serviço.'],
  ['O sistema cobra comissão sobre meus serviços?', 'Não. Você paga apenas a assinatura da plataforma.'],
  ['Posso cancelar minha assinatura?', 'Sim, conforme as condições apresentadas no momento da contratação.'],
  ['Funciona no celular e no computador?', 'Sim. Você acessa pelo celular, tablet ou computador, com os mesmos dados.'],
];
export function Faq() {
  return (<div className="faq">{PERGUNTAS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>);
}
