export const PERGUNTAS: [string, string][] = [
  ['Quanto custa para começar?', 'Você pode contratar o plano PRO por R$ 49,99 ou o plano MASTER por R$ 79,89 no primeiro mês.'],
  ['Qual será o valor após o primeiro mês?', 'O plano PRO passa a custar R$ 99,99 mensais e o plano MASTER R$ 189,99 mensais.'],
  ['Quando meu acesso será liberado?', 'Após a confirmação do pagamento da primeira mensalidade.'],
  ['Existe diferença de funcionalidades entre os planos?', 'Não. Os planos possuem as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por ordem de serviço.'],
  ['O sistema cobra comissão sobre meus serviços?', 'Não. Você paga apenas a assinatura da plataforma.'],
  ['Posso cancelar minha assinatura?', 'Sim, conforme as condições apresentadas no momento da contratação.'],
  ['Funciona no celular e no computador?', 'Sim. Você acessa pelo celular, tablet ou computador, com os mesmos dados.'],
];
export function Faq() {
  return (<div className="faq">{PERGUNTAS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>);
}
