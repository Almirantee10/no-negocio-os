'use client';
import { crmEvento } from './crm';
// Eventos de interesse/clique. Venda concluída NUNCA é registrada aqui: só o sistema oficial, após confirmar o pagamento.
type P = Record<string, string | number | undefined>;
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void } }
export function track(evento: string, p: P = {}) {
  if (typeof window === 'undefined') return;
  (window.dataLayer ??= []).push({ event: evento, ...p });
  window.gtag?.('event', evento, p);
  // Eventos padrão da Meta (para otimizar anúncios), enviados ANTES do personalizado: o clique pode trocar de página e cortar o 2º envio. Compra NÃO é enviada daqui.
  const padrao: Record<string, string> = { cadastro_concluido: 'Lead', clique_contratar: 'InitiateCheckout', visualizacao_planos: 'ViewContent' };
  if (padrao[evento]) window.fbq?.('track', padrao[evento], p);
  window.fbq?.('trackCustom', evento, p);
  // Espelha no CRM só o que interessa à gestão comercial (sem nome/telefone).
  const local = String(p.local ?? '');
  const plano = p.plano ? String(p.plano) : local.startsWith('plano_') ? local.slice(6) : '';
  const mapa: Record<string, string> = { clique_grupo: 'clique_grupo', clique_conhecer_sistema: 'clique_sistema', clique_contratar: 'clique_contratar', clique_whatsapp: 'clique_whatsapp' };
  if (mapa[evento]) crmEvento(mapa[evento], { local });
  if ((plano === 'pro' || plano === 'master') && mapa[evento]) crmEvento('plano_' + plano, { local });
}
// Mantém os parâmetros UTM (e gclid/fbclid) ao enviar o visitante ao sistema.
export function comUtm(base: string, extra: Record<string, string> = {}): string {
  try {
    const u = new URL(base);
    if (typeof window !== 'undefined') new URLSearchParams(window.location.search).forEach((v, k) => { if (/^(utm_|gclid$|fbclid$)/.test(k)) u.searchParams.set(k, v); });
    for (const [k, v] of Object.entries(extra)) u.searchParams.set(k, v);
    return u.toString();
  } catch { return base; }
}
