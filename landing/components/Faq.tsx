export const PERGUNTAS: [string, string][] = [
  ['Quanto custa para começar?', 'O preço normal é R$ 99,99 por mês no PRO e R$ 189,99 no MASTER. Quem usar o cupom de lançamento, divulgado no nosso grupo exclusivo de WhatsApp, paga R$ 49,99 (PRO) ou R$ 79,89 (MASTER) no primeiro mês.'],
  ['Qual será o valor após o primeiro mês?', 'A partir do segundo mês, o PRO custa R$ 99,99 e o MASTER R$ 189,99 por mês, o mesmo preço normal de quem não usa cupom.'],
  ['Quando meu acesso será liberado?', 'Após a confirmação do pagamento da primeira mensalidade.'],
  ['Existe diferença de funcionalidades entre os planos?', 'Não. Os planos possuem as mesmas funcionalidades. A diferença está na quantidade de usuários e de fotos por ordem de serviço.'],
  ['O sistema cobra comissão sobre meus serviços?', 'Não. Você paga apenas a assinatura da plataforma.'],
  ['Posso cancelar minha assinatura?', 'Sim, conforme as condições apresentadas no momento da contratação.'],
  ['Funciona no celular e no computador?', 'Sim. Você acessa pelo celular, tablet ou computador, com os mesmos dados.'],
];
export function Faq() {
  return (<div className="faq">{PERGUNTAS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>);
}
