// Cadastro de novas contas só abre no lançamento (o banco também bloqueia; isto é só a mensagem na tela).
export const LANCAMENTO_EM = new Date('2026-12-24T00:00:00-03:00').getTime();
export const cadastroAberto = (agora = Date.now()) => agora >= LANCAMENTO_EM;
export const MSG_CADASTRO_FECHADO = 'O cadastro de novas contas abre no lançamento oficial: 15/01/2027, às 18h.';
