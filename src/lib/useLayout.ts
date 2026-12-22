import { useWindowDimensions } from 'react-native';
import { colunasDe, ehDesktop, faixaDe, larguraMaxima } from './breakpoints';
export function useLayout() { const { width } = useWindowDimensions(); const faixa = faixaDe(width); return { width, faixa, desktop: ehDesktop(width), colunas: colunasDe(faixa), larguraMax: larguraMaxima(faixa) }; }
