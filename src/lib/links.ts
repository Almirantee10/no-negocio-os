import { Platform } from 'react-native';
export function baseWeb(): string {
  const env = process.env.EXPO_PUBLIC_WEB_URL;
  if (env) return env.replace(/\/$/, '');
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return '';
}
export const portalUrl = (token: string) => `${baseWeb()}/p/${token}`;
export const PORTAL_FN = `${process.env.EXPO_PUBLIC_SUPABASE_URL}/functions/v1/portal`;
export const acompanhamentoUrl = (token: string) => `${baseWeb()}/a/${token}`;
export const assinaturaOsUrl = (token: string) => `${baseWeb()}/s/${token}`;
export const assinaturaRetiradaUrl = (token: string) => `${baseWeb()}/r/${token}`;
