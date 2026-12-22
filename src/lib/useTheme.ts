import { type Palette } from './theme';
import { usePaleta } from './marca';

// Paleta do app: padrão preto/branco/verde, com a identidade visual da empresa aplicada quando configurada.
export function useTheme(): Palette { return usePaleta(); }
