import { useColorScheme } from 'react-native';
import { theme, type Palette } from './theme';

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? theme.dark : theme.light;
}
