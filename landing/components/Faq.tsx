import { PLANOS, brl } from '@/lib/config';
const [pro, master] = PLANOS;
export const PERGUNTAS: [string, string][] = [
  ['O que é o NO NEGÓCIO O.S.?', 'É uma ferramenta de gestão de ordens de serviço digitais, desenvolvida para empresas e profissionais que precisam organizar seus atendimentos, equipes e resultados financeiros.'],
  ['Preciso instalar algum programa?', 'Não. Você acessa o sistema pelo navegador do celular, do tablet ou do computador, no endereço app.nonegocioos.com.br.'],
  ['Posso utilizar pelo celular?', 'Sim. O sistema foi pensado para o celular e também funciona no tablet e no computador, com os mesmos dados.'],
  ['Como funciona o teste grátis?', 'Você cria sua conta e usa o sistema completo por 7 dias, sem informar cartão de crédito e sem compromisso. Não há cobrança automática ao fim do teste.'],
  ['O que acontece quando o teste termina?', 'A conta fica somente para consulta: seus dados continuam salvos, mas não é possível criar ou alterar registros. Ao escolher um plano, o acesso completo volta na mesma conta, com todas as suas informações.'],
  ['Posso cadastrar minha equipe?', `Sim. A quantidade de usuários depende do plano contratado: até ${pro.usuarios} no PRO e até ${master.usuarios} no MASTER.`],
  ['Posso utilizar a identidade visual da minha empresa?', 'Sim. Seus documentos em PDF saem com a logo e as informações da sua empresa.'],
  ['Consigo enviar ordens de serviço pelo WhatsApp?', 'Sim. Você gera o PDF da O.S. ou do orçamento e compartilha com o cliente pelo WhatsApp.'],
  ['Existe limite de ordens de serviço?', 'Não. Os planos PRO e MASTER têm ordens de serviço e orçamentos ilimitados.'],
  ['Qual é a diferença entre os planos?', `Os planos PRO e MASTER têm as mesmas funcionalidades. Para necessidades diferentes, existe o Plano VIP, com condições combinadas com a nossa equipe. O PRO (${brl(pro.normal)}/mês) permite até ${pro.usuarios} usuários e ${pro.fotos} fotos por ordem de serviço. O MASTER (${brl(master.normal)}/mês) permite até ${master.usuarios} usuários e ${master.fotos} fotos por ordem de serviço.`],
  ['Como funciona o pagamento?', 'É uma assinatura mensal, paga pelo próprio site no momento da contratação. O acesso é liberado após a confirmação do pagamento da primeira mensalidade.'],
  ['Como funciona o cancelamento?', 'Você pode solicitar o cancelamento dentro do prazo de sete dias e receber o reembolso integral do valor pago. Depois disso, pode cancelar para impedir novas renovações. Veja os detalhes na Política de Cancelamento e Reembolso.'],
  ['Meus dados estão protegidos?', 'Adotamos medidas de segurança e proteção de dados pessoais. Consulte nossa Política de Privacidade para entender como suas informações são tratadas.'],
  ['Como posso tirar outras dúvidas?', 'Nossa equipe está disponível pelo WhatsApp para ajudar você a conhecer a ferramenta e escolher o plano adequado.'],
];
export function Faq() {
  return (<div className="faq">{PERGUNTAS.map(([q, a]) => <details key={q}><summary>{q}</summary><p>{a}</p></details>)}</div>);
}
