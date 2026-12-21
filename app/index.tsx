import { Text, View } from 'react-native';
import { useTheme } from '../src/lib/useTheme';
import { MARCA } from '../src/lib/theme';

export default function Home() {
  const t = useTheme();
  return (
    <View style={{ flex: 1, backgroundColor: t.bg, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ color: t.primary, fontSize: 28, fontWeight: '800' }}>{MARCA.nome}</Text>
      <Text style={{ color: t.muted, marginTop: 8, textAlign: 'center' }}>{MARCA.slogan}</Text>
    </View>
  );
}
