import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.sistemarestaurante.pos',
  appName: 'Sistema Restaurante v1.0.19',
  webDir: 'dist',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'http',
  },
  plugins: {
    Haptics: {},
  },
};

export default config;