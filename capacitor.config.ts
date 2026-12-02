import type { CapacitorConfig } from '@capacitor/cli';

// appId po přidání Androidu už neměnit - promítá se do názvů balíčků v android/
const config: CapacitorConfig = {
  appId: 'cz.utb.fai.ap5pm.mujsad',
  appName: 'Můj sad',
  webDir: 'www',
};

export default config;
