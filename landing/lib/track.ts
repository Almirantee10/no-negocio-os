'use client';
// Eventos de interesse/clique. Venda concluída NUNCA é registrada aqui: só o sistema oficial, após confirmar o pagamento.
type P = Record<string, string | number | undefined>;
declare global { interface Window { dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void; fbq?: (...a: unknown[]) => void } }
export function track(evento: string, p: P = {}) {
  if (typeof window === 'undefined') return;
  (window.dataLayer ??= []).push({ event: evento, ...p });
  window.gtag?.('event', evento, p);
  window.fbq?.('trackCustom', evento, p);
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
