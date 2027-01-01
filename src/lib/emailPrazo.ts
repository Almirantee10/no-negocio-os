// Regras puras do aviso de confirmação de e-mail (testáveis sem rede).
export const PRAZO_EMAIL_DIAS = 30;
export type EstadoEmail = { exigido: boolean; verificado: boolean; prazo_em: string; email: string | null };
/** Aviso só quando a conta foi criada pelo cadastro e o e-mail ainda não foi confirmado. */
export const precisaAviso = (e?: EstadoEmail | null) => !!e && e.exigido && !e.verificado;
export const prazoVencido = (e: EstadoEmail, agora = Date.now()) => new Date(e.prazo_em).getTime() < agora;
export const dataPrazo = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });

