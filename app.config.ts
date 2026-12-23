import type { ExpoConfig } from 'expo/config';
const config: ExpoConfig = {
  name: 'NO NEGÓCIO O.S.', slug: 'no-negocio-os', scheme: 'nonegocioos', version: '0.1.0',
  icon: './assets/marca/icone-1024.png', userInterfaceStyle: 'automatic', orientation: 'portrait',
  web: { bundler: 'metro', output: 'single', favicon: './public/favicon.png' },
  plugins: ['expo-router', 'expo-secure-store'],
  experiments: { typedRoutes: false },
};
export default config;
