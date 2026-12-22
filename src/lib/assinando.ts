import { useSyncExternalStore } from 'react';
// Indica que a coleta de assinatura está aberta: o cronômetro flutuante se oculta (a contagem continua no banco).
let n = 0; const ouv = new Set<() => void>();
export function assinando(ativo: boolean) { n = Math.max(0, n + (ativo ? 1 : -1)); ouv.forEach((f) => f()); }
export function useAssinando() { return useSyncExternalStore((f) => { ouv.add(f); return () => { ouv.delete(f); }; }, () => n > 0, () => false); }
